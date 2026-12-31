const bcrypt = require('bcryptjs');
const db = require('../config/db');
const { generateToken, buildCookieOptions, generateClientCode, sanitizeUser, apiSuccess, apiError } = require('../utils/helpers');
const { loadUserById } = require('../middleware/auth');
const { ensureBrokerSchema, resolveActiveBrokerByCode } = require('../utils/brokerHelper');
const {
  issueEmailOtp,
  verifyEmailOtp: verifyEmailOtpCode,
  issuePasswordResetOtp,
  verifyPasswordResetOtp,
  assertEmailVerificationToken,
  checkLoginLock,
  recordFailedLogin,
  clearLoginAttempts,
  processAndSaveKycDocuments,
  cleanupKycDocuments
} = require('../services/kycOnboardingService');
const {
  lookupLocation,
  lookupIfsc,
  suggestIfscFromAccount
} = require('../services/indiaLookupService');

/**
 * Send Email OTP for Step 1 Open Demat KYC verification
 * POST /api/auth/send-email-otp
 */
const sendEmailOtp = async (req, res, next) => {
  try {
    const { email } = req.body;

    if (db.isMySQLConnected()) {
      const existing = await db.query('SELECT id FROM users WHERE email = ?', [email]);
      if (existing.length > 0) {
        return apiError(res, 'An account with this email address already exists. Please sign in instead.', 409);
      }
    } else {
      const store = db.getFallbackStore();
      if (store.users.some(u => u.email.toLowerCase() === email.toLowerCase())) {
        return apiError(res, 'An account with this email address already exists. Please sign in instead.', 409);
      }
    }

    const result = await issueEmailOtp(email);
    return apiSuccess(res, '6-digit verification OTP sent to your email address.', result);
  } catch (err) {
    if (err.statusCode) {
      return apiError(res, err.message, err.statusCode);
    }
    next(err);
  }
};

/**
 * Verify 6-digit Email OTP
 * POST /api/auth/verify-email-otp
 */
const verifyEmailOtp = async (req, res, next) => {
  try {
    const { email, otp } = req.body;
    const result = verifyEmailOtpCode(email, otp);
    return apiSuccess(res, 'Email address verified successfully.', result);
  } catch (err) {
    if (err.statusCode) {
      return apiError(res, err.message, err.statusCode);
    }
    next(err);
  }
};

/**
 * Verify Aadhaar & PAN credentials before allowing Step 3 document upload
 * POST /api/auth/verify-kyc-credentials
 */
const verifyKycCredentials = async (req, res, next) => {
  try {
    const cleanAadhaar = String(req.body.aadhaar_number || '').replace(/\D/g, '');
    const cleanPan = String(req.body.pan_number || '').trim().toUpperCase();

    if (db.isMySQLConnected()) {
      const existingAadhaar = await db.query(
        'SELECT id FROM users WHERE aadhaar_number = ? LIMIT 1',
        [cleanAadhaar]
      );
      if (existingAadhaar.length > 0) {
        return apiError(res, 'An account with this Aadhaar number already exists.', 409);
      }

      const existingPan = await db.query(
        'SELECT id FROM users WHERE pan_number = ? LIMIT 1',
        [cleanPan]
      );
      if (existingPan.length > 0) {
        return apiError(res, 'An account with this PAN number already exists.', 409);
      }
    } else {
      const store = db.getFallbackStore();
      if (store.users.some(u => String(u.aadhaar_number || '').replace(/\D/g, '') === cleanAadhaar)) {
        return apiError(res, 'An account with this Aadhaar number already exists.', 409);
      }
      if (store.users.some(u => String(u.pan_number || '').trim().toUpperCase() === cleanPan)) {
        return apiError(res, 'An account with this PAN number already exists.', 409);
      }
    }

    return apiSuccess(res, 'Aadhaar and PAN credentials verified.', {
      aadhaar_verified: true,
      pan_verified: true
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Register a new user (5-Step Open Demat KYC Onboarding)
 * POST /api/auth/register
 */
const register = async (req, res, next) => {
  try {
    const {
      full_name,
      email,
      mobile_number,
      password,
      security_pin,
      email_verification_token,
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
      broker_code = ''
    } = req.body;

    assertEmailVerificationToken(email_verification_token, email);

    await ensureBrokerSchema();
    const cleanBrokerCode = String(broker_code || '').trim().toUpperCase();
    let assignedBroker = null;
    if (cleanBrokerCode) {
      assignedBroker = await resolveActiveBrokerByCode(cleanBrokerCode);
      if (!assignedBroker) {
        return apiError(res, `Invalid or inactive Broker Reference ID "${cleanBrokerCode}".`, 422);
      }
    }

    const saltRounds = 10;
    const password_hash = await bcrypt.hash(password, saltRounds);
    const security_pin_hash = await bcrypt.hash(String(security_pin), saltRounds);
    const cleanAadhaar = String(aadhaar_number || '').replace(/\D/g, '');
    const cleanPan = String(pan_number || '').trim().toUpperCase();
    const cleanIfsc = String(bank_ifsc || '').trim().toUpperCase();
    const combinedAddress = `${String(address || '').trim()}, ${String(city || '').trim()}, ${String(state || '').trim()} - ${String(pincode || '').trim()}`;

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
      if (Array.isArray(segments) && segments.length > 0) {
        kycDocsMeta._segments = segments;
        if (segments.includes('future_options') && fno_proof_type) {
          kycDocsMeta._fno_proof_type = fno_proof_type;
        }
      }

      let newUserId;
      let client_code;
      try {
        const result = await db.query(
          `INSERT INTO users (
            broker_id, full_name, email, email_verified, mobile_number, password_hash, security_pin_hash,
            aadhaar_number, pan_number, date_of_birth, gender, address, city, state, pincode,
            occupation, income_range, source_of_income, trading_experience,
            bank_name, bank_account_number, bank_ifsc, kyc_documents, demat_status, status
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            assignedBroker ? assignedBroker.id : null,
            full_name, email, true, mobile_number, password_hash, security_pin_hash,
            cleanAadhaar, cleanPan, date_of_birth, gender, combinedAddress, city, state, pincode,
            occupation, income_range, source_of_income, trading_experience,
            bank_name, bank_account_number, cleanIfsc, JSON.stringify(kycDocsMeta), 'KYC Submitted (Pending Verification)', 'ACTIVE'
          ]
        );
        newUserId = result.insertId;
        client_code = generateClientCode(newUserId);
        await db.query('UPDATE users SET client_code = ? WHERE id = ?', [client_code, newUserId]);

        await db.query('INSERT INTO user_roles (user_id, role_id) VALUES (?, 2)', [newUserId]);
        await db.query('INSERT INTO watchlists (user_id, name) VALUES (?, ?)', [newUserId, 'My Watchlist']);
      } catch (dbErr) {
        cleanupKycDocuments(prelimCode);
        throw dbErr;
      }

      return apiSuccess(res, 'Open Demat KYC submitted! Your application is pending Admin verification.', {
        pending_approval: true,
        user: sanitizeUser({
          id: newUserId,
          client_code,
          broker_id: assignedBroker ? assignedBroker.id : null,
          broker_code: assignedBroker ? assignedBroker.broker_code : null,
          broker_name: assignedBroker ? assignedBroker.broker_name : null,
          full_name,
          email,
          email_verified: true,
          mobile_number,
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
          bank_name,
          bank_account_number,
          bank_ifsc: cleanIfsc,
          kyc_documents: kycDocsMeta,
          demat_status: 'KYC Submitted (Pending Verification)',
          total_deposit: 0,
          total_withdrawn: 0,
          net_profit: 0,
          roles: ['USER'],
          must_change_password: false
        })
      }, 201);
    } else {
      const store = db.getFallbackStore();
      const existing = store.users.find(u => u.email.toLowerCase() === email.toLowerCase());
      if (existing) {
        return apiError(res, 'An account with this email address already exists.', 409);
      }

      const newUserId = store.users.length + 1;
      const client_code = generateClientCode(newUserId);
      const kycDocsMeta = processAndSaveKycDocuments(client_code, documents);

      const newUser = {
        id: newUserId,
        client_code,
        broker_id: assignedBroker ? assignedBroker.id : null,
        broker_code: assignedBroker ? assignedBroker.broker_code : null,
        broker_name: assignedBroker ? assignedBroker.broker_name : null,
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
        demat_status: 'KYC Submitted (Pending Verification)',
        total_deposit: 0,
        total_withdrawn: 0,
        net_profit: 0,
        bank_name,
        bank_account_number,
        bank_ifsc: cleanIfsc,
        bank_branch: '',
        status: 'ACTIVE',
        must_change_password: 0,
        roles: ['USER'],
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      };
      store.users.push(newUser);
      store.watchlists.push({ id: store.watchlists.length + 1, user_id: newUserId, stock_ids: [] });

      return apiSuccess(res, 'Open Demat KYC submitted! Your application is pending Admin verification.', {
        pending_approval: true,
        user: sanitizeUser(newUser)
      }, 201);
    }
  } catch (err) {
    if (err.statusCode) {
      return apiError(res, err.message, err.statusCode);
    }
    next(err);
  }
};

/**
 * Internal helper to write Admin Portal authentication audit logs cleanly
 */
function getClientIp(req) {
  const xff = req.headers['x-forwarded-for'];
  let raw =
    (typeof xff === 'string' && xff.split(',')[0].trim()) ||
    req.headers['x-real-ip'] ||
    req.ip ||
    req.socket?.remoteAddress ||
    '127.0.0.1';
  if (raw.startsWith('::ffff:')) raw = raw.slice(7);
  if (raw === '::1') raw = '127.0.0.1';
  return raw;
}

function parseDeviceInfo(userAgent = '') {
  const ua = String(userAgent || '');
  if (!ua) return 'Unknown Device';

  const isTablet = /ipad|tablet|playbook|silk|(android(?!.*mobi))/i.test(ua);
  const isMobile = !isTablet && /iphone|ipod|android.*mobile|blackberry|iemobile|opera mini|mobile/i.test(ua);
  const deviceType = isMobile ? 'Mobile Phone' : isTablet ? 'Tablet' : 'Laptop / Desktop';

  let os = 'Unknown OS';
  if (/windows nt/i.test(ua)) os = 'Windows';
  else if (/android/i.test(ua)) os = 'Android';
  else if (/iphone|ipad|ipod/i.test(ua)) os = 'iOS';
  else if (/mac os x|macintosh/i.test(ua)) os = 'macOS';
  else if (/linux/i.test(ua)) os = 'Linux';

  let browser = 'Browser';
  if (/edg\//i.test(ua)) browser = 'Edge';
  else if (/opr\//i.test(ua) || /opera/i.test(ua)) browser = 'Opera';
  else if (/chrome|crios/i.test(ua)) browser = 'Chrome';
  else if (/firefox|fxios/i.test(ua)) browser = 'Firefox';
  else if (/safari/i.test(ua)) browser = 'Safari';

  return `${deviceType} (${os} · ${browser})`;
}

async function recordAdminAuthAudit(userId, action, details, ip = '127.0.0.1') {
  try {
    if (db.isMySQLConnected()) {
      await db.query(
        'INSERT INTO admin_activity_logs (admin_id, action, entity_type, entity_id, details, ip_address) VALUES (?, ?, ?, ?, ?, ?)',
        [userId, action, 'ADMIN_AUTH', String(userId || 0), details, ip]
      );
    } else {
      const store = db.getFallbackStore();
      store.admin_activity_logs.unshift({
        id: store.admin_activity_logs.length + 1,
        admin_id: userId,
        action,
        entity_type: 'ADMIN_AUTH',
        entity_id: String(userId || 0),
        details,
        ip_address: ip,
        created_at: new Date().toISOString()
      });
    }
  } catch (e) {
    console.error('Admin auth audit error:', e.message);
  }
}

/**
 * Shared credential + PIN + 3-attempt lockout authenticator for Investor & Admin portals
 */
async function executePortalLogin(req, res, next, { requireAdminRole = false }) {
  try {
    const { email, identifier, password, security_pin } = req.body;
    const loginIdentifier = String(identifier || email || '').trim();

    const activeLock = checkLoginLock(loginIdentifier);
    if (activeLock) {
      return res.status(429).json({
        success: false,
        message: activeLock.message,
        data: activeLock,
        timestamp: new Date().toISOString()
      });
    }

    await ensureBrokerSchema();
    let user = null;

    if (db.isMySQLConnected()) {
      const rows = await db.query(
        `SELECT u.id, u.client_code, u.broker_id, u.full_name, u.email, u.avatar_url, u.email_verified, u.mobile_number, u.password_hash, u.security_pin_hash,
                u.address, u.city, u.state, u.pincode, u.gender, u.date_of_birth,
                u.pan_number, u.aadhaar_number, u.income_range, u.source_of_income, u.trading_experience, u.occupation,
                u.kyc_documents, u.nominees,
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
         WHERE LOWER(u.email) = LOWER(?) OR UPPER(u.client_code) = UPPER(?)
         GROUP BY u.id`,
        [loginIdentifier, loginIdentifier]
      );
      if (rows.length > 0) {
        user = {
          ...rows[0],
          roles: rows[0].roles ? rows[0].roles.split(',') : ['USER']
        };
      }
    } else {
      const store = db.getFallbackStore();
      const found = store.users.find(
        (u) =>
          String(u.email || '').toLowerCase() === loginIdentifier.toLowerCase() ||
          String(u.client_code || '').toUpperCase() === loginIdentifier.toUpperCase()
      );
      if (found) {
        const brokers = Array.isArray(store.broker_references) ? store.broker_references : [];
        const assignedBr = found.broker_id ? brokers.find(b => b.id === Number(found.broker_id)) : null;
        const managedBr = brokers.find(b => Number(b.user_id) === Number(found.id)) || null;
        user = {
          ...found,
          broker_code: assignedBr?.broker_code || null,
          broker_name: assignedBr?.broker_name || null,
          managed_broker_id: managedBr?.id || null,
          managed_broker_code: managedBr?.broker_code || null,
          managed_broker_name: managedBr?.broker_name || null,
        };
      }
    }

    if (!user) {
      const failState = recordFailedLogin(loginIdentifier);
      return res.status(failState.locked ? 429 : 401).json({
        success: false,
        message: failState.message,
        data: failState,
        timestamp: new Date().toISOString()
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
        },
        timestamp: new Date().toISOString()
      });
    }

    const hasPassword = Boolean(String(password || '').trim());
    const hasPin = Boolean(String(security_pin || '').trim());

    if (!hasPassword && !hasPin) {
      return apiError(res, 'Please provide either your Password or Security PIN.', 422);
    }

    const isPasswordMatch = hasPassword
      ? await bcrypt.compare(String(password), user.password_hash)
      : true;
    const isPinMatch = hasPin
      ? (user.security_pin_hash ? await bcrypt.compare(String(security_pin), user.security_pin_hash) : false)
      : true;

    if (!isPasswordMatch || !isPinMatch) {
      const failState = recordFailedLogin(loginIdentifier);
      return res.status(failState.locked ? 429 : 401).json({
        success: false,
        message: failState.message,
        data: failState,
        timestamp: new Date().toISOString()
      });
    }

    const hasPanelRole = Array.isArray(user.roles) && (user.roles.includes('ADMIN') || user.roles.includes('BROKER'));
    const isBrokerOnly = Array.isArray(user.roles) && user.roles.includes('BROKER') && !user.roles.includes('ADMIN');

    if (requireAdminRole && !hasPanelRole) {
      await recordAdminAuthAudit(
        user.id,
        'ADMIN_LOGIN_DENIED',
        `Non-admin/broker login blocked for ${loginIdentifier} [Device: ${parseDeviceInfo(req.headers['user-agent'])}]`,
        getClientIp(req)
      );
      return apiError(res, 'Access Denied: Administrative or Broker privileges are required for the Admin Portal.', 403);
    }

    if (!requireAdminRole && hasPanelRole) {
      return apiError(res, 'Administrator and Broker accounts must sign in through the dedicated Admin Portal (/admin/login).', 403);
    }

    if (!requireAdminRole) {
      const dematState = String(user.demat_status || '');
      if (dematState.startsWith('KYC Submitted') || dematState === 'Pending Verification') {
        return res.status(403).json({
          success: false,
          message: 'Your Demat KYC application is currently under Admin verification. You can log in once approved.',
          data: { pending_approval: true, demat_status: dematState },
          timestamp: new Date().toISOString()
        });
      }
      if (dematState.startsWith('KYC Rejected')) {
        return res.status(403).json({
          success: false,
          message: 'Your Demat KYC application was rejected. Please contact support for assistance.',
          data: { kyc_rejected: true, demat_status: dematState },
          timestamp: new Date().toISOString()
        });
      }
    }

    clearLoginAttempts(loginIdentifier);

    const token = generateToken(
      {
        id: user.id,
        email: user.email,
        roles: user.roles,
        token_version: Number(user.token_version || 1)
      },
      requireAdminRole ? '12h' : undefined
    );
    const sessionAgeMs = requireAdminRole ? 12 * 60 * 60 * 1000 : 7 * 24 * 60 * 60 * 1000;

    res.cookie('finvexa_token', token, buildCookieOptions(sessionAgeMs));

    const clientIp = getClientIp(req);
    const deviceLabel = parseDeviceInfo(req.headers['user-agent']);

    if (requireAdminRole) {
      const roleLabel = isBrokerOnly ? `Broker ${email} (${user.managed_broker_code || 'UNLINKED'})` : `Admin ${email}`;
      await recordAdminAuthAudit(
        user.id,
        isBrokerOnly ? 'BROKER_LOGIN_SUCCESS' : 'ADMIN_LOGIN_SUCCESS',
        `${roleLabel} authenticated via /admin/login [Device: ${deviceLabel}]`,
        clientIp
      );
    } else {
      const clientLabel = user.client_code ? `${user.full_name || email} (${user.client_code})` : (user.full_name || email);
      await recordAdminAuthAudit(
        user.id,
        'INVESTOR_LOGIN_SUCCESS',
        `Investor ${clientLabel} signed in [Device: ${deviceLabel}]`,
        clientIp
      );
    }

    return apiSuccess(res, requireAdminRole ? (isBrokerOnly ? 'Broker console session established.' : 'Admin console session established.') : 'Login successful.', {
      token,
      user: sanitizeUser(user)
    });
  } catch (err) {
    next(err);
  }
}

/**
 * Login Investor user (Public Portal)
 * POST /api/auth/login
 */
const login = (req, res, next) => executePortalLogin(req, res, next, { requireAdminRole: false });

/**
 * Login Administrator (Isolated Admin Portal)
 * POST /api/auth/admin-login
 */
const adminLogin = (req, res, next) => executePortalLogin(req, res, next, { requireAdminRole: true });

/**
 * Logout user
 * POST /api/auth/logout
 */
const logout = (req, res) => {
  res.clearCookie('finvexa_token', buildCookieOptions());
  return apiSuccess(res, 'Logged out successfully.');
};

/**
 * Non-throwing session bootstrap (returns 200 for guests so browser console stays clean)
 * GET /api/auth/session
 */
const getSession = (req, res) => {
  if (req.blockedUser) {
    return apiSuccess(res, 'Account is currently blocked. Please contact Admin.', {
      authenticated: false,
      blocked: true,
      blockedUser: req.blockedUser,
      user: null,
      impersonatedBy: null
    });
  }
  return apiSuccess(res, req.user ? 'Active session verified' : 'Guest session', {
    authenticated: Boolean(req.user),
    blocked: false,
    user: req.user || null,
    impersonatedBy: req.impersonatedBy || null
  });
};

/**
 * Get current authenticated user
 * GET /api/auth/me
 */
const getMe = (req, res) => {
  if (!req.user) {
    return apiError(res, 'Not authenticated', 401);
  }
  return apiSuccess(res, 'User session verified', {
    user: req.user,
    impersonatedBy: req.impersonatedBy || null
  });
};

/**
 * Forgot password (Safe response: Never exposes email existence)
 * POST /api/auth/forgot-password
 */
const forgotPassword = async (req, res, next) => {
  try {
    const cleanEmail = String(req.body?.email || '').trim().toLowerCase();
    if (!cleanEmail) {
      return apiError(res, 'Registered email address is required.', 422);
    }

    let userExists = false;
    if (db.isMySQLConnected()) {
      const rows = await db.query('SELECT id FROM users WHERE email = ? LIMIT 1', [cleanEmail]);
      userExists = rows.length > 0;
    } else {
      const store = db.getFallbackStore();
      userExists = store.users.some((u) => String(u.email || '').toLowerCase() === cleanEmail);
    }

    if (userExists) {
      await issuePasswordResetOtp(cleanEmail);
    }

    // Always return neutral security message
    return apiSuccess(res, 'If that email address exists in our system, a 6-digit reset OTP has been dispatched.');
  } catch (err) {
    if (err.statusCode) {
      return apiError(res, err.message, err.statusCode);
    }
    next(err);
  }
};

/**
 * Reset password using 6-digit Email OTP
 * POST /api/auth/reset-password
 */
const resetPassword = async (req, res, next) => {
  try {
    const cleanEmail = String(req.body?.email || '').trim().toLowerCase();
    const otp = String(req.body?.otp || '').trim();
    const newPassword = String(req.body?.new_password || '');

    if (!cleanEmail || !/^\d{6}$/.test(otp)) {
      return apiError(res, 'Valid email and 6-digit OTP are required.', 422);
    }

    if (
      newPassword.length < 8 ||
      !/[A-Z]/.test(newPassword) ||
      !/[a-z]/.test(newPassword) ||
      !/[0-9]/.test(newPassword) ||
      !/[^A-Za-z0-9]/.test(newPassword)
    ) {
      return apiError(
        res,
        'New password must be 8+ characters with uppercase, lowercase, number, and special character.',
        422
      );
    }

    verifyPasswordResetOtp(cleanEmail, otp);

    const passwordHash = await bcrypt.hash(newPassword, 10);

    if (db.isMySQLConnected()) {
      const rows = await db.query('SELECT id FROM users WHERE email = ? LIMIT 1', [cleanEmail]);
      if (rows.length === 0) {
        return apiError(res, 'Account not found.', 404);
      }
      await db.query(
        'UPDATE users SET password_hash = ?, must_change_password = 0, token_version = COALESCE(token_version, 1) + 1, updated_at = NOW() WHERE id = ?',
        [passwordHash, rows[0].id]
      );
    } else {
      const store = db.getFallbackStore();
      const user = store.users.find((u) => String(u.email || '').toLowerCase() === cleanEmail);
      if (!user) {
        return apiError(res, 'Account not found.', 404);
      }
      user.password_hash = passwordHash;
      user.must_change_password = 0;
      user.token_version = Number(user.token_version || 1) + 1;
      user.updated_at = new Date().toISOString();
    }

    clearLoginAttempts(cleanEmail);
    return apiSuccess(res, 'Password has been updated. You can now log in with your new credentials.');
  } catch (err) {
    if (err.statusCode) {
      return apiError(res, err.message, err.statusCode);
    }
    next(err);
  }
};

/**
 * Smart Lookup: Postal PIN / City / State from Address or PIN
 * GET /api/auth/lookup-pincode?q=...&pincode=...
 */
const lookupPincode = async (req, res, next) => {
  try {
    const { q = '', pincode = '', city = '' } = req.query;
    const result = await lookupLocation({ query: q, pincode, city });
    return apiSuccess(res, 'Location lookup completed', result);
  } catch (err) {
    next(err);
  }
};

/**
 * Smart Lookup: Bank Name & Branch from IFSC OR Suggest IFSC from Account No + Bank/City
 * GET /api/auth/lookup-bank?accountNumber=...&bankName=...&city=...&ifsc=...
 */
const lookupBank = async (req, res, next) => {
  try {
    const { accountNumber = '', bankName = '', city = '', ifsc = '' } = req.query;
    if (ifsc) {
      const ifscInfo = await lookupIfsc(ifsc);
      return apiSuccess(res, 'IFSC lookup completed', ifscInfo);
    }
    const suggestion = suggestIfscFromAccount({ accountNumber, bankName, city });
    return apiSuccess(res, 'Bank IFSC suggestion completed', suggestion);
  } catch (err) {
    next(err);
  }
};

const exitImpersonation = async (req, res, next) => {
  try {
    const impersonator = req.impersonatedBy;
    if (!impersonator || !impersonator.id) {
      return apiError(res, 'No active admin impersonation session found.', 400);
    }

    const adminUser = await loadUserById(impersonator.id);
    if (!adminUser || adminUser.status !== 'ACTIVE') {
      return apiError(res, 'Original admin/broker account is unavailable or inactive.', 403);
    }

    const roles = Array.isArray(adminUser.roles) ? adminUser.roles : [];
    if (!roles.includes('ADMIN') && !roles.includes('BROKER')) {
      return apiError(res, 'Original account no longer has Admin or Broker privileges.', 403);
    }

    const token = generateToken(
      {
        id: adminUser.id,
        email: adminUser.email,
        roles: adminUser.roles,
        token_version: Number(adminUser._tokenVersion || 1)
      },
      '12h'
    );
    res.cookie('finvexa_token', token, buildCookieOptions(12 * 60 * 60 * 1000));

    await recordAdminAuthAudit(
      adminUser.id,
      'EXIT_IMPERSONATION',
      `Returned to ${roles.includes('ADMIN') ? 'Admin' : 'Broker'} session from client ${req.user?.client_code || req.user?.email || req.user?.id}`,
      req.ip
    );

    return apiSuccess(res, 'Returned to Admin console session.', {
      token,
      user: adminUser,
      impersonatedBy: null
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  sendEmailOtp,
  verifyEmailOtp,
  verifyKycCredentials,
  lookupPincode,
  lookupBank,
  register,
  login,
  adminLogin,
  logout,
  getSession,
  getMe,
  exitImpersonation,
  forgotPassword,
  resetPassword
};
