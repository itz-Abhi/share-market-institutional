const jwt = require('jsonwebtoken');
const db = require('../config/db');
const { sanitizeUser } = require('../utils/helpers');
const { ensureBrokerSchema } = require('../utils/brokerHelper');

/**
 * Load sanitized user record by ID (shared by requireAuth & optionalAuth)
 */
async function loadUserById(userId) {
  await ensureBrokerSchema();
  if (db.isMySQLConnected()) {
    const rows = await db.query(
      `SELECT u.id, u.client_code, u.broker_id, u.full_name, u.email, u.avatar_url, u.mobile_number,
              u.address, u.city, u.state, u.pincode, u.gender, u.date_of_birth,
              u.pan_number, u.aadhaar_number, u.income_range, u.source_of_income,
              u.trading_experience, u.occupation, u.email_verified, u.kyc_documents, u.nominees,
              u.demat_account_no, u.bo_id, u.dp_id, u.dp_name, u.depository, u.demat_status,
              u.total_deposit, u.total_withdrawn, u.net_profit,
              u.bank_name, u.bank_account_number, u.bank_ifsc, u.bank_branch,
              u.status, u.must_change_password, COALESCE(u.token_version, 1) AS token_version,
              MAX(br.broker_code) AS broker_code, MAX(br.broker_name) AS broker_name,
              MAX(mbr.id) AS managed_broker_id, MAX(mbr.broker_code) AS managed_broker_code, MAX(mbr.broker_name) AS managed_broker_name,
              GROUP_CONCAT(r.name) as roles
       FROM users u
       LEFT JOIN user_roles ur ON u.id = ur.user_id
       LEFT JOIN roles r ON ur.role_id = r.id
       LEFT JOIN broker_references br ON u.broker_id = br.id
       LEFT JOIN broker_references mbr ON mbr.user_id = u.id
       WHERE u.id = ?
       GROUP BY u.id`,
      [userId]
    );
    if (!rows || rows.length === 0) return null;
    const sanitized = sanitizeUser(rows[0]);
    Object.defineProperty(sanitized, '_tokenVersion', {
      value: Number(rows[0].token_version || 1),
      enumerable: false
    });
    return sanitized;
  }

  const store = db.getFallbackStore();
  const found = store.users.find(u => u.id === userId);
  if (!found) return null;
  const brokers = Array.isArray(store.broker_references) ? store.broker_references : [];
  const assignedBroker = found.broker_id ? brokers.find(b => b.id === Number(found.broker_id)) : null;
  const managedBroker = brokers.find(b => Number(b.user_id) === Number(found.id)) || null;
  const sanitized = sanitizeUser({
    ...found,
    broker_code: assignedBroker?.broker_code || null,
    broker_name: assignedBroker?.broker_name || null,
    managed_broker_id: managedBroker?.id || null,
    managed_broker_code: managedBroker?.broker_code || null,
    managed_broker_name: managedBroker?.broker_name || null,
  });
  Object.defineProperty(sanitized, '_tokenVersion', {
    value: Number(found.token_version || 1),
    enumerable: false
  });
  return sanitized;
}

/**
 * Authentication Middleware:
 * Inspects HttpOnly Cookie or Bearer Authorization token header
 */
const requireAuth = async (req, res, next) => {
  try {
    let token = null;

    if (req.cookies && req.cookies.finvexa_token) {
      token = req.cookies.finvexa_token;
    } else if (req.headers.authorization && req.headers.authorization.startsWith('Bearer ')) {
      token = req.headers.authorization.split(' ')[1];
    }

    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required. Please log in to continue.'
      });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'finvexa_dev_secret_2026');
    const user = await loadUserById(decoded.id);

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Account not found or has been deactivated.'
      });
    }

    const tokenVersion = Number(decoded.token_version || 1);
    const currentVersion = Number(user._tokenVersion || 1);
    if (tokenVersion !== currentVersion) {
      return res.status(401).json({
        success: false,
        message: 'Your session has expired because your password was changed. Please log in again.'
      });
    }

    if (user.status !== 'ACTIVE') {
      return res.status(403).json({
        success: false,
        message: 'Your account has been blocked by the administrator. Please contact Admin.',
        data: {
          account_blocked: true,
          status: user.status,
          full_name: user.full_name,
          email: user.email,
          client_code: user.client_code
        }
      });
    }

    req.user = user;
    req.impersonatedBy = decoded.impersonatedBy || null;
    next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        message: 'Your session has expired. Please log in again.'
      });
    }
    return res.status(401).json({
      success: false,
      message: 'Invalid session token. Please re-authenticate.'
    });
  }
};

/**
 * Optional Authentication: Attaches req.user if authenticated, but doesn't block guests
 */
const optionalAuth = async (req, res, next) => {
  try {
    let token = null;
    if (req.cookies && req.cookies.finvexa_token) {
      token = req.cookies.finvexa_token;
    } else if (req.headers.authorization && req.headers.authorization.startsWith('Bearer ')) {
      token = req.headers.authorization.split(' ')[1];
    }

    if (token) {
      const decoded = jwt.verify(token, process.env.JWT_SECRET || 'finvexa_dev_secret_2026');
      const user = await loadUserById(decoded.id);
      const tokenVersion = Number(decoded.token_version || 1);
      const currentVersion = Number(user?._tokenVersion || 1);
      if (user && tokenVersion === currentVersion && user.status === 'ACTIVE') {
        req.user = user;
        req.impersonatedBy = decoded.impersonatedBy || null;
      } else if (user && tokenVersion === currentVersion && user.status !== 'ACTIVE') {
        req.blockedUser = {
          id: user.id,
          full_name: user.full_name,
          email: user.email,
          client_code: user.client_code,
          status: user.status
        };
      }
    }
  } catch (e) {
    // silently continue as guest
  }
  next();
};

module.exports = {
  requireAuth,
  optionalAuth,
  loadUserById
};
