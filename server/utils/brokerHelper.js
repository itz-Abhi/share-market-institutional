const bcrypt = require('bcryptjs');
const db = require('../config/db');

const DEFAULT_BROKERS = [
  {
    broker_code: 'BRK-101',
    broker_name: 'Primary Execution Desk',
    mobile_number: '9876543210',
    email: 'broker@growsmart.demo',
    user_id: 3,
    is_active: true,
  },
];

let schemaInitialized = false;

async function hasColumn(tableName, columnName) {
  const rows = await db.query(
    'SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ? LIMIT 1',
    [tableName, columnName]
  );
  return Array.isArray(rows) && rows.length > 0;
}

async function ensureBrokerSchema() {
  if (!db.isMySQLConnected()) {
    const store = db.getFallbackStore();
    if (!Array.isArray(store.broker_references)) {
      store.broker_references = DEFAULT_BROKERS.map((b, idx) => ({
        id: idx + 1,
        ...b,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      }));
    }
    return;
  }

  if (schemaInitialized) return;

  await db.query(`
    CREATE TABLE IF NOT EXISTS broker_references (
      id INT AUTO_INCREMENT PRIMARY KEY,
      broker_code VARCHAR(40) NOT NULL UNIQUE,
      broker_name VARCHAR(100) NOT NULL DEFAULT '',
      mobile_number VARCHAR(20) NOT NULL,
      email VARCHAR(191) NULL,
      user_id INT NULL,
      is_active BOOLEAN NOT NULL DEFAULT TRUE,
      created_by INT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      INDEX idx_broker_active (is_active),
      INDEX idx_broker_user (user_id)
    ) ENGINE=InnoDB
  `);

  if (!(await hasColumn('broker_references', 'email'))) {
    await db.query('ALTER TABLE broker_references ADD COLUMN email VARCHAR(191) NULL AFTER mobile_number');
  }
  if (!(await hasColumn('broker_references', 'user_id'))) {
    await db.query('ALTER TABLE broker_references ADD COLUMN user_id INT NULL AFTER email');
  }
  if (!(await hasColumn('users', 'broker_id'))) {
    await db.query('ALTER TABLE users ADD COLUMN broker_id INT NULL AFTER client_code');
  }
  if (!(await hasColumn('users', 'avatar_url'))) {
    await db.query('ALTER TABLE users ADD COLUMN avatar_url VARCHAR(500) NULL AFTER email');
  }
  if (!(await hasColumn('users', 'token_version'))) {
    await db.query('ALTER TABLE users ADD COLUMN token_version INT NOT NULL DEFAULT 1 AFTER must_change_password');
  }

  await db.query(
    `INSERT IGNORE INTO roles (name, description) VALUES ('BROKER', 'Partner Broker with scoped access to assigned clients')`
  );

  const countRows = await db.query('SELECT COUNT(*) as total FROM broker_references');
  if (Number(countRows[0]?.total || 0) === 0) {
    for (const b of DEFAULT_BROKERS) {
      await db.query(
        'INSERT INTO broker_references (broker_code, broker_name, mobile_number, email, user_id, is_active) VALUES (?, ?, ?, ?, ?, ?)',
        [b.broker_code, b.broker_name, b.mobile_number, b.email, null, b.is_active]
      );
    }
  }

  // Ensure default demo broker BRK-101 has a working BROKER login account in MySQL
  const brk101Rows = await db.query("SELECT id, user_id FROM broker_references WHERE broker_code = 'BRK-101' LIMIT 1");
  if (brk101Rows.length > 0 && !brk101Rows[0].user_id) {
    const existingBrokerUsers = await db.query("SELECT id FROM users WHERE email = 'broker@growsmart.demo' LIMIT 1");
    let demoBrokerUserId = existingBrokerUsers[0]?.id || null;
    if (!demoBrokerUserId) {
      const password_hash = await bcrypt.hash(process.env.ADMIN_DEFAULT_PASSWORD || 'GrowSmart@2026!', 10);
      const security_pin_hash = await bcrypt.hash('202600', 10);
      const ins = await db.query(
        `INSERT INTO users (client_code, full_name, email, email_verified, mobile_number, password_hash, security_pin_hash, status, must_change_password)
         VALUES ('BRK-101', 'Primary Execution Desk (Broker)', 'broker@growsmart.demo', TRUE, '9876543210', ?, ?, 'ACTIVE', FALSE)`,
        [password_hash, security_pin_hash]
      );
      demoBrokerUserId = ins.insertId;
    }
    const brokerRoleRows = await db.query("SELECT id FROM roles WHERE name = 'BROKER' LIMIT 1");
    if (brokerRoleRows.length > 0) {
      await db.query('INSERT IGNORE INTO user_roles (user_id, role_id) VALUES (?, ?)', [demoBrokerUserId, brokerRoleRows[0].id]);
    }
    await db.query(
      "UPDATE broker_references SET user_id = ?, email = 'broker@growsmart.demo' WHERE id = ?",
      [demoBrokerUserId, brk101Rows[0].id]
    );
  }

  schemaInitialized = true;
}

function getFallbackBrokers() {
  const store = db.getFallbackStore();
  if (!Array.isArray(store.broker_references)) {
    store.broker_references = DEFAULT_BROKERS.map((b, idx) => ({
      id: idx + 1,
      ...b,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }));
  }
  return store.broker_references;
}

async function listActiveBrokers() {
  await ensureBrokerSchema();
  if (db.isMySQLConnected()) {
    return db.query(
      'SELECT id, broker_code, broker_name, mobile_number, is_active FROM broker_references WHERE is_active = TRUE ORDER BY id ASC'
    );
  }
  return getFallbackBrokers().filter((b) => Boolean(b.is_active));
}

async function resolveActiveBrokerByCode(brokerCode) {
  const clean = String(brokerCode || '').trim().toUpperCase();
  if (!clean) return null;
  await ensureBrokerSchema();
  if (db.isMySQLConnected()) {
    const rows = await db.query(
      'SELECT id, broker_code, broker_name, mobile_number, is_active FROM broker_references WHERE UPPER(broker_code) = ? AND is_active = TRUE LIMIT 1',
      [clean]
    );
    return rows[0] || null;
  }
  return getFallbackBrokers().find(
    (b) => String(b.broker_code || '').toUpperCase() === clean && Boolean(b.is_active)
  ) || null;
}

async function resolveBrokerById(brokerId) {
  const id = Number(brokerId);
  if (!Number.isFinite(id) || id <= 0) return null;
  await ensureBrokerSchema();
  if (db.isMySQLConnected()) {
    const rows = await db.query(
      'SELECT id, broker_code, broker_name, mobile_number, email, user_id, is_active FROM broker_references WHERE id = ? LIMIT 1',
      [id]
    );
    return rows[0] || null;
  }
  return getFallbackBrokers().find((b) => b.id === id) || null;
}

async function getBrokerRoleId() {
  await ensureBrokerSchema();
  const rows = await db.query("SELECT id FROM roles WHERE name = 'BROKER' LIMIT 1");
  if (rows.length > 0) return rows[0].id;
  const res = await db.query(
    "INSERT INTO roles (name, description) VALUES ('BROKER', 'Partner Broker with scoped access to assigned clients')"
  );
  return res.insertId;
}

function isSuperAdmin(user) {
  return Array.isArray(user?.roles) && user.roles.includes('ADMIN');
}

function isBrokerUser(user) {
  return Array.isArray(user?.roles) && user.roles.includes('BROKER') && !user.roles.includes('ADMIN');
}

function isPanelUser(user) {
  return isSuperAdmin(user) || isBrokerUser(user);
}

/**
 * Returns the broker_references.id that a BROKER user is scoped to,
 * or null if the user is a Super ADMIN (unrestricted).
 * Returns -1 if a BROKER user has no linked broker_references record (sees 0 clients).
 */
function getScopedBrokerId(user) {
  if (!isBrokerUser(user)) return null;
  return user.managed_broker_id ? Number(user.managed_broker_id) : -1;
}

/**
 * Checks whether a panel user (ADMIN or BROKER) is allowed to access/manage a target client user.
 */
function canAccessClient(panelUser, targetUser) {
  if (isSuperAdmin(panelUser)) return true;
  if (!isBrokerUser(panelUser)) return false;
  const scopedId = getScopedBrokerId(panelUser);
  if (scopedId <= 0) return false;
  const targetRoles = Array.isArray(targetUser?.roles)
    ? targetUser.roles
    : String(targetUser?.roles || '').split(',').filter(Boolean);
  if (targetRoles.includes('ADMIN') || targetRoles.includes('BROKER')) return false;
  return Number(targetUser?.broker_id || 0) === scopedId;
}

module.exports = {
  DEFAULT_BROKERS,
  ensureBrokerSchema,
  getFallbackBrokers,
  listActiveBrokers,
  resolveActiveBrokerByCode,
  resolveBrokerById,
  getBrokerRoleId,
  isSuperAdmin,
  isBrokerUser,
  isPanelUser,
  getScopedBrokerId,
  canAccessClient,
};
