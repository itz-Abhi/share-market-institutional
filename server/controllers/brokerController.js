const bcrypt = require('bcryptjs');
const db = require('../config/db');
const { apiSuccess, apiError } = require('../utils/helpers');
const {
  ensureBrokerSchema,
  getFallbackBrokers,
  listActiveBrokers,
  getBrokerRoleId,
} = require('../utils/brokerHelper');

/**
 * Helper: Create or update the linked BROKER login user account
 */
async function upsertBrokerLoginUser({ existingUserId, broker_code, broker_name, mobile_number, email, password, security_pin, is_active }) {
  const cleanEmail = email ? String(email).trim().toLowerCase() : '';
  const hasPassword = Boolean(password && String(password).trim());
  const hasPin = Boolean(security_pin && String(security_pin).trim());

  // Creating a brand-new login requires email + password + 6-digit PIN
  if (!existingUserId) {
    if (!cleanEmail && !hasPassword && !hasPin) {
      return { userId: null, email: null };
    }
    if (!cleanEmail || !hasPassword || !hasPin) {
      const err = new Error('To create Broker login credentials, Email, Password, and 6-digit Security PIN are all required.');
      err.statusCode = 422;
      throw err;
    }

    const password_hash = await bcrypt.hash(String(password), 10);
    const security_pin_hash = await bcrypt.hash(String(security_pin), 10);
    const status = is_active ? 'ACTIVE' : 'BLOCKED';
    const fullName = broker_name || broker_code;

    if (db.isMySQLConnected()) {
      const dupEmail = await db.query('SELECT id FROM users WHERE LOWER(email) = ?', [cleanEmail]);
      if (dupEmail.length > 0) {
        const err = new Error(`Login email "${cleanEmail}" is already in use.`);
        err.statusCode = 409;
        throw err;
      }

      const result = await db.query(
        `INSERT INTO users (client_code, full_name, email, email_verified, mobile_number, password_hash, security_pin_hash, status, must_change_password)
         VALUES (?, ?, ?, TRUE, ?, ?, ?, ?, FALSE)`,
        [broker_code, fullName, cleanEmail, mobile_number, password_hash, security_pin_hash, status]
      );
      const userId = result.insertId;
      const brokerRoleId = await getBrokerRoleId();
      await db.query('INSERT IGNORE INTO user_roles (user_id, role_id) VALUES (?, ?)', [userId, brokerRoleId]);
      return { userId, email: cleanEmail };
    } else {
      const store = db.getFallbackStore();
      if (store.users.some((u) => String(u.email || '').toLowerCase() === cleanEmail)) {
        const err = new Error(`Login email "${cleanEmail}" is already in use.`);
        err.statusCode = 409;
        throw err;
      }
      const nextId = store.users.reduce((max, u) => Math.max(max, u.id), 0) + 1;
      store.users.push({
        id: nextId,
        client_code: broker_code,
        full_name: fullName,
        email: cleanEmail,
        email_verified: true,
        mobile_number,
        password_hash,
        security_pin_hash,
        total_deposit: 0,
        total_withdrawn: 0,
        net_profit: 0,
        status,
        must_change_password: 0,
        roles: ['BROKER'],
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      });
      return { userId: nextId, email: cleanEmail };
    }
  }

  // Updating an existing linked BROKER login account
  const fullName = broker_name || broker_code;
  const status = is_active ? 'ACTIVE' : 'BLOCKED';
  const password_hash = hasPassword ? await bcrypt.hash(String(password), 10) : null;
  const security_pin_hash = hasPin ? await bcrypt.hash(String(security_pin), 10) : null;

  if (db.isMySQLConnected()) {
    if (cleanEmail) {
      const dupEmail = await db.query('SELECT id FROM users WHERE LOWER(email) = ? AND id != ?', [cleanEmail, existingUserId]);
      if (dupEmail.length > 0) {
        const err = new Error(`Login email "${cleanEmail}" is already in use.`);
        err.statusCode = 409;
        throw err;
      }
    }

    const updates = ['client_code = ?', 'full_name = ?', 'mobile_number = ?', 'status = ?'];
    const params = [broker_code, fullName, mobile_number, status];
    if (cleanEmail) {
      updates.push('email = ?');
      params.push(cleanEmail);
    }
    if (password_hash) {
      updates.push('password_hash = ?', 'token_version = COALESCE(token_version, 1) + 1');
      params.push(password_hash);
    }
    if (security_pin_hash) {
      updates.push('security_pin_hash = ?');
      params.push(security_pin_hash);
    }
    params.push(existingUserId);

    await db.query(`UPDATE users SET ${updates.join(', ')} WHERE id = ?`, params);
    const rows = await db.query('SELECT email FROM users WHERE id = ?', [existingUserId]);
    return { userId: existingUserId, email: rows[0]?.email || cleanEmail || null };
  } else {
    const store = db.getFallbackStore();
    if (cleanEmail && store.users.some((u) => String(u.email || '').toLowerCase() === cleanEmail && u.id !== existingUserId)) {
      const err = new Error(`Login email "${cleanEmail}" is already in use.`);
      err.statusCode = 409;
      throw err;
    }
    const idx = store.users.findIndex((u) => u.id === existingUserId);
    if (idx !== -1) {
      store.users[idx] = {
        ...store.users[idx],
        client_code: broker_code,
        full_name: fullName,
        mobile_number,
        status,
        ...(cleanEmail ? { email: cleanEmail } : {}),
        ...(password_hash
          ? { password_hash, token_version: Number(store.users[idx].token_version || 1) + 1 }
          : {}),
        ...(security_pin_hash ? { security_pin_hash } : {}),
        updated_at: new Date().toISOString(),
      };
      return { userId: existingUserId, email: store.users[idx].email };
    }
    return { userId: existingUserId, email: cleanEmail || null };
  }
}

/**
 * Public endpoint: Get active brokers (Broker ID & Mobile Number) for Buy/Sell contact modal & Signup
 * GET /api/enquiries/brokers
 */
const getPublicActiveBrokers = async (req, res, next) => {
  try {
    const brokers = await listActiveBrokers();
    return apiSuccess(res, 'Active broker references retrieved', { brokers });
  } catch (err) {
    next(err);
  }
};

/**
 * Admin: Get all broker references with login status & assigned client counts
 * GET /api/admin/brokers
 */
const getAllBrokers = async (req, res, next) => {
  try {
    await ensureBrokerSchema();
    let brokers = [];
    if (db.isMySQLConnected()) {
      brokers = await db.query(
        `SELECT br.id, br.broker_code, br.broker_name, br.mobile_number,
                COALESCE(u.email, br.email) AS email, br.user_id,
                br.is_active, br.created_at, br.updated_at,
                (SELECT COUNT(*) FROM users c WHERE c.broker_id = br.id) AS client_count
         FROM broker_references br
         LEFT JOIN users u ON br.user_id = u.id
         ORDER BY br.id DESC`
      );
      brokers = brokers.map((b) => ({
        ...b,
        has_login: Boolean(b.user_id),
        client_count: Number(b.client_count || 0),
      }));
    } else {
      const store = db.getFallbackStore();
      const users = store.users || [];
      brokers = [...getFallbackBrokers()]
        .sort((a, b) => b.id - a.id)
        .map((b) => {
          const linkedUser = b.user_id ? users.find((u) => u.id === b.user_id) : null;
          const client_count = users.filter(
            (u) => Number(u.broker_id || 0) === b.id && !(u.roles || []).includes('ADMIN') && !(u.roles || []).includes('BROKER')
          ).length;
          return {
            ...b,
            email: linkedUser?.email || b.email || null,
            has_login: Boolean(b.user_id && linkedUser),
            client_count,
          };
        });
    }
    return apiSuccess(res, 'Broker references retrieved', { brokers });
  } catch (err) {
    next(err);
  }
};

/**
 * Admin: Create a new broker reference (optionally with login credentials)
 * POST /api/admin/brokers
 */
const createBroker = async (req, res, next) => {
  try {
    await ensureBrokerSchema();
    const broker_code = String(req.body.broker_code || '').trim().toUpperCase();
    const broker_name = String(req.body.broker_name || '').trim();
    const mobile_number = String(req.body.mobile_number || '').trim();
    const is_active = req.body.is_active !== undefined ? Boolean(req.body.is_active) : true;
    const { email, password, security_pin } = req.body;

    if (db.isMySQLConnected()) {
      const dup = await db.query('SELECT id FROM broker_references WHERE broker_code = ?', [broker_code]);
      if (dup.length > 0) {
        return apiError(res, `Broker ID "${broker_code}" already exists.`, 409);
      }
    } else {
      const list = getFallbackBrokers();
      if (list.some((b) => b.broker_code.toUpperCase() === broker_code)) {
        return apiError(res, `Broker ID "${broker_code}" already exists.`, 409);
      }
    }

    const { userId, email: loginEmail } = await upsertBrokerLoginUser({
      existingUserId: null,
      broker_code,
      broker_name,
      mobile_number,
      email,
      password,
      security_pin,
      is_active,
    });

    let created = null;
    if (db.isMySQLConnected()) {
      const result = await db.query(
        'INSERT INTO broker_references (broker_code, broker_name, mobile_number, email, user_id, is_active, created_by) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [broker_code, broker_name, mobile_number, loginEmail, userId, is_active, req.user?.id || null]
      );
      const rows = await db.query('SELECT * FROM broker_references WHERE id = ?', [result.insertId]);
      created = { ...rows[0], has_login: Boolean(rows[0].user_id), client_count: 0 };
    } else {
      const list = getFallbackBrokers();
      const nextId = list.reduce((max, item) => Math.max(max, item.id), 0) + 1;
      created = {
        id: nextId,
        broker_code,
        broker_name,
        mobile_number,
        email: loginEmail,
        user_id: userId,
        is_active,
        has_login: Boolean(userId),
        client_count: 0,
        created_by: req.user?.id || null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      list.push(created);
    }

    return apiSuccess(res, 'Broker reference added successfully', { broker: created }, 201);
  } catch (err) {
    if (err.statusCode) return apiError(res, err.message, err.statusCode);
    next(err);
  }
};

/**
 * Admin: Update an existing broker reference & optional login credentials
 * PUT /api/admin/brokers/:id
 */
const updateBroker = async (req, res, next) => {
  try {
    await ensureBrokerSchema();
    const id = Number(req.params.id);
    const broker_code = String(req.body.broker_code || '').trim().toUpperCase();
    const broker_name = String(req.body.broker_name || '').trim();
    const mobile_number = String(req.body.mobile_number || '').trim();
    const is_active = req.body.is_active !== undefined ? Boolean(req.body.is_active) : true;
    const { email, password, security_pin } = req.body;

    let existingBroker = null;
    if (db.isMySQLConnected()) {
      const existing = await db.query('SELECT * FROM broker_references WHERE id = ?', [id]);
      if (existing.length === 0) return apiError(res, 'Broker reference not found', 404);
      existingBroker = existing[0];

      const dup = await db.query('SELECT id FROM broker_references WHERE broker_code = ? AND id != ?', [broker_code, id]);
      if (dup.length > 0) {
        return apiError(res, `Broker ID "${broker_code}" already exists.`, 409);
      }
    } else {
      const list = getFallbackBrokers();
      existingBroker = list.find((b) => b.id === id);
      if (!existingBroker) return apiError(res, 'Broker reference not found', 404);
      if (list.some((b) => b.broker_code.toUpperCase() === broker_code && b.id !== id)) {
        return apiError(res, `Broker ID "${broker_code}" already exists.`, 409);
      }
    }

    const { userId, email: loginEmail } = await upsertBrokerLoginUser({
      existingUserId: existingBroker.user_id || null,
      broker_code,
      broker_name,
      mobile_number,
      email,
      password,
      security_pin,
      is_active,
    });

    let updated = null;
    if (db.isMySQLConnected()) {
      await db.query(
        'UPDATE broker_references SET broker_code = ?, broker_name = ?, mobile_number = ?, email = ?, user_id = ?, is_active = ? WHERE id = ?',
        [broker_code, broker_name, mobile_number, loginEmail, userId, is_active, id]
      );
      const rows = await db.query('SELECT * FROM broker_references WHERE id = ?', [id]);
      updated = { ...rows[0], has_login: Boolean(rows[0].user_id) };
    } else {
      const list = getFallbackBrokers();
      const idx = list.findIndex((b) => b.id === id);
      list[idx] = {
        ...list[idx],
        broker_code,
        broker_name,
        mobile_number,
        email: loginEmail,
        user_id: userId,
        is_active,
        has_login: Boolean(userId),
        updated_at: new Date().toISOString(),
      };
      updated = list[idx];
    }

    return apiSuccess(res, 'Broker reference updated successfully', { broker: updated });
  } catch (err) {
    if (err.statusCode) return apiError(res, err.message, err.statusCode);
    next(err);
  }
};

/**
 * Admin: Toggle broker active status (syncs linked login user status)
 * PATCH /api/admin/brokers/:id/toggle
 */
const toggleBrokerStatus = async (req, res, next) => {
  try {
    await ensureBrokerSchema();
    const id = Number(req.params.id);
    let updated = null;

    if (db.isMySQLConnected()) {
      const rows = await db.query('SELECT * FROM broker_references WHERE id = ?', [id]);
      if (rows.length === 0) return apiError(res, 'Broker reference not found', 404);
      const nextActive = !Boolean(rows[0].is_active);
      await db.query('UPDATE broker_references SET is_active = ? WHERE id = ?', [nextActive, id]);
      if (rows[0].user_id) {
        await db.query('UPDATE users SET status = ? WHERE id = ?', [nextActive ? 'ACTIVE' : 'BLOCKED', rows[0].user_id]);
      }
      const refreshed = await db.query('SELECT * FROM broker_references WHERE id = ?', [id]);
      updated = { ...refreshed[0], has_login: Boolean(refreshed[0].user_id) };
    } else {
      const list = getFallbackBrokers();
      const idx = list.findIndex((b) => b.id === id);
      if (idx === -1) return apiError(res, 'Broker reference not found', 404);
      const nextActive = !Boolean(list[idx].is_active);
      list[idx] = {
        ...list[idx],
        is_active: nextActive,
        updated_at: new Date().toISOString(),
      };
      if (list[idx].user_id) {
        const store = db.getFallbackStore();
        const uIdx = store.users.findIndex((u) => u.id === list[idx].user_id);
        if (uIdx !== -1) {
          store.users[uIdx].status = nextActive ? 'ACTIVE' : 'BLOCKED';
        }
      }
      updated = { ...list[idx], has_login: Boolean(list[idx].user_id) };
    }

    return apiSuccess(res, `Broker ${updated.is_active ? 'activated' : 'deactivated'}`, { broker: updated });
  } catch (err) {
    next(err);
  }
};

/**
 * Admin: Delete a broker reference (unassigns clients and deactivates broker login)
 * DELETE /api/admin/brokers/:id
 */
const deleteBroker = async (req, res, next) => {
  try {
    await ensureBrokerSchema();
    const id = Number(req.params.id);
    if (db.isMySQLConnected()) {
      const rows = await db.query('SELECT user_id FROM broker_references WHERE id = ?', [id]);
      if (rows.length === 0) return apiError(res, 'Broker reference not found', 404);
      const linkedUserId = rows[0].user_id;
      await db.query('UPDATE users SET broker_id = NULL WHERE broker_id = ?', [id]);
      await db.query('DELETE FROM broker_references WHERE id = ?', [id]);
      if (linkedUserId) {
        await db.query('DELETE FROM users WHERE id = ?', [linkedUserId]);
      }
    } else {
      const list = getFallbackBrokers();
      const idx = list.findIndex((b) => b.id === id);
      if (idx === -1) return apiError(res, 'Broker reference not found', 404);
      const linkedUserId = list[idx].user_id;
      list.splice(idx, 1);
      const store = db.getFallbackStore();
      store.users.forEach((u) => {
        if (Number(u.broker_id || 0) === id) u.broker_id = null;
      });
      if (linkedUserId) {
        const uIdx = store.users.findIndex((u) => u.id === linkedUserId);
        if (uIdx !== -1) store.users.splice(uIdx, 1);
      }
    }
    return apiSuccess(res, 'Broker reference deleted successfully');
  } catch (err) {
    next(err);
  }
};

module.exports = {
  listActiveBrokers,
  getPublicActiveBrokers,
  getAllBrokers,
  createBroker,
  updateBroker,
  toggleBrokerStatus,
  deleteBroker,
};
