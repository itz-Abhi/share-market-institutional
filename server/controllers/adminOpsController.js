const db = require('../config/db');
const { apiSuccess, apiError } = require('../utils/helpers');
const { isSmtpConfigured, getTransporter } = require('../services/emailService');

const ALLOWED_SECTIONS = [
  'promotions',
  'insights',
  'tax',
  'bulkEmail',
  'notifications',
  'support',
  'feedback',
  'closure'
];

const DEFAULT_SEED_ITEMS = [
  { section: 'promotions', title: 'Zero Brokerage on Equity Delivery', subtitle: 'Dashboard Hero Banner', meta_value: 'Start Investing', extra_json: { clicks: 412 }, status: 'ACTIVE' },
  { section: 'promotions', title: 'Refer & Earn ₹500 Brokerage Credit', subtitle: 'Client Portal Sidebar', meta_value: 'Invite Friend', extra_json: { clicks: 289 }, status: 'ACTIVE' },
  { section: 'insights', title: 'NIFTY 50 Weekly Outlook: Key Support at 24,100', subtitle: 'Index Research', meta_value: '24,650', extra_json: { date: '2026-12-16' }, status: 'PUBLISHED' },
  { section: 'insights', title: 'Banking Sector Q3 Preview: HDFC & ICICI Focus', subtitle: 'Sectoral Report', meta_value: 'Buy on Dips', extra_json: { date: '2026-12-15' }, status: 'PUBLISHED' },
  { section: 'tax', title: 'Basic Demat & Equity', subtitle: '₹0 (1st Year)', meta_value: '₹10 / order (F&O)', extra_json: { gst: '18% GST + STT', activeClients: 142 }, status: 'ACTIVE' },
  { section: 'tax', title: 'GrowSmart Pro Trader', subtitle: '₹999 / year', meta_value: '₹10 / order (Flat)', extra_json: { gst: '18% GST + STT', activeClients: 58 }, status: 'ACTIVE' },
  { section: 'bulkEmail', title: 'December F&O Expiry Margin Reminder', subtitle: 'Active F&O Clients', meta_value: '84', extra_json: { sentCount: 84, date: '2026-12-15' }, status: 'SENT' },
  { section: 'notifications', title: 'NSE Trading Holiday Notice', subtitle: 'In-App + Push', meta_value: 'All Clients', extra_json: { date: '2026-12-16' }, status: 'DELIVERED' },
  { section: 'support', title: 'Margin pledge limit query', subtitle: 'Demo Investor (FNV-1002)', meta_value: 'HIGH', extra_json: { ticket: 'SUP-1042' }, status: 'OPEN' },
  { section: 'feedback', title: 'Order execution and wallet PayIn approval is super fast.', subtitle: 'Demo Investor', meta_value: '5/5', extra_json: { ticket: 'FBK-209' }, status: 'REVIEWED' },
  { section: 'closure', title: 'Amit Verma (FNV-1008)', subtitle: 'Consolidating to single Demat', meta_value: '₹0', extra_json: { requestId: 'CLS-301', openPositions: 0 }, status: 'PENDING' }
];

let tableInitialized = false;

async function ensureOperationsTable() {
  if (!db.isMySQLConnected() || tableInitialized) return;
  await db.query(`
    CREATE TABLE IF NOT EXISTS admin_operations_items (
      id INT AUTO_INCREMENT PRIMARY KEY,
      section VARCHAR(40) NOT NULL,
      title VARCHAR(255) NOT NULL,
      subtitle VARCHAR(255) DEFAULT '',
      meta_value VARCHAR(255) DEFAULT '',
      extra_json JSON NULL,
      status VARCHAR(40) NOT NULL DEFAULT 'ACTIVE',
      created_by INT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      INDEX idx_ops_section (section),
      INDEX idx_ops_status (status)
    ) ENGINE=InnoDB
  `);

  const countRows = await db.query('SELECT COUNT(*) as total FROM admin_operations_items');
  if (Number(countRows[0]?.total || 0) === 0) {
    for (const item of DEFAULT_SEED_ITEMS) {
      await db.query(
        'INSERT INTO admin_operations_items (section, title, subtitle, meta_value, extra_json, status) VALUES (?, ?, ?, ?, ?, ?)',
        [item.section, item.title, item.subtitle, item.meta_value, JSON.stringify(item.extra_json), item.status]
      );
    }
  }
  tableInitialized = true;
}

function getFallbackOpsStore() {
  const store = db.getFallbackStore();
  if (!Array.isArray(store.admin_operations_items)) {
    store.admin_operations_items = DEFAULT_SEED_ITEMS.map((item, idx) => ({
      id: idx + 1,
      ...item,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    }));
  }
  return store.admin_operations_items;
}

function formatOpsRow(row) {
  let extra = row.extra_json || {};
  if (typeof extra === 'string') {
    try {
      extra = JSON.parse(extra);
    } catch {
      extra = {};
    }
  }
  return {
    id: row.id,
    section: row.section,
    title: row.title,
    subtitle: row.subtitle || '',
    meta_value: row.meta_value || '',
    extra: extra || {},
    status: row.status,
    created_at: row.created_at,
    updated_at: row.updated_at || row.created_at
  };
}

async function logOpsAction(adminId, action, entityId, details, ip = '127.0.0.1') {
  try {
    if (db.isMySQLConnected()) {
      await db.query(
        'INSERT INTO admin_activity_logs (admin_id, action, entity_type, entity_id, details, ip_address) VALUES (?, ?, ?, ?, ?, ?)',
        [adminId, action, 'ADMIN_OPERATIONS', String(entityId), details, ip]
      );
    } else {
      const store = db.getFallbackStore();
      store.admin_activity_logs.unshift({
        id: store.admin_activity_logs.length + 1,
        admin_id: adminId,
        action,
        entity_type: 'ADMIN_OPERATIONS',
        entity_id: String(entityId),
        details,
        ip_address: ip,
        created_at: new Date().toISOString()
      });
    }
  } catch {
    // non-fatal audit log error
  }
}

/**
 * GET /api/admin/operations?section=...&search=...
 */
const getOperationsItems = async (req, res, next) => {
  try {
    const { section = '', search = '' } = req.query;
    if (section && !ALLOWED_SECTIONS.includes(section)) {
      return apiError(res, 'Unsupported operations section', 400);
    }

    let rows = [];
    if (db.isMySQLConnected()) {
      await ensureOperationsTable();
      if (section) {
        rows = await db.query(
          'SELECT * FROM admin_operations_items WHERE section = ? ORDER BY created_at DESC, id DESC',
          [section]
        );
      } else {
        rows = await db.query('SELECT * FROM admin_operations_items ORDER BY created_at DESC, id DESC');
      }
    } else {
      const list = getFallbackOpsStore();
      rows = section ? list.filter((r) => r.section === section) : [...list];
      rows.sort((a, b) => b.id - a.id);
    }

    let items = rows.map(formatOpsRow);
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      items = items.filter((item) => JSON.stringify(item).toLowerCase().includes(q));
    }

    return apiSuccess(res, 'Operations items retrieved', { items });
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/admin/operations
 */
const createOperationsItem = async (req, res, next) => {
  try {
    const { section, title, subtitle = '', meta_value = '', extra = {}, status } = req.body;
    if (!ALLOWED_SECTIONS.includes(section)) {
      return apiError(res, 'Invalid operations section', 422);
    }
    if (!title || !String(title).trim()) {
      return apiError(res, 'Title / Subject is required', 422);
    }

    const cleanTitle = String(title).trim().slice(0, 255);
    const cleanSubtitle = String(subtitle || '').trim().slice(0, 255);
    let cleanMeta = String(meta_value || '').trim().slice(0, 255);
    const mergedExtra = { ...(typeof extra === 'object' && extra ? extra : {}), date: new Date().toISOString().slice(0, 10) };

    const defaultStatusMap = {
      promotions: 'ACTIVE',
      insights: 'PUBLISHED',
      tax: 'ACTIVE',
      bulkEmail: 'SENT',
      notifications: 'DELIVERED',
      support: 'OPEN',
      feedback: 'NEW',
      closure: 'PENDING'
    };
    const nextStatus = String(status || defaultStatusMap[section] || 'ACTIVE').toUpperCase();

    // If Bulk Email: count matching clients & send formatted HTML email via SMTP when configured
    if (section === 'bulkEmail') {
      let recipients = [];
      if (db.isMySQLConnected()) {
        const users = await db.query("SELECT full_name, email, demat_status FROM users WHERE status = 'ACTIVE'");
        const audienceLower = cleanSubtitle.toLowerCase();
        recipients = users.filter((u) => {
          if (!u.email) return false;
          if (audienceLower.includes('pending')) return String(u.demat_status || '').includes('Pending');
          if (audienceLower.includes('approved') || audienceLower.includes('active demat')) {
            return String(u.demat_status || '').startsWith('Active');
          }
          return true;
        });
      } else {
        const store = db.getFallbackStore();
        const audienceLower = cleanSubtitle.toLowerCase();
        recipients = store.users.filter((u) => {
          if (!u.email) return false;
          if (audienceLower.includes('pending')) return String(u.demat_status || '').includes('Pending');
          if (audienceLower.includes('approved') || audienceLower.includes('active demat')) {
            return String(u.demat_status || '').startsWith('Active');
          }
          return true;
        });
      }

      const messageBody = String(mergedExtra.message || cleanMeta || 'Important update from GrowSmart Desk.').trim();
      mergedExtra.message = messageBody;
      mergedExtra.sentCount = recipients.length;
      mergedExtra.smtpConfigured = isSmtpConfigured();
      cleanMeta = String(recipients.length);

      let deliveredCount = 0;
      if (isSmtpConfigured() && recipients.length > 0) {
        const transporter = getTransporter();
        const results = await Promise.allSettled(
          recipients.slice(0, 100).map((u) =>
            transporter.sendMail({
              from: process.env.SMTP_FROM || process.env.SMTP_USER,
              to: u.email,
              subject: cleanTitle,
              text: `Hello ${u.full_name || 'Investor'},\n\n${messageBody}\n\nRegards,\nGrowSmart Desk`,
              html: `
                <div style="font-family:Poppins,Arial,sans-serif;max-width:600px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:12px;">
                  <h2 style="color:#0B1528;margin:0 0 12px;">${cleanTitle}</h2>
                  <p style="color:#334155;font-size:14px;line-height:1.6;">Hello <strong>${u.full_name || 'Investor'}</strong>,</p>
                  <div style="color:#1e293b;font-size:14px;line-height:1.6;white-space:pre-line;">${messageBody}</div>
                  <hr style="border:none;border-top:1px solid #e2e8f0;margin:20px 0;" />
                  <p style="color:#64748b;font-size:12px;margin:0;">GrowSmart Broking &amp; Advisory Desk</p>
                </div>
              `
            })
          )
        );
        deliveredCount = results.filter((r) => r.status === 'fulfilled').length;
      }
      mergedExtra.deliveredCount = deliveredCount;
    }

    let created = null;
    if (db.isMySQLConnected()) {
      await ensureOperationsTable();
      const result = await db.query(
        'INSERT INTO admin_operations_items (section, title, subtitle, meta_value, extra_json, status, created_by) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [section, cleanTitle, cleanSubtitle, cleanMeta, JSON.stringify(mergedExtra), nextStatus, req.user.id]
      );
      const rows = await db.query('SELECT * FROM admin_operations_items WHERE id = ?', [result.insertId]);
      created = formatOpsRow(rows[0]);
    } else {
      const list = getFallbackOpsStore();
      const nextId = list.reduce((m, r) => Math.max(m, r.id), 0) + 1;
      const row = {
        id: nextId,
        section,
        title: cleanTitle,
        subtitle: cleanSubtitle,
        meta_value: cleanMeta,
        extra_json: mergedExtra,
        status: nextStatus,
        created_by: req.user.id,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      };
      list.unshift(row);
      created = formatOpsRow(row);
    }

    await logOpsAction(req.user.id, `OPS_CREATE_${section.toUpperCase()}`, created.id, `Created ${section}: ${cleanTitle}`, req.ip);
    return apiSuccess(res, 'Record saved to database', { item: created }, 201);
  } catch (err) {
    next(err);
  }
};

/**
 * PATCH /api/admin/operations/:id/status
 */
const updateOperationsItemStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    if (!status || !String(status).trim()) {
      return apiError(res, 'Status is required', 422);
    }
    const cleanStatus = String(status).trim().toUpperCase();

    if (db.isMySQLConnected()) {
      await ensureOperationsTable();
      const existing = await db.query('SELECT * FROM admin_operations_items WHERE id = ?', [id]);
      if (existing.length === 0) return apiError(res, 'Record not found', 404);

      if (existing[0].section === 'closure' && ['APPROVED', 'CLOSED'].includes(cleanStatus)) {
        const row = formatOpsRow(existing[0]);
        const codeMatch = String(row.title || '').match(/\(([^)]+)\)/);
        const clientCode = row.extra?.client_code || (codeMatch ? codeMatch[1] : null);
        if (clientCode) {
          const users = await db.query(
            'SELECT id, wallet_balance FROM users WHERE client_code = ? LIMIT 1',
            [clientCode]
          );
          if (users.length > 0) {
            const targetUser = users[0];
            const openTrades = await db.query(
              "SELECT COUNT(*) AS cnt FROM client_trades WHERE user_id = ? AND status = 'OPEN'",
              [targetUser.id]
            );
            const openCount = Number(openTrades[0]?.cnt || 0);
            const bal = Number(targetUser.wallet_balance || 0);
            if (openCount > 0 || bal > 0) {
              return apiError(
                res,
                `Cannot approve closure: client has ${openCount} open position(s) and ₹${bal.toLocaleString('en-IN')} wallet balance.`,
                422
              );
            }
            await db.query(
              "UPDATE users SET status = 'INACTIVE', demat_status = 'Account Closed' WHERE id = ?",
              [targetUser.id]
            );
          }
        }
      }

      await db.query('UPDATE admin_operations_items SET status = ?, updated_at = NOW() WHERE id = ?', [cleanStatus, id]);
      const [updated] = await db.query('SELECT * FROM admin_operations_items WHERE id = ?', [id]);
      await logOpsAction(req.user.id, 'OPS_STATUS_UPDATE', id, `Updated ${existing[0].section} #${id} -> ${cleanStatus}`, req.ip);
      return apiSuccess(res, `Status updated to ${cleanStatus}`, { item: formatOpsRow(updated) });
    } else {
      const list = getFallbackOpsStore();
      const row = list.find((r) => r.id === Number(id));
      if (!row) return apiError(res, 'Record not found', 404);

      if (row.section === 'closure' && ['APPROVED', 'CLOSED'].includes(cleanStatus)) {
        const formatted = formatOpsRow(row);
        const codeMatch = String(formatted.title || '').match(/\(([^)]+)\)/);
        const clientCode = formatted.extra?.client_code || (codeMatch ? codeMatch[1] : null);
        if (clientCode) {
          const store = db.getFallbackStore();
          const targetUser = (store.users || []).find((u) => u.client_code === clientCode);
          if (targetUser) {
            const openCount = (store.client_trades || []).filter(
              (t) => Number(t.user_id) === Number(targetUser.id) && t.status === 'OPEN'
            ).length;
            const bal = Number(targetUser.wallet_balance || 0);
            if (openCount > 0 || bal > 0) {
              return apiError(
                res,
                `Cannot approve closure: client has ${openCount} open position(s) and ₹${bal.toLocaleString('en-IN')} wallet balance.`,
                422
              );
            }
            targetUser.status = 'INACTIVE';
            targetUser.demat_status = 'Account Closed';
          }
        }
      }

      row.status = cleanStatus;
      row.updated_at = new Date().toISOString();
      await logOpsAction(req.user.id, 'OPS_STATUS_UPDATE', id, `Updated ${row.section} #${id} -> ${cleanStatus}`, req.ip);
      return apiSuccess(res, `Status updated to ${cleanStatus}`, { item: formatOpsRow(row) });
    }
  } catch (err) {
    next(err);
  }
};

/**
 * DELETE /api/admin/operations/:id
 */
const deleteOperationsItem = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (db.isMySQLConnected()) {
      await ensureOperationsTable();
      const existing = await db.query('SELECT * FROM admin_operations_items WHERE id = ?', [id]);
      if (existing.length === 0) return apiError(res, 'Record not found', 404);
      await db.query('DELETE FROM admin_operations_items WHERE id = ?', [id]);
      await logOpsAction(req.user.id, 'OPS_DELETE', id, `Deleted ${existing[0].section} #${id}`, req.ip);
    } else {
      const list = getFallbackOpsStore();
      const idx = list.findIndex((r) => r.id === Number(id));
      if (idx === -1) return apiError(res, 'Record not found', 404);
      const removed = list.splice(idx, 1)[0];
      await logOpsAction(req.user.id, 'OPS_DELETE', id, `Deleted ${removed.section} #${id}`, req.ip);
    }
    return apiSuccess(res, 'Record deleted');
  } catch (err) {
    next(err);
  }
};

async function getAllOperationsRaw() {
  if (db.isMySQLConnected()) {
    await ensureOperationsTable();
    const rows = await db.query('SELECT * FROM admin_operations_items ORDER BY created_at DESC, id DESC');
    return rows.map(formatOpsRow);
  }
  return [...getFallbackOpsStore()].sort((a, b) => b.id - a.id).map(formatOpsRow);
}

async function getActiveTaxSlabs() {
  const all = await getAllOperationsRaw();
  return all.filter((i) => i.section === 'tax' && i.status === 'ACTIVE');
}

/**
 * GET /api/user/portal-feed
 * Returns active notifications, promotions, market insights, and tax slabs for the client portal.
 */
const getClientPortalFeed = async (req, res, next) => {
  try {
    const all = await getAllOperationsRaw();
    const notifications = all.filter((i) => i.section === 'notifications' && i.status === 'DELIVERED').slice(0, 10);
    const promotions = all.filter((i) => i.section === 'promotions' && i.status === 'ACTIVE').slice(0, 5);
    const insights = all.filter((i) => i.section === 'insights' && i.status === 'PUBLISHED').slice(0, 6);
    const taxPlans = all.filter((i) => i.section === 'tax' && i.status === 'ACTIVE');

    return apiSuccess(res, 'Client portal feed retrieved', {
      notifications,
      promotions,
      insights,
      taxPlans
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getOperationsItems,
  createOperationsItem,
  updateOperationsItemStatus,
  deleteOperationsItem,
  getClientPortalFeed,
  getActiveTaxSlabs
};
