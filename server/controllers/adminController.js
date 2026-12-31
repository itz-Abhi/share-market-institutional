const bcrypt = require('bcryptjs');
const db = require('../config/db');
const { apiSuccess, apiError, generateClientCode, generateToken } = require('../utils/helpers');
const { loadUserById } = require('../middleware/auth');
const {
  formatAdminKycApplicant,
  resolveSafeKycDoc,
  buildApprovedDematDetails
} = require('../services/adminKycService');
const { processAndSaveKycDocuments, cleanupKycDocuments, clearLoginAttempts } = require('../services/kycOnboardingService');
const { syncAllNseEquities } = require('../services/nseEquitySyncService');
const { sendDematCredentialsEmail } = require('../services/emailService');
const {
  ensureBrokerSchema,
  getScopedBrokerId,
  isBrokerUser,
  isSuperAdmin,
  canAccessClient,
  resolveBrokerById
} = require('../utils/brokerHelper');

async function assertCanAccessClientById(panelUser, targetId) {
  await ensureBrokerSchema();
  let targetUser = null;
  if (db.isMySQLConnected()) {
    const rows = await db.query(
      `SELECT u.id, u.full_name, u.email, u.client_code, u.broker_id, u.status, GROUP_CONCAT(r.name) as roles
       FROM users u
       LEFT JOIN user_roles ur ON u.id = ur.user_id
       LEFT JOIN roles r ON ur.role_id = r.id
       WHERE u.id = ?
       GROUP BY u.id`,
      [targetId]
    );
    targetUser = rows[0] || null;
  } else {
    const store = db.getFallbackStore();
    targetUser = store.users.find((u) => u.id === Number(targetId)) || null;
  }
  if (!targetUser) {
    const err = new Error('Client account not found.');
    err.statusCode = 404;
    throw err;
  }
  if (!canAccessClient(panelUser, targetUser)) {
    const err = new Error('Access Denied: This client is not assigned to your broker account.');
    err.statusCode = 403;
    throw err;
  }
  return targetUser;
}

function isEnquiryOwnedByBroker(panelUser, enquiry, scopedClientIds) {
  if (!isBrokerUser(panelUser)) return true;
  if (enquiry.user_id && scopedClientIds.has(Number(enquiry.user_id))) return true;
  const code = panelUser.managed_broker_code;
  if (code && String(enquiry.message || '').includes(`[Broker: ${code}`)) return true;
  return false;
}

/**
 * Record Admin Activity Log
 */
async function logActivity(adminId, action, entityType, entityId, details, ip = '127.0.0.1') {
  try {
    if (db.isMySQLConnected()) {
      await db.query(
        'INSERT INTO admin_activity_logs (admin_id, action, entity_type, entity_id, details, ip_address) VALUES (?, ?, ?, ?, ?, ?)',
        [adminId, action, entityType, String(entityId), details, ip]
      );
    } else {
      const store = db.getFallbackStore();
      store.admin_activity_logs.unshift({
        id: store.admin_activity_logs.length + 1,
        admin_id: adminId,
        action,
        entity_type: entityType,
        entity_id: String(entityId),
        details,
        ip_address: ip,
        created_at: new Date().toISOString()
      });
    }
  } catch (e) {
    console.error('Failed to log admin action:', e.message);
  }
}

/**
 * Admin Dashboard Statistics
 * GET /api/admin/dashboard
 */
const getDashboardStats = async (req, res, next) => {
  try {
    await ensureBrokerSchema();
    const scopedBrokerId = getScopedBrokerId(req.user);
    const brokerCodeTag = isBrokerUser(req.user) && req.user.managed_broker_code
      ? `[Broker: ${req.user.managed_broker_code}`
      : null;

    let totalUsers = 0;
    let totalClients = 0;
    let approvedClients = 0;
    let pendingClients = 0;
    let rejectedClients = 0;
    let blockedClients = 0;
    let totalEnquiries = 0;
    let newEnquiries = 0;
    let contactedEnquiries = 0;
    let closedEnquiries = 0;
    let totalStocks = 0;
    let pendingKyc = 0;
    let activeDemat = 0;
    let newMessages = 0;
    let pendingFundRequests = 0;
    let recentEnquiries = [];
    let recentLogs = [];

    if (db.isMySQLConnected()) {
      const clientRows = await db.query(
        `SELECT u.id, u.broker_id, u.status, u.demat_status, GROUP_CONCAT(r.name) as roles
         FROM users u
         LEFT JOIN user_roles ur ON u.id = ur.user_id
         LEFT JOIN roles r ON ur.role_id = r.id
         GROUP BY u.id`
      );
      let clients = clientRows.filter(u => {
        const r = String(u.roles || '').split(',');
        return !r.includes('ADMIN') && !r.includes('BROKER');
      });
      if (scopedBrokerId !== null) {
        clients = clients.filter(u => Number(u.broker_id || 0) === scopedBrokerId);
      }

      totalClients = clients.length;
      totalUsers = scopedBrokerId !== null ? totalClients : clientRows.length;
      blockedClients = clients.filter(u => ['BLOCKED', 'SUSPENDED', 'INACTIVE'].includes(u.status)).length;
      const activeClients = clients.filter(u => u.status === 'ACTIVE');
      approvedClients = activeClients.filter(u => String(u.demat_status || '').startsWith('Active')).length;
      rejectedClients = activeClients.filter(u => String(u.demat_status || '').startsWith('KYC Rejected')).length;
      pendingClients = activeClients.filter(u => {
        const ds = String(u.demat_status || '');
        return !ds.startsWith('Active') && !ds.startsWith('KYC Rejected');
      }).length;
      pendingKyc = clients.filter(u => String(u.demat_status || '').startsWith('KYC Submitted')).length;
      activeDemat = clients.filter(u => String(u.demat_status || '').startsWith('Active')).length;

      const scopedIds = new Set(clients.map(c => Number(c.id)));
      const allEnq = await db.query(
        `SELECT e.id, e.user_id, e.reference_id, e.enquiry_type, e.full_name, e.message, e.status, e.created_at, s.symbol as stock_symbol
         FROM enquiries e
         JOIN stocks s ON e.stock_id = s.id
         ORDER BY e.created_at DESC`
      );
      const visibleEnq = scopedBrokerId !== null
        ? allEnq.filter(e => (e.user_id && scopedIds.has(Number(e.user_id))) || (brokerCodeTag && String(e.message || '').includes(brokerCodeTag)))
        : allEnq;

      totalEnquiries = visibleEnq.length;
      newEnquiries = visibleEnq.filter(e => e.status === 'NEW').length;
      contactedEnquiries = visibleEnq.filter(e => e.status === 'CONTACTED').length;
      closedEnquiries = visibleEnq.filter(e => e.status === 'CLOSED').length;
      recentEnquiries = visibleEnq.slice(0, 5);

      const [stockCount] = await db.query('SELECT COUNT(*) as count FROM stocks WHERE is_active = TRUE');
      totalStocks = stockCount.count;

      if (scopedBrokerId === null) {
        const [msgNewRow] = await db.query("SELECT COUNT(*) as count FROM contact_messages WHERE status = 'NEW'");
        newMessages = msgNewRow.count;
      }

      try {
        if (scopedBrokerId !== null) {
          if (scopedIds.size > 0) {
            const idsList = Array.from(scopedIds).join(',');
            const [fundPendingRow] = await db.query(`SELECT COUNT(*) as count FROM fund_transactions WHERE status = 'PENDING' AND user_id IN (${idsList})`);
            pendingFundRequests = fundPendingRow?.count || 0;
          }
        } else {
          const [fundPendingRow] = await db.query("SELECT COUNT(*) as count FROM fund_transactions WHERE status = 'PENDING'");
          pendingFundRequests = fundPendingRow?.count || 0;
        }
      } catch {
        pendingFundRequests = 0;
      }

      if (scopedBrokerId !== null) {
        recentLogs = await db.query(
          `SELECT l.*, u.full_name as admin_name
           FROM admin_activity_logs l
           LEFT JOIN users u ON l.admin_id = u.id
           WHERE l.admin_id = ?
           ORDER BY l.created_at DESC LIMIT 8`,
          [req.user.id]
        );
      } else {
        recentLogs = await db.query(
          `SELECT l.*, u.full_name as admin_name
           FROM admin_activity_logs l
           LEFT JOIN users u ON l.admin_id = u.id
           ORDER BY l.created_at DESC LIMIT 8`
        );
      }
    } else {
      const store = db.getFallbackStore();
      let clients = store.users.filter(u => {
        const r = u.roles || ['USER'];
        return !r.includes('ADMIN') && !r.includes('BROKER');
      });
      if (scopedBrokerId !== null) {
        clients = clients.filter(u => Number(u.broker_id || 0) === scopedBrokerId);
      }
      totalClients = clients.length;
      totalUsers = scopedBrokerId !== null ? totalClients : store.users.length;
      blockedClients = clients.filter(u => ['BLOCKED', 'SUSPENDED', 'INACTIVE'].includes(u.status)).length;
      const activeClients = clients.filter(u => u.status === 'ACTIVE');
      approvedClients = activeClients.filter(u => String(u.demat_status || '').startsWith('Active')).length;
      rejectedClients = activeClients.filter(u => String(u.demat_status || '').startsWith('KYC Rejected')).length;
      pendingClients = activeClients.filter(u => {
        const ds = String(u.demat_status || '');
        return !ds.startsWith('Active') && !ds.startsWith('KYC Rejected');
      }).length;

      const scopedIds = new Set(clients.map(c => Number(c.id)));
      const visibleEnq = scopedBrokerId !== null
        ? store.enquiries.filter(e => (e.user_id && scopedIds.has(Number(e.user_id))) || (brokerCodeTag && String(e.message || '').includes(brokerCodeTag)))
        : store.enquiries;

      totalEnquiries = visibleEnq.length;
      newEnquiries = visibleEnq.filter(e => e.status === 'NEW').length;
      contactedEnquiries = visibleEnq.filter(e => e.status === 'CONTACTED').length;
      closedEnquiries = visibleEnq.filter(e => e.status === 'CLOSED').length;
      totalStocks = store.stocks.length;
      pendingKyc = clients.filter(u => String(u.demat_status || '').startsWith('KYC Submitted')).length;
      activeDemat = clients.filter(u => String(u.demat_status || '').startsWith('Active')).length;
      newMessages = scopedBrokerId !== null ? 0 : store.contact_messages.filter(m => m.status === 'NEW').length;
      pendingFundRequests = (store.fund_transactions || []).filter(t => t.status === 'PENDING' && (scopedBrokerId === null || scopedIds.has(Number(t.user_id)))).length;

      recentEnquiries = visibleEnq.slice(0, 5).map(e => {
        const s = store.stocks.find(st => st.id === e.stock_id);
        return {
          id: e.id,
          reference_id: e.reference_id,
          enquiry_type: e.enquiry_type,
          full_name: e.full_name,
          status: e.status,
          created_at: e.created_at,
          stock_symbol: s ? s.symbol : 'UNKNOWN'
        };
      });

      recentLogs = (scopedBrokerId !== null
        ? store.admin_activity_logs.filter(l => Number(l.admin_id) === Number(req.user.id))
        : store.admin_activity_logs
      ).slice(0, 8);
    }

    return apiSuccess(res, 'Admin stats retrieved', {
      stats: {
        totalUsers,
        totalClients,
        approvedClients,
        pendingClients,
        rejectedClients,
        blockedClients,
        pendingFundRequests,
        totalEnquiries,
        newEnquiries,
        contactedEnquiries,
        closedEnquiries,
        totalStocks,
        pendingKyc,
        activeDemat,
        newMessages
      },
      recentEnquiries,
      recentLogs
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Admin: Get All Users
 * GET /api/admin/users
 */
const getUsers = async (req, res, next) => {
  try {
    await ensureBrokerSchema();
    const { search, status, filter, broker_id } = req.query;
    const scopedBrokerId = getScopedBrokerId(req.user);
    let users = [];

    if (db.isMySQLConnected()) {
      let sql = `
        SELECT u.id, u.client_code, u.broker_id, u.full_name, u.email, u.email_verified, u.mobile_number,
               u.demat_status, u.pan_number, u.city, u.state, u.status,
               u.total_deposit, u.total_withdrawn, u.net_profit,
               u.bank_name, u.bank_account_number,
               u.created_at, u.last_login_at,
               MAX(br.broker_code) AS broker_code, MAX(br.broker_name) AS broker_name,
               GROUP_CONCAT(r.name) as roles
        FROM users u
        LEFT JOIN user_roles ur ON u.id = ur.user_id
        LEFT JOIN roles r ON ur.role_id = r.id
        LEFT JOIN broker_references br ON u.broker_id = br.id
        WHERE 1=1
      `;
      const params = [];
      if (scopedBrokerId !== null) {
        sql += ' AND u.broker_id = ?';
        params.push(scopedBrokerId);
      } else if (broker_id) {
        sql += ' AND u.broker_id = ?';
        params.push(Number(broker_id));
      }
      if (status) {
        sql += ' AND u.status = ?';
        params.push(status);
      }
      if (search) {
        sql += ' AND (u.full_name LIKE ? OR u.email LIKE ? OR u.mobile_number LIKE ? OR u.client_code LIKE ?)';
        params.push(`%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`);
      }
      sql += ' GROUP BY u.id ORDER BY u.created_at DESC';
      users = await db.query(sql, params);
      users = users.map(u => ({
        ...u,
        broker_id: u.broker_id ? Number(u.broker_id) : null,
        broker_code: u.broker_code || null,
        broker_name: u.broker_name || null,
        total_deposit: Number(u.total_deposit || 0),
        total_withdrawn: Number(u.total_withdrawn || 0),
        net_profit: Number(u.net_profit || 0),
        email_verified: !!u.email_verified,
        roles: u.roles ? u.roles.split(',') : ['USER']
      }));
      if (scopedBrokerId !== null) {
        users = users.filter(u => !u.roles.includes('ADMIN') && !u.roles.includes('BROKER'));
      }
    } else {
      const store = db.getFallbackStore();
      const brokers = Array.isArray(store.broker_references) ? store.broker_references : [];
      users = store.users.map(u => {
        const br = u.broker_id ? brokers.find(b => b.id === Number(u.broker_id)) : null;
        return {
          id: u.id,
          client_code: u.client_code || '',
          broker_id: u.broker_id ? Number(u.broker_id) : null,
          broker_code: br?.broker_code || null,
          broker_name: br?.broker_name || null,
          full_name: u.full_name,
          email: u.email,
          email_verified: !!u.email_verified,
          mobile_number: u.mobile_number,
          demat_status: u.demat_status || 'Not Linked',
          pan_number: u.pan_number || '',
          city: u.city || '',
          state: u.state || '',
          status: u.status,
          total_deposit: Number(u.total_deposit || 0),
          total_withdrawn: Number(u.total_withdrawn || 0),
          net_profit: Number(u.net_profit || 0),
          bank_name: u.bank_name || '',
          bank_account_number: u.bank_account_number || '',
          roles: u.roles || ['USER'],
          created_at: u.created_at
        };
      });

      if (scopedBrokerId !== null) {
        users = users.filter(u => !u.roles.includes('ADMIN') && !u.roles.includes('BROKER') && Number(u.broker_id || 0) === scopedBrokerId);
      } else if (broker_id) {
        users = users.filter(u => Number(u.broker_id || 0) === Number(broker_id));
      }
      if (status) {
        users = users.filter(u => u.status === status);
      }
      if (search) {
        const q = search.toLowerCase();
        users = users.filter(u =>
          u.full_name.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          String(u.client_code || '').toLowerCase().includes(q)
        );
      }
    }

    if (filter && filter !== 'ALL') {
      const upper = String(filter).toUpperCase();
      users = users.filter(u => {
        if (u.roles?.includes('ADMIN') || u.roles?.includes('BROKER')) return false;
        const ds = String(u.demat_status || '');
        if (upper === 'BLOCKED') return ['BLOCKED', 'SUSPENDED', 'INACTIVE'].includes(u.status);
        if (upper === 'APPROVED') return u.status === 'ACTIVE' && ds.startsWith('Active');
        if (upper === 'REJECTED') return u.status === 'ACTIVE' && ds.startsWith('KYC Rejected');
        if (upper === 'PENDING') return u.status === 'ACTIVE' && !ds.startsWith('Active') && !ds.startsWith('KYC Rejected');
        if (upper === 'CLIENTS') return true;
        return true;
      });
    }

    return apiSuccess(res, 'Users list retrieved', { users });
  } catch (err) {
    next(err);
  }
};

/**
 * Admin: Toggle User Status
 * PATCH /api/admin/users/:id/status
 */
const updateUserStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!['ACTIVE', 'INACTIVE', 'SUSPENDED', 'BLOCKED'].includes(status)) {
      return apiError(res, 'Invalid status code', 400);
    }

    if (Number(id) === Number(req.user.id) && status !== 'ACTIVE') {
      return apiError(res, 'You cannot deactivate, suspend, or block your own active Admin account.', 400);
    }

    await assertCanAccessClientById(req.user, id);

    if (db.isMySQLConnected()) {
      await db.query('UPDATE users SET status = ? WHERE id = ?', [status, id]);
    } else {
      const store = db.getFallbackStore();
      const u = store.users.find(user => user.id === Number(id));
      if (u) u.status = status;
    }

    await logActivity(req.user.id, 'USER_STATUS_CHANGE', 'USER', id, `Status updated to ${status}`);
    return apiSuccess(res, `User status updated to ${status}`);
    return apiSuccess(
      res,
      decision === 'APPROVE'
        ? 'KYC approved and partner Demat profile activated.'
        : 'KYC application marked as rejected.',
      { demat_status: nextDematStatus, demat_details: dematInfo }
    );
  } catch (err) {
    if (err.statusCode) return apiError(res, err.message, err.statusCode);
    next(err);
  }
};

/**
 * Super Admin: Assign or transfer a client to a Broker
 * PATCH /api/admin/users/:id/broker
 */
const assignClientBroker = async (req, res, next) => {
  try {
    await ensureBrokerSchema();
    const { id } = req.params;
    const rawBrokerId = req.body.broker_id;
    const nextBrokerId = rawBrokerId ? Number(rawBrokerId) : null;

    let broker = null;
    if (nextBrokerId) {
      broker = await resolveBrokerById(nextBrokerId);
      if (!broker) {
        return apiError(res, 'Selected broker not found.', 404);
      }
    }

    if (db.isMySQLConnected()) {
      const rows = await db.query(
        `SELECT u.id, u.full_name, u.client_code, GROUP_CONCAT(r.name) as roles
         FROM users u
         LEFT JOIN user_roles ur ON u.id = ur.user_id
         LEFT JOIN roles r ON ur.role_id = r.id
         WHERE u.id = ?
         GROUP BY u.id`,
        [id]
      );
      if (rows.length === 0) return apiError(res, 'Client account not found.', 404);
      const roles = String(rows[0].roles || '').split(',');
      if (roles.includes('ADMIN') || roles.includes('BROKER')) {
        return apiError(res, 'Cannot assign a broker to an Admin or Broker account.', 400);
      }
      await db.query('UPDATE users SET broker_id = ? WHERE id = ?', [nextBrokerId, id]);
    } else {
      const store = db.getFallbackStore();
      const u = store.users.find(user => user.id === Number(id));
      if (!u) return apiError(res, 'Client account not found.', 404);
      const roles = u.roles || ['USER'];
      if (roles.includes('ADMIN') || roles.includes('BROKER')) {
        return apiError(res, 'Cannot assign a broker to an Admin or Broker account.', 400);
      }
      u.broker_id = nextBrokerId;
    }

    const detailMsg = broker
      ? `Assigned client #${id} to Broker ${broker.broker_code} (${broker.broker_name || 'Partner'})`
      : `Unassigned client #${id} from broker`;
    await logActivity(req.user.id, 'CLIENT_BROKER_ASSIGN', 'USER', id, detailMsg, req.ip);

    return apiSuccess(res, broker ? `Client assigned to ${broker.broker_code}` : 'Client unassigned from broker', {
      user_id: Number(id),
      broker_id: nextBrokerId,
      broker_code: broker?.broker_code || null,
      broker_name: broker?.broker_name || null,
    });
  } catch (err) {
    next(err);
  }
};

async function getScopedClientIdsSet(panelUser) {
  const scopedBrokerId = getScopedBrokerId(panelUser);
  if (scopedBrokerId === null) return null;
  if (db.isMySQLConnected()) {
    const rows = await db.query('SELECT id FROM users WHERE broker_id = ?', [scopedBrokerId]);
    return new Set(rows.map(r => Number(r.id)));
  }
  const store = db.getFallbackStore();
  return new Set(
    store.users
      .filter(u => Number(u.broker_id || 0) === scopedBrokerId)
      .map(u => Number(u.id))
  );
}

/**
 * Admin: Get Enquiries
 * GET /api/admin/enquiries
 */
const getEnquiries = async (req, res, next) => {
  try {
    await ensureBrokerSchema();
    const { status, enquiry_type, search } = req.query;
    const scopedClientIds = await getScopedClientIdsSet(req.user);
    let enquiries = [];

    if (db.isMySQLConnected()) {
      let sql = `
        SELECT e.*, s.symbol as stock_symbol, s.name as stock_name, s.current_price
        FROM enquiries e
        JOIN stocks s ON e.stock_id = s.id
        WHERE 1=1
      `;
      const params = [];
      if (status && status !== 'All') {
        sql += ' AND e.status = ?';
        params.push(status);
      }
      if (enquiry_type && enquiry_type !== 'All') {
        sql += ' AND e.enquiry_type = ?';
        params.push(enquiry_type);
      }
      if (search) {
        sql += ' AND (e.reference_id LIKE ? OR e.full_name LIKE ? OR e.email LIKE ? OR s.symbol LIKE ?)';
        params.push(`%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`);
      }
      sql += ' ORDER BY e.created_at DESC';
      enquiries = await db.query(sql, params);
    } else {
      const store = db.getFallbackStore();
      enquiries = store.enquiries.map(e => {
        const s = store.stocks.find(st => st.id === e.stock_id);
        return {
          ...e,
          stock_symbol: s ? s.symbol : 'UNKNOWN',
          stock_name: s ? s.name : 'Unknown Stock',
          current_price: s ? s.current_price : 0
        };
      });

      if (status && status !== 'All') {
        enquiries = enquiries.filter(e => e.status === status);
      }
      if (enquiry_type && enquiry_type !== 'All') {
        enquiries = enquiries.filter(e => e.enquiry_type === enquiry_type);
      }
      if (search) {
        const q = search.toLowerCase();
        enquiries = enquiries.filter(e =>
          e.reference_id.toLowerCase().includes(q) ||
          e.full_name.toLowerCase().includes(q) ||
          e.email.toLowerCase().includes(q) ||
          e.stock_symbol.toLowerCase().includes(q)
        );
      }
    }

    if (scopedClientIds !== null) {
      enquiries = enquiries.filter(e => isEnquiryOwnedByBroker(req.user, e, scopedClientIds));
    }

    return apiSuccess(res, 'Enquiries retrieved', { enquiries, total: enquiries.length });
  } catch (err) {
    next(err);
  }
};

/**
 * Admin: Update Enquiry Status
 * PATCH /api/admin/enquiries/:id/status
 */
const updateEnquiryStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!['NEW', 'CONTACTED', 'CLOSED'].includes(status)) {
      return apiError(res, 'Invalid status code', 400);
    }

    const scopedClientIds = await getScopedClientIdsSet(req.user);
    let enqRef = id;
    if (db.isMySQLConnected()) {
      const rows = await db.query('SELECT id, user_id, message, reference_id FROM enquiries WHERE id = ?', [id]);
      if (rows.length === 0) return apiError(res, 'Enquiry not found', 404);
      if (scopedClientIds !== null && !isEnquiryOwnedByBroker(req.user, rows[0], scopedClientIds)) {
        return apiError(res, 'Access Denied: Enquiry does not belong to your broker account.', 403);
      }
      await db.query('UPDATE enquiries SET status = ?, updated_at = NOW() WHERE id = ?', [status, id]);
      enqRef = rows[0].reference_id;
    } else {
      const store = db.getFallbackStore();
      const e = store.enquiries.find(item => item.id === Number(id));
      if (!e) return apiError(res, 'Enquiry not found', 404);
      if (scopedClientIds !== null && !isEnquiryOwnedByBroker(req.user, e, scopedClientIds)) {
        return apiError(res, 'Access Denied: Enquiry does not belong to your broker account.', 403);
      }
      e.status = status;
      e.updated_at = new Date().toISOString();
      enqRef = e.reference_id;
    }

    await logActivity(req.user.id, 'ENQUIRY_STATUS_UPDATE', 'ENQUIRY', id, `Enquiry ${enqRef} status updated to ${status}`);
    return apiSuccess(res, `Enquiry status updated to ${status}`);
  } catch (err) {
    next(err);
  }
};

/**
 * Admin: Add Note to Enquiry
 * POST /api/admin/enquiries/:id/notes
 */
const addEnquiryNote = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { note } = req.body;

    if (!note || note.trim().length === 0) {
      return apiError(res, 'Note content is required', 422);
    }

    const scopedClientIds = await getScopedClientIdsSet(req.user);
    let newNote = null;
    if (db.isMySQLConnected()) {
      const rows = await db.query('SELECT id, user_id, message FROM enquiries WHERE id = ?', [id]);
      if (rows.length === 0) return apiError(res, 'Enquiry not found', 404);
      if (scopedClientIds !== null && !isEnquiryOwnedByBroker(req.user, rows[0], scopedClientIds)) {
        return apiError(res, 'Access Denied: Enquiry does not belong to your broker account.', 403);
      }
      const result = await db.query(
        'INSERT INTO enquiry_notes (enquiry_id, admin_id, note) VALUES (?, ?, ?)',
        [id, req.user.id, note.trim()]
      );
      newNote = {
        id: result.insertId,
        enquiry_id: id,
        admin_id: req.user.id,
        admin_name: req.user.full_name,
        note: note.trim(),
        created_at: new Date().toISOString()
      };
    } else {
      const store = db.getFallbackStore();
      const e = store.enquiries.find(item => item.id === Number(id));
      if (!e) return apiError(res, 'Enquiry not found', 404);
      if (scopedClientIds !== null && !isEnquiryOwnedByBroker(req.user, e, scopedClientIds)) {
        return apiError(res, 'Access Denied: Enquiry does not belong to your broker account.', 403);
      }
      if (!e.notes) e.notes = [];
      newNote = {
        id: (e.notes.length + 1) * 100,
        admin_id: req.user.id,
        admin_name: req.user.full_name,
        note: note.trim(),
        created_at: new Date().toISOString()
      };
      e.notes.push(newNote);
    }

    await logActivity(req.user.id, 'ENQUIRY_NOTE_ADDED', 'ENQUIRY', id, `Admin added note to enquiry ${id}`);
    return apiSuccess(res, 'Internal admin note recorded', { note: newNote }, 201);
  } catch (err) {
    next(err);
  }
};

/**
 * Admin: Export Enquiries to CSV
 * GET /api/admin/enquiries/export-csv
 */
const exportEnquiriesCSV = async (req, res, next) => {
  try {
    const scopedClientIds = await getScopedClientIdsSet(req.user);
    let enquiries = [];
    if (db.isMySQLConnected()) {
      enquiries = await db.query(
        `SELECT e.user_id, e.message, e.reference_id, e.enquiry_type, s.symbol as stock_symbol, s.name as stock_name,
                e.full_name, e.email, e.mobile_number, e.quantity, e.status, e.created_at
         FROM enquiries e
         JOIN stocks s ON e.stock_id = s.id
         ORDER BY e.created_at DESC`
      );
    } else {
      const store = db.getFallbackStore();
      enquiries = store.enquiries.map(e => {
        const s = store.stocks.find(st => st.id === e.stock_id);
        return {
          user_id: e.user_id,
          message: e.message,
          reference_id: e.reference_id,
          enquiry_type: e.enquiry_type,
          stock_symbol: s ? s.symbol : 'UNKNOWN',
          stock_name: s ? s.name : 'Unknown',
          full_name: e.full_name,
          email: e.email,
          mobile_number: e.mobile_number,
          quantity: e.quantity,
          status: e.status,
          created_at: e.created_at
        };
      });
    }

    if (scopedClientIds !== null) {
      enquiries = enquiries.filter(e => isEnquiryOwnedByBroker(req.user, e, scopedClientIds));
    }

    const headers = 'Reference ID,Enquiry Type,Stock Symbol,Stock Name,Full Name,Email,Mobile,Quantity,Status,Created At\n';
    const rows = enquiries.map(e => {
      const cleanMsg = (str) => `"${String(str || '').replace(/"/g, '""')}"`;
      return [
        cleanMsg(e.reference_id),
        cleanMsg(e.enquiry_type),
        cleanMsg(e.stock_symbol),
        cleanMsg(e.stock_name),
        cleanMsg(e.full_name),
        cleanMsg(e.email),
        cleanMsg(e.mobile_number),
        e.quantity || 0,
        cleanMsg(e.status),
        cleanMsg(e.created_at)
      ].join(',');
    }).join('\n');

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="finvexa_enquiries_export.csv"');
    return res.status(200).send(headers + rows);
  } catch (err) {
    next(err);
  }
};

/**
 * Admin: Sync all ~2,200+ NSE Equity symbols from official NSE archive
 * POST /api/admin/stocks/sync-nse
 */
const syncNseStocks = async (req, res, next) => {
  try {
    const summary = await syncAllNseEquities();
    await logActivity(
      req.user.id,
      'SYNC_NSE_STOCKS',
      'STOCK',
      'NSE_MASTER',
      `Synced NSE Equity master: ${summary.insertedCount} new stocks added (${summary.totalInDb} total active)`,
      req.ip
    );
    return apiSuccess(
      res,
      `NSE Master Sync complete: ${summary.insertedCount} new stocks added (${summary.totalInDb} total active).`,
      summary
    );
  } catch (err) {
    next(err);
  }
};

/**
 * Admin: Manage Stocks (Add, Update, Delete)
 */
const createStock = async (req, res, next) => {
  try {
    const data = req.body;
    let newId = 0;
    if (db.isMySQLConnected()) {
      const resDb = await db.query(
        `INSERT INTO stocks (symbol, name, category, sector, current_price, previous_close, day_high, day_low, year_high, year_low, volume, market_cap, pe_ratio, dividend_yield, description, is_active, data_source)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, TRUE, 'DEMO')`,
        [data.symbol, data.name, data.category, data.sector, data.current_price, data.previous_close, data.day_high, data.day_low, data.year_high, data.year_low, data.volume || 0, data.market_cap || '0 Cr', data.pe_ratio || 0, data.dividend_yield || 0, data.description || '']
      );
      newId = resDb.insertId;
    } else {
      const store = db.getFallbackStore();
      newId = store.stocks.length + 1;
      store.stocks.push({
        id: newId,
        ...data,
        is_active: 1,
        data_source: 'DEMO',
        last_updated_at: new Date().toISOString()
      });
    }

    await logActivity(req.user.id, 'STOCK_CREATED', 'STOCK', newId, `Added stock ${data.symbol}`);
    return apiSuccess(res, 'Stock record created successfully.', { id: newId }, 201);
  } catch (err) {
    next(err);
  }
};

const updateStock = async (req, res, next) => {
  try {
    const { id } = req.params;
    const data = req.body;

    if (db.isMySQLConnected()) {
      await db.query(
        `UPDATE stocks SET symbol = ?, name = ?, category = ?, sector = ?, current_price = ?, previous_close = ?, day_high = ?, day_low = ?, year_high = ?, year_low = ?, is_active = ?, description = ? WHERE id = ?`,
        [data.symbol, data.name, data.category, data.sector, data.current_price, data.previous_close, data.day_high, data.day_low, data.year_high, data.year_low, data.is_active ? 1 : 0, data.description, id]
      );
    } else {
      const store = db.getFallbackStore();
      const s = store.stocks.find(stock => stock.id === Number(id));
      if (s) {
        Object.assign(s, data);
        s.last_updated_at = new Date().toISOString();
      }
    }

    await logActivity(req.user.id, 'STOCK_UPDATED', 'STOCK', id, `Updated stock ${data.symbol || id}`);
    return apiSuccess(res, 'Stock updated successfully.');
  } catch (err) {
    next(err);
  }
};

const deleteStock = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (db.isMySQLConnected()) {
      await db.query('UPDATE stocks SET is_active = FALSE WHERE id = ?', [id]);
    } else {
      const store = db.getFallbackStore();
      const s = store.stocks.find(stock => stock.id === Number(id));
      if (s) s.is_active = 0;
    }

    await logActivity(req.user.id, 'STOCK_DEACTIVATED', 'STOCK', id, `Deactivated stock ${id}`);
    return apiSuccess(res, 'Stock marked inactive successfully.');
  } catch (err) {
    next(err);
  }
};

const getActivityLogs = async (req, res, next) => {
  try {
    let logs = [];
    if (db.isMySQLConnected()) {
      logs = await db.query(
        `SELECT l.*, u.full_name as admin_name
         FROM admin_activity_logs l
         LEFT JOIN users u ON l.admin_id = u.id
         ORDER BY l.created_at DESC LIMIT 50`
      );
    } else {
      const store = db.getFallbackStore();
      logs = store.admin_activity_logs.slice(0, 50);
    }
    return apiSuccess(res, 'Admin activity logs retrieved', { logs });
  } catch (err) {
    next(err);
  }
};

const getContactMessages = async (req, res, next) => {
  try {
    let messages = [];
    if (db.isMySQLConnected()) {
      messages = await db.query('SELECT * FROM contact_messages ORDER BY created_at DESC');
    } else {
      const store = db.getFallbackStore();
      messages = [...store.contact_messages].reverse();
    }
    return apiSuccess(res, 'Contact messages retrieved', { messages });
  } catch (err) {
    next(err);
  }
};

const updateContactMessageStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    if (db.isMySQLConnected()) {
      await db.query('UPDATE contact_messages SET status = ? WHERE id = ?', [status, id]);
    } else {
      const store = db.getFallbackStore();
      const m = store.contact_messages.find(msg => msg.id === Number(id));
      if (m) m.status = status;
    }
    return apiSuccess(res, `Message status marked as ${status}`);
  } catch (err) {
    next(err);
  }
};

/**
 * Admin: List Open Demat KYC Applications
 * GET /api/admin/kyc
 */
const getKycApplications = async (req, res, next) => {
  try {
    await ensureBrokerSchema();
    const { filter = 'ALL', search = '' } = req.query;
    const scopedBrokerId = getScopedBrokerId(req.user);
    let rows = [];

    if (db.isMySQLConnected()) {
      let sql = `
        SELECT u.id, u.client_code, u.broker_id, u.full_name, u.email, u.email_verified, u.mobile_number,
               u.pan_number, u.aadhaar_number, u.date_of_birth, u.gender, u.address, u.city, u.state, u.pincode,
               u.occupation, u.income_range, u.source_of_income, u.trading_experience,
               u.bank_name, u.bank_account_number, u.bank_ifsc,
               u.demat_status, u.depository, u.dp_name, u.dp_id, u.bo_id, u.demat_account_no,
               u.kyc_documents, u.status, u.created_at,
               br.broker_code, br.broker_name
        FROM users u
        LEFT JOIN broker_references br ON u.broker_id = br.id
        WHERE (u.kyc_documents IS NOT NULL OR u.demat_status <> 'Not Linked')
      `;
      const params = [];
      if (scopedBrokerId !== null) {
        sql += ' AND u.broker_id = ?';
        params.push(scopedBrokerId);
      }
      sql += ' ORDER BY u.created_at DESC';
      rows = await db.query(sql, params);
    } else {
      const store = db.getFallbackStore();
      const brokers = Array.isArray(store.broker_references) ? store.broker_references : [];
      rows = store.users
        .filter(u => {
          const roles = u.roles || ['USER'];
          if (roles.includes('ADMIN') || roles.includes('BROKER')) return false;
          if (scopedBrokerId !== null && Number(u.broker_id || 0) !== scopedBrokerId) return false;
          return u.kyc_documents || (u.demat_status && u.demat_status !== 'Not Linked');
        })
        .map(u => {
          const br = u.broker_id ? brokers.find(b => b.id === Number(u.broker_id)) : null;
          return { ...u, broker_code: br?.broker_code || null, broker_name: br?.broker_name || null };
        });
    }

    let applications = rows.map(r => ({
      ...formatAdminKycApplicant(r),
      broker_id: r.broker_id ? Number(r.broker_id) : null,
      broker_code: r.broker_code || null,
      broker_name: r.broker_name || null,
    }));

    if (filter === 'PENDING') {
      applications = applications.filter(a => a.demat_status.startsWith('KYC Submitted'));
    } else if (filter === 'APPROVED') {
      applications = applications.filter(a => a.demat_status.startsWith('Active'));
    } else if (filter === 'REJECTED') {
      applications = applications.filter(a => a.demat_status.startsWith('KYC Rejected'));
    }

    if (search.trim()) {
      const q = search.trim().toLowerCase();
      applications = applications.filter(
        a =>
          a.full_name?.toLowerCase().includes(q) ||
          a.email?.toLowerCase().includes(q) ||
          a.client_code?.toLowerCase().includes(q) ||
          a.pan_number?.toLowerCase().includes(q)
      );
    }

    return apiSuccess(res, 'KYC applications retrieved', { applications });
  } catch (err) {
    next(err);
  }
};

/**
 * Admin: Approve or Reject an Open Demat KYC Application
 * PATCH /api/admin/kyc/:id/review
 */
const reviewKycApplication = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { decision, reason = '', depository, dp_name, dp_id, bo_id, demat_account_no } = req.body;

    if (!['APPROVE', 'REJECT'].includes(decision)) {
      return apiError(res, 'Decision must be either APPROVE or REJECT.', 422);
    }

    if (decision === 'REJECT' && String(reason || '').trim().length < 5) {
      return apiError(res, 'Please enter a rejection reason (at least 5 characters).', 422);
    }

    await assertCanAccessClientById(req.user, id);

    let nextDematStatus = '';
    let dematInfo = null;

    if (decision === 'APPROVE') {
      nextDematStatus = 'Active (Partner Linked)';
      dematInfo = buildApprovedDematDetails(id, { depository, dp_name, dp_id, bo_id, demat_account_no });
    } else {
      nextDematStatus = `KYC Rejected (${String(reason).trim().slice(0, 60)})`;
    }

    let applicantEmail = '';
    let applicantName = '';
    let applicantCode = '';

    if (db.isMySQLConnected()) {
      const existing = await db.query('SELECT id, full_name, client_code, email FROM users WHERE id = ?', [id]);
      if (existing.length === 0) {
        return apiError(res, 'Applicant user not found.', 404);
      }
      applicantEmail = existing[0].email || '';
      applicantName = existing[0].full_name || 'Investor';
      applicantCode = existing[0].client_code || '';

      if (decision === 'APPROVE') {
        await db.query(
          `UPDATE users
           SET demat_status = ?, depository = ?, dp_name = ?, dp_id = ?, bo_id = ?, demat_account_no = ?, updated_at = NOW()
           WHERE id = ?`,
          [
            nextDematStatus,
            dematInfo.depository,
            dematInfo.dp_name,
            dematInfo.dp_id,
            dematInfo.bo_id,
            dematInfo.demat_account_no,
            id
          ]
        );
      } else {
        await db.query('UPDATE users SET demat_status = ?, updated_at = NOW() WHERE id = ?', [nextDematStatus, id]);
      }
    } else {
      const store = db.getFallbackStore();
      const u = store.users.find(item => item.id === Number(id));
      if (!u) return apiError(res, 'Applicant user not found.', 404);
      applicantEmail = u.email || '';
      applicantName = u.full_name || 'Investor';
      applicantCode = u.client_code || '';
      u.demat_status = nextDematStatus;
      if (decision === 'APPROVE') {
        Object.assign(u, dematInfo);
      }
      u.updated_at = new Date().toISOString();
    }

    await logActivity(
      req.user.id,
      decision === 'APPROVE' ? 'KYC_APPROVED' : 'KYC_REJECTED',
      'USER_KYC',
      id,
      decision === 'APPROVE'
        ? `Approved KYC & activated Demat ${dematInfo.demat_account_no}`
        : `Rejected KYC: ${String(reason).trim()}`
    );

    let emailResult = { sent: false };
    if (decision === 'APPROVE' && applicantEmail) {
      emailResult = await sendDematCredentialsEmail({
        to: applicantEmail,
        fullName: applicantName,
        clientCode: applicantCode,
        email: applicantEmail,
        dematDetails: dematInfo,
        purpose: 'KYC_APPROVED'
      });
    }

    return apiSuccess(
      res,
      decision === 'APPROVE'
        ? emailResult.sent
          ? 'KYC approved, Demat activated, and confirmation email sent to client.'
          : 'KYC approved and partner Demat profile activated.'
        : 'KYC application marked as rejected.',
      { demat_status: nextDematStatus, demat_details: dematInfo, email_sent: emailResult.sent }
    );
  } catch (err) {
    if (err.statusCode) return apiError(res, err.message, err.statusCode);
    next(err);
  }
};

/**
 * Admin: Register a new client Open Demat KYC application on behalf of user (broker-assisted)
 * POST /api/admin/kyc/register
 */
const adminOpenDematRegistration = async (req, res, next) => {
  try {
    const {
      full_name,
      email,
      mobile_number,
      password,
      security_pin,
      aadhaar_number,
      pan_number,
      date_of_birth,
      gender,
      address,
      city,
      state,
      pincode,
      occupation,
      income_range,
      source_of_income = '',
      trading_experience,
      bank_name = '',
      bank_account_number = '',
      bank_ifsc = '',
      documents,
      segments = [],
      fno_proof_type = '',
      auto_approve = true,
      must_change_password = false,
      depository = 'CDSL',
      dp_name = '',
      dp_id = '',
      bo_id = '',
      demat_account_no = '',
      broker_id: requestedBrokerId = null
    } = req.body;

    await ensureBrokerSchema();
    let assignedBrokerId = null;
    if (isBrokerUser(req.user)) {
      assignedBrokerId = getScopedBrokerId(req.user);
      if (!assignedBrokerId || assignedBrokerId <= 0) {
        return apiError(res, 'Your broker account is not linked to an active Broker ID.', 403);
      }
    } else if (requestedBrokerId) {
      const br = await resolveBrokerById(requestedBrokerId);
      if (!br) return apiError(res, 'Selected broker not found.', 404);
      assignedBrokerId = br.id;
    }

    const saltRounds = 10;
    const password_hash = await bcrypt.hash(password, saltRounds);
    const security_pin_hash = await bcrypt.hash(String(security_pin), saltRounds);
    const cleanAadhaar = String(aadhaar_number || '').replace(/\D/g, '');
    const cleanPan = String(pan_number || '').trim().toUpperCase();
    const cleanIfsc = String(bank_ifsc || '').trim().toUpperCase();
    const combinedAddress = `${String(address || '').trim()}, ${String(city || '').trim()}, ${String(state || '').trim()} - ${String(pincode || '').trim()}`;

    const initialDematStatus = auto_approve
      ? 'Active (Partner Linked)'
      : 'KYC Submitted (Pending Verification)';

    if (db.isMySQLConnected()) {
      const existing = await db.query('SELECT id FROM users WHERE email = ?', [email]);
      if (existing.length > 0) {
        return apiError(res, 'An account with this email address already exists.', 409);
      }

      const existingKyc = await db.query(
        'SELECT id, aadhaar_number, pan_number FROM users WHERE aadhaar_number = ? OR pan_number = ? LIMIT 1',
        [cleanAadhaar, cleanPan]
      );
      if (existingKyc.length > 0) {
        if (existingKyc[0].aadhaar_number === cleanAadhaar) {
          return apiError(res, 'An account with this Aadhaar number already exists.', 409);
        }
        return apiError(res, 'An account with this PAN number already exists.', 409);
      }

      const prelimCode = `FXP_${Date.now()}`;
      const kycDocsMeta = processAndSaveKycDocuments(prelimCode, documents);
      kycDocsMeta._onboarding_channel = 'ADMIN_BROKER_ASSISTED';
      kycDocsMeta._registered_by_admin_id = req.user.id;
      if (Array.isArray(segments) && segments.length > 0) {
        kycDocsMeta._segments = segments;
        if (segments.includes('future_options') && fno_proof_type) {
          kycDocsMeta._fno_proof_type = fno_proof_type;
        }
      }

      let newUserId;
      let client_code;
      let dematInfo = null;
      try {
        const result = await db.query(
          `INSERT INTO users (
            broker_id, full_name, email, email_verified, mobile_number, password_hash, security_pin_hash,
            aadhaar_number, pan_number, date_of_birth, gender, address, city, state, pincode,
            occupation, income_range, source_of_income, trading_experience,
            bank_name, bank_account_number, bank_ifsc, kyc_documents, demat_status, status, must_change_password
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            assignedBrokerId,
            full_name, email, true, mobile_number, password_hash, security_pin_hash,
            cleanAadhaar, cleanPan, date_of_birth, gender, combinedAddress, city, state, pincode,
            occupation, income_range, source_of_income, trading_experience,
            bank_name, bank_account_number, cleanIfsc, JSON.stringify(kycDocsMeta),
            initialDematStatus, 'ACTIVE', must_change_password ? 1 : 0
          ]
        );

        newUserId = result.insertId;
        client_code = generateClientCode(newUserId);

        if (auto_approve) {
          dematInfo = buildApprovedDematDetails(newUserId, { depository, dp_name, dp_id, bo_id, demat_account_no });
          await db.query(
            `UPDATE users
             SET client_code = ?, depository = ?, dp_name = ?, dp_id = ?, bo_id = ?, demat_account_no = ?
             WHERE id = ?`,
            [client_code, dematInfo.depository, dematInfo.dp_name, dematInfo.dp_id, dematInfo.bo_id, dematInfo.demat_account_no, newUserId]
          );
        } else {
          await db.query('UPDATE users SET client_code = ? WHERE id = ?', [client_code, newUserId]);
        }

        await db.query('INSERT INTO user_roles (user_id, role_id) VALUES (?, 2)', [newUserId]);
        await db.query('INSERT INTO watchlists (user_id, name) VALUES (?, ?)', [newUserId, 'My Watchlist']);
      } catch (dbErr) {
        cleanupKycDocuments(prelimCode);
        throw dbErr;
      }

      await logActivity(
        req.user.id,
        'ADMIN_OPEN_DEMAT_REGISTRATION',
        'USER_KYC',
        newUserId,
        `Broker-assisted Open Demat registration for ${full_name} (${client_code}) — ${initialDematStatus}`
      );

      const [createdRow] = await db.query(
        `SELECT id, client_code, full_name, email, email_verified, mobile_number,
                pan_number, aadhaar_number, date_of_birth, gender, address, city, state, pincode,
                occupation, income_range, source_of_income, trading_experience,
                bank_name, bank_account_number, bank_ifsc,
                demat_status, depository, dp_name, dp_id, bo_id, demat_account_no,
                kyc_documents, status, created_at
         FROM users WHERE id = ?`,
        [newUserId]
      );

      const emailResult = await sendDematCredentialsEmail({
        to: email,
        fullName: full_name,
        clientCode: client_code,
        email,
        password,
        securityPin: security_pin,
        dematDetails: auto_approve ? dematInfo : null,
        mustChangePassword: Boolean(must_change_password),
        purpose: 'DEMAT_OPENED'
      });

      return apiSuccess(
        res,
        emailResult.sent
          ? 'Client Open Demat account registered and credentials emailed.'
          : 'Client Open Demat account registered successfully.',
        {
          applicant: formatAdminKycApplicant(createdRow),
          demat_details: dematInfo,
          email_sent: emailResult.sent
        },
        201
      );
    } else {
      const store = db.getFallbackStore();
      const existing = store.users.find(u => u.email.toLowerCase() === email.toLowerCase());
      if (existing) {
        return apiError(res, 'An account with this email address already exists.', 409);
      }
      const existingKyc = store.users.find(u => u.aadhaar_number === cleanAadhaar || u.pan_number === cleanPan);
      if (existingKyc) {
        if (existingKyc.aadhaar_number === cleanAadhaar) {
          return apiError(res, 'An account with this Aadhaar number already exists.', 409);
        }
        return apiError(res, 'An account with this PAN number already exists.', 409);
      }

      const newUserId = store.users.length + 1;
      const client_code = generateClientCode(newUserId);
      const kycDocsMeta = processAndSaveKycDocuments(client_code, documents);
      kycDocsMeta._onboarding_channel = 'ADMIN_BROKER_ASSISTED';
      kycDocsMeta._registered_by_admin_id = req.user.id;
      if (Array.isArray(segments) && segments.length > 0) {
        kycDocsMeta._segments = segments;
        if (segments.includes('future_options') && fno_proof_type) {
          kycDocsMeta._fno_proof_type = fno_proof_type;
        }
      }

      const dematInfo = auto_approve
        ? buildApprovedDematDetails(newUserId, { depository, dp_name, dp_id, bo_id, demat_account_no })
        : {};

      const newUser = {
        id: newUserId,
        client_code,
        broker_id: assignedBrokerId,
        full_name,
        email,
        email_verified: true,
        mobile_number,
        password_hash,
        security_pin_hash,
        aadhaar_number: cleanAadhaar,
        pan_number: cleanPan,
        date_of_birth,
        gender,
        address: combinedAddress,
        city,
        state,
        pincode,
        occupation,
        income_range,
        source_of_income,
        trading_experience,
        kyc_documents: kycDocsMeta,
        demat_status: initialDematStatus,
        ...dematInfo,
        total_deposit: 0,
        total_withdrawn: 0,
        net_profit: 0,
        bank_name,
        bank_account_number,
        bank_ifsc: cleanIfsc,
        bank_branch: '',
        status: 'ACTIVE',
        must_change_password: must_change_password ? 1 : 0,
        roles: ['USER'],
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      };
      store.users.push(newUser);
      store.watchlists.push({ id: store.watchlists.length + 1, user_id: newUserId, stock_ids: [] });

      await logActivity(
        req.user.id,
        'ADMIN_OPEN_DEMAT_REGISTRATION',
        'USER_KYC',
        newUserId,
        `Broker-assisted Open Demat registration for ${full_name} (${client_code}) — ${initialDematStatus}`
      );

      const emailResult = await sendDematCredentialsEmail({
        to: email,
        fullName: full_name,
        clientCode: client_code,
        email,
        password,
        securityPin: security_pin,
        dematDetails: auto_approve ? dematInfo : null,
        mustChangePassword: Boolean(must_change_password),
        purpose: 'DEMAT_OPENED'
      });

      return apiSuccess(
        res,
        emailResult.sent
          ? 'Client Open Demat account registered and credentials emailed.'
          : 'Client Open Demat account registered successfully.',
        {
          applicant: formatAdminKycApplicant(newUser),
          demat_details: auto_approve ? dematInfo : null,
          email_sent: emailResult.sent
        },
        201
      );
    }
  } catch (err) {
    if (err.statusCode) {
      return apiError(res, err.message, err.statusCode);
    }
    next(err);
  }
};

/**
 * Admin: Reset a client's Password and/or 6-Digit Security PIN
 * POST /api/admin/users/:id/reset-credentials
 */
const adminResetUserCredentials = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { new_password = '', new_pin = '', must_change_password = true } = req.body;

    const cleanPassword = String(new_password || '');
    const cleanPin = String(new_pin || '').trim();

    if (!cleanPassword && !cleanPin) {
      return apiError(res, 'Please provide a new password, a new 6-digit Security PIN, or both.', 422);
    }

    if (cleanPassword) {
      if (
        cleanPassword.length < 8 ||
        !/[A-Z]/.test(cleanPassword) ||
        !/[a-z]/.test(cleanPassword) ||
        !/[0-9]/.test(cleanPassword) ||
        !/[^A-Za-z0-9]/.test(cleanPassword)
      ) {
        return apiError(
          res,
          'Password must be 8+ characters with uppercase, lowercase, number, and special character.',
          422
        );
      }
    }

    if (cleanPin && !/^\d{6}$/.test(cleanPin)) {
      return apiError(res, 'Security PIN must be exactly 6 digits.', 422);
    }

    const saltRounds = 10;
    const passwordHash = cleanPassword ? await bcrypt.hash(cleanPassword, saltRounds) : null;
    const pinHash = cleanPin ? await bcrypt.hash(cleanPin, saltRounds) : null;

    let targetUser = null;

    if (db.isMySQLConnected()) {
      const rows = await db.query(
        `SELECT u.id, u.full_name, u.email, u.client_code, u.broker_id, GROUP_CONCAT(r.name) as roles
         FROM users u
         LEFT JOIN user_roles ur ON u.id = ur.user_id
         LEFT JOIN roles r ON ur.role_id = r.id
         WHERE u.id = ?
         GROUP BY u.id`,
        [id]
      );
      if (rows.length === 0) return apiError(res, 'Client account not found.', 404);
      targetUser = rows[0];
      const targetRoles = String(targetUser.roles || '').split(',');
      if (targetRoles.includes('ADMIN') || targetRoles.includes('BROKER')) {
        return apiError(res, 'Cannot reset credentials for an admin or broker account from this endpoint.', 403);
      }
      if (!canAccessClient(req.user, targetUser)) {
        return apiError(res, 'Access Denied: This client is not assigned to your broker account.', 403);
      }

      const updates = [];
      const params = [];
      if (passwordHash) {
        updates.push('password_hash = ?', 'must_change_password = ?', 'token_version = COALESCE(token_version, 1) + 1');
        params.push(passwordHash, must_change_password ? 1 : 0);
      }
      if (pinHash) {
        updates.push('security_pin_hash = ?');
        params.push(pinHash);
      }
      updates.push('updated_at = NOW()');
      params.push(id);

      await db.query(`UPDATE users SET ${updates.join(', ')} WHERE id = ?`, params);
    } else {
      const store = db.getFallbackStore();
      targetUser = store.users.find((u) => u.id === Number(id));
      if (!targetUser) return apiError(res, 'Client account not found.', 404);
      if ((targetUser.roles || []).includes('ADMIN') || (targetUser.roles || []).includes('BROKER')) {
        return apiError(res, 'Cannot reset credentials for an admin or broker account from this endpoint.', 403);
      }
      if (!canAccessClient(req.user, targetUser)) {
        return apiError(res, 'Access Denied: This client is not assigned to your broker account.', 403);
      }
      if (passwordHash) {
        targetUser.password_hash = passwordHash;
        targetUser.must_change_password = must_change_password ? 1 : 0;
        targetUser.token_version = Number(targetUser.token_version || 1) + 1;
      }
      if (pinHash) {
        targetUser.security_pin_hash = pinHash;
      }
      targetUser.updated_at = new Date().toISOString();
    }

    if (targetUser?.email) {
      clearLoginAttempts(targetUser.email);
    }

    const changedParts = [cleanPassword ? 'Password' : '', cleanPin ? 'Security PIN' : ''].filter(Boolean).join(' & ');
    await logActivity(
      req.user.id,
      'ADMIN_RESET_CREDENTIALS',
      'USER',
      id,
      `Reset ${changedParts} for ${targetUser.full_name} (${targetUser.client_code || `#${id}`})`,
      req.ip
    );

    let emailResult = { sent: false };
    if (targetUser?.email) {
      emailResult = await sendDematCredentialsEmail({
        to: targetUser.email,
        fullName: targetUser.full_name,
        clientCode: targetUser.client_code,
        email: targetUser.email,
        password: cleanPassword || '',
        securityPin: cleanPin || '',
        mustChangePassword: Boolean(cleanPassword && must_change_password),
        purpose: 'CREDENTIALS_RESET'
      });
    }

    return apiSuccess(
      res,
      emailResult.sent
        ? `${changedParts} reset successfully and emailed to ${targetUser.email}.`
        : `${changedParts} reset successfully for ${targetUser.full_name}.`,
      {
        user_id: Number(id),
        client_code: targetUser.client_code || '',
        email: targetUser.email,
        reset_password: Boolean(cleanPassword),
        reset_pin: Boolean(cleanPin),
        email_sent: emailResult.sent
      }
    );
  } catch (err) {
    next(err);
  }
};

/**
 * Admin: Stream uploaded KYC document file securely for inspection
 * GET /api/admin/kyc/:id/document/:docKey
 */
const getKycDocument = async (req, res, next) => {
  try {
    const { id, docKey } = req.params;
    await assertCanAccessClientById(req.user, id);
    let userRow = null;

    if (db.isMySQLConnected()) {
      const rows = await db.query('SELECT id, kyc_documents FROM users WHERE id = ?', [id]);
      if (rows.length > 0) userRow = rows[0];
    } else {
      const store = db.getFallbackStore();
      userRow = store.users.find(u => u.id === Number(id)) || null;
    }

    if (!userRow) {
      return apiError(res, 'Applicant user not found.', 404);
    }

    const fileMeta = resolveSafeKycDoc(userRow, docKey);
    const safeDownloadName = String(fileMeta.fileName || docKey)
      .replace(/[^A-Za-z0-9._-]/g, '_')
      .slice(0, 80);
    const disposition = fileMeta.mimeType === 'application/pdf' ? 'attachment' : 'inline';
    res.setHeader('Content-Type', fileMeta.mimeType);
    res.setHeader('Content-Disposition', `${disposition}; filename="${safeDownloadName}"`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    return res.sendFile(fileMeta.absolutePath);
  } catch (err) {
    if (err.statusCode) {
      return apiError(res, err.message, err.statusCode);
    }
    next(err);
  }
};

/**
 * Impersonate a client account from Admin / Broker panel
 * POST /api/admin/users/:id/impersonate
 */
const impersonateClient = async (req, res, next) => {
  try {
    const targetId = Number(req.params.id);
    if (!Number.isInteger(targetId) || targetId <= 0) {
      return apiError(res, 'Valid client user ID is required.', 422);
    }

    const targetMeta = await assertCanAccessClientById(req.user, targetId);
    const targetRoles = Array.isArray(targetMeta.roles)
      ? targetMeta.roles
      : targetMeta.roles
      ? String(targetMeta.roles).split(',')
      : ['USER'];

    if (targetRoles.includes('ADMIN') || targetRoles.includes('BROKER')) {
      return apiError(res, 'Cannot impersonate Administrator or Broker accounts.', 403);
    }

    if (targetMeta.status !== 'ACTIVE') {
      return apiError(res, 'Cannot log in as a blocked or inactive client. Unblock the account first.', 400);
    }

    const clientUser = await loadUserById(targetId);
    if (!clientUser) {
      return apiError(res, 'Client account not found.', 404);
    }

    const impersonatedBy = {
      id: req.user.id,
      full_name: req.user.full_name,
      email: req.user.email,
      role: isSuperAdmin(req.user) ? 'ADMIN' : 'BROKER'
    };

    const token = generateToken(
      {
        id: clientUser.id,
        email: clientUser.email,
        roles: clientUser.roles,
        token_version: Number(clientUser._tokenVersion || 1),
        impersonatedBy
      },
      '2h'
    );

    res.cookie('finvexa_token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 2 * 60 * 60 * 1000
    });

    await logActivity(
      req.user.id,
      'IMPERSONATE_CLIENT',
      'user',
      targetId,
      `Logged into client panel for ${clientUser.full_name} (${clientUser.client_code || clientUser.email})`,
      req.ip
    );

    return apiSuccess(res, `Logged into ${clientUser.full_name}'s client panel.`, {
      token,
      user: clientUser,
      impersonatedBy
    });
  } catch (err) {
    if (err.statusCode) {
      return apiError(res, err.message, err.statusCode);
    }
    next(err);
  }
};

module.exports = {
  getDashboardStats,
  getUsers,
  updateUserStatus,
  assignClientBroker,
  impersonateClient,
  getKycApplications,
  reviewKycApplication,
  adminOpenDematRegistration,
  adminResetUserCredentials,
  getKycDocument,
  getEnquiries,
  updateEnquiryStatus,
  addEnquiryNote,
  exportEnquiriesCSV,
  createStock,
  updateStock,
  deleteStock,
  syncNseStocks,
  getActivityLogs,
  getContactMessages,
  updateContactMessageStatus
};
