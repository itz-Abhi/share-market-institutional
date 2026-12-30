const bcrypt = require('bcryptjs');
const fs = require('fs');
const path = require('path');
const db = require('../config/db');
const { generateToken, buildCookieOptions, sanitizeUser, apiSuccess, apiError, detectValidImageFormat } = require('../utils/helpers');
const { ensureBrokerSchema } = require('../utils/brokerHelper');

const AVATARS_DIR = path.join(__dirname, '..', 'uploads', 'avatars');
const MAX_AVATAR_BYTES = 3 * 1024 * 1024; // 3 MB

/**
 * Get User Profile
 * GET /api/users/profile
 */
const getProfile = async (req, res, next) => {
  try {
    return apiSuccess(res, 'Profile retrieved', { user: req.user });
  } catch (err) {
    next(err);
  }
};

/**
 * Update Profile
 * PUT /api/users/profile
 */
const updateProfile = async (req, res, next) => {
  try {
    const {
      full_name,
      mobile_number,
      address,
      date_of_birth,
      pan_number,
      banking_details,
      demat_details,
      income_details,
      nominees
    } = req.body;

    const isKycLocked = Boolean(
      req.user.kyc_documents?.pan_card ||
        /^(Active|Verified|Approved|KYC Submitted|Pending Verification)/i.test(String(req.user.demat_status || ''))
    );

    if (isKycLocked) {
      const reqMobileNorm = String(mobile_number || '').replace(/\D/g, '').slice(-10);
      const curMobileNorm = String(req.user.mobile_number || '').replace(/\D/g, '').slice(-10);
      const personalChanged =
        (full_name !== undefined && String(full_name).trim() !== String(req.user.full_name || '').trim()) ||
        (mobile_number !== undefined && reqMobileNorm !== curMobileNorm) ||
        (address !== undefined && String(address).trim() !== String(req.user.address || '').trim()) ||
        (date_of_birth !== undefined && String(date_of_birth).trim() !== String(req.user.date_of_birth || '').trim()) ||
        (pan_number !== undefined && String(pan_number).trim().toUpperCase() !== String(req.user.pan_number || '').trim().toUpperCase());

      if (personalChanged) {
        return apiError(res, 'Personal & KYC details are locked after KYC submission. Please contact Support to request changes.', 403);
      }
      if (banking_details !== undefined) {
        return apiError(res, 'Banking details are locked after KYC submission. Please contact Support to update bank records.', 403);
      }
      if (demat_details !== undefined) {
        return apiError(res, 'Demat account details are system-verified and cannot be edited directly.', 403);
      }
    }

    const nextName = full_name !== undefined ? String(full_name).trim() : req.user.full_name;
    const rawMobile = mobile_number !== undefined ? String(mobile_number) : req.user.mobile_number;
    const digitsOnly = String(rawMobile || '').replace(/\D/g, '');
    const nextMobile =
      digitsOnly.length === 12 && digitsOnly.startsWith('91')
        ? digitsOnly.slice(2, 12)
        : digitsOnly.length === 11 && digitsOnly.startsWith('0')
        ? digitsOnly.slice(1, 11)
        : digitsOnly;

    if (!nextName || !/^[A-Za-z][A-Za-z\s.'-]{1,99}$/.test(nextName)) {
      return apiError(res, 'Please enter a valid full name (letters only).', 422);
    }

    if (!/^[6-9]\d{9}$/.test(nextMobile)) {
      return apiError(res, 'Mobile number must be exactly 10 valid Indian digits (starting with 6-9).', 422);
    }

    const nextAddress = address !== undefined ? String(address).trim() : (req.user.address || '');
    const nextDob = date_of_birth !== undefined ? String(date_of_birth).trim() : (req.user.date_of_birth || '');
    const existingPan = String(req.user.pan_number || '').trim().toUpperCase();
    const isPanLocked = Boolean(
      existingPan &&
      (req.user.kyc_documents?.pan_card ||
        /^(Active|Verified|Approved|KYC Submitted|Pending Verification)/i.test(String(req.user.demat_status || '')))
    );
    const requestedPan = pan_number !== undefined ? String(pan_number).trim().toUpperCase() : existingPan;

    if (isPanLocked && pan_number !== undefined && requestedPan !== existingPan) {
      return apiError(
        res,
        'PAN number cannot be changed after KYC submission. Please contact Support or Admin to request a PAN update.',
        403
      );
    }

    const nextPan = isPanLocked ? existingPan : requestedPan;

    if (nextPan && !/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/.test(nextPan)) {
      return apiError(res, 'PAN must follow standard 10-character format (e.g. ABCDE1234F).', 422);
    }

    if (nextAddress && nextAddress.length < 10) {
      return apiError(res, 'Address must be at least 10 characters if provided.', 422);
    }

    if (nextDob) {
      const adultCutoff = new Date();
      adultCutoff.setFullYear(adultCutoff.getFullYear() - 18);
      const maxDob = adultCutoff.toISOString().split('T')[0];
      if (nextDob < '1925-01-01' || nextDob > maxDob) {
        return apiError(res, 'Date of birth must indicate an age between 18 and 100 years.', 422);
      }
    }

    const prevBank = req.user.banking_details || {};
    const bank_name = banking_details?.bank_name !== undefined ? String(banking_details.bank_name).trim() : (prevBank.bank_name || '');
    const bank_account_number = banking_details?.account_number !== undefined ? String(banking_details.account_number).replace(/\D/g, '').trim() : (prevBank.account_number || '');
    const bank_ifsc = banking_details?.ifsc_code !== undefined ? String(banking_details.ifsc_code).trim().toUpperCase() : (prevBank.ifsc_code || '');
    const bank_branch = banking_details?.branch_name !== undefined ? String(banking_details.branch_name).trim() : (prevBank.branch_name || '');

    if (bank_account_number && !/^\d{9,18}$/.test(bank_account_number)) {
      return apiError(res, 'Bank account number must be between 9 and 18 digits.', 422);
    }
    if (bank_ifsc && !/^[A-Z]{4}0[A-Z0-9]{6}$/.test(bank_ifsc)) {
      return apiError(res, 'IFSC code must be 11 characters (e.g. HDFC0000240).', 422);
    }

    const prevIncome = req.user.income_details || {};
    const income_range = income_details?.annual_income !== undefined ? String(income_details.annual_income).trim() : (prevIncome.annual_income || '');
    const occupation = income_details?.occupation !== undefined ? String(income_details.occupation).trim() : (prevIncome.occupation || '');

    const prevDemat = req.user.demat_details || {};
    const depository = demat_details?.depository !== undefined
      ? String(demat_details.depository).trim().toUpperCase()
      : (prevDemat.depository || 'CDSL');
    if (!['CDSL', 'NSDL'].includes(depository)) {
      return apiError(res, 'Depository must be either CDSL or NSDL.', 422);
    }

    const dp_name = demat_details?.dp_name !== undefined ? String(demat_details.dp_name).trim() : (prevDemat.dp_name || '');
    const dp_id = demat_details?.dp_id !== undefined ? String(demat_details.dp_id).trim().toUpperCase() : (prevDemat.dp_id || '');
    const bo_id = demat_details?.bo_id !== undefined ? String(demat_details.bo_id).replace(/\D/g, '').trim() : (prevDemat.bo_id || '');
    const demat_account_no = demat_details?.demat_account_no !== undefined
      ? String(demat_details.demat_account_no).trim().toUpperCase()
      : (prevDemat.demat_account_no || '');

    if (dp_id) {
      const validDp = depository === 'CDSL' ? /^\d{8}$/.test(dp_id) : /^IN\d{6}$/.test(dp_id);
      if (!validDp) {
        return apiError(
          res,
          depository === 'CDSL'
            ? 'CDSL DP ID must be exactly 8 numeric digits (e.g. 12081600).'
            : 'NSDL DP ID must start with IN followed by 6 digits (e.g. IN300214).',
          422
        );
      }
    }
    if (bo_id && !/^\d{8}(\d{8})?$/.test(bo_id)) {
      return apiError(res, 'BO ID must be 8 digits (or 16 digits for full CDSL BO ID).', 422);
    }
    if (demat_account_no) {
      const validDemat = depository === 'CDSL' ? /^\d{16}$/.test(demat_account_no) : /^IN\d{14}$/.test(demat_account_no);
      if (!validDemat) {
        return apiError(
          res,
          depository === 'CDSL'
            ? 'CDSL Demat Account No must be exactly 16 digits.'
            : 'NSDL Demat Account No must start with IN followed by 14 digits.',
          422
        );
      }
    }
    const demat_status = demat_account_no ? 'Active (Partner Linked)' : 'Not Linked';

    let nextNominees = Array.isArray(req.user.nominees) ? req.user.nominees : [];
    if (nominees !== undefined) {
      if (!Array.isArray(nominees)) {
        return apiError(res, 'Nominees must be a valid list.', 422);
      }
      if (nominees.length > 3) {
        return apiError(res, 'Maximum 3 nominees can be added per account.', 422);
      }
      const cleaned = nominees.map((n, idx) => ({
        id: n.id || Date.now() + idx,
        full_name: String(n.full_name || '').trim(),
        relationship: String(n.relationship || 'Family').trim(),
        date_of_birth: String(n.date_of_birth || '').trim(),
        allocation_percent: Math.min(100, Math.max(1, Number(n.allocation_percent) || 0)),
      }));
      if (cleaned.some(n => !n.full_name || !/^[A-Za-z][A-Za-z\s.'-]{1,99}$/.test(n.full_name))) {
        return apiError(res, 'Every nominee must have a valid full name (letters only).', 422);
      }
      const todayIso = new Date().toISOString().split('T')[0];
      if (cleaned.some(n => n.date_of_birth && (n.date_of_birth < '1920-01-01' || n.date_of_birth > todayIso))) {
        return apiError(res, 'Nominee date of birth cannot be in the future.', 422);
      }
      const totalShare = cleaned.reduce((sum, n) => sum + n.allocation_percent, 0);
      if (totalShare > 100) {
        return apiError(res, 'Total nominee allocation share cannot exceed 100%.', 422);
      }
      nextNominees = cleaned;
    }

    if (db.isMySQLConnected()) {
      await db.query(
        `UPDATE users SET
          full_name = ?, mobile_number = ?, address = ?, date_of_birth = ?, pan_number = ?,
          income_range = ?, occupation = ?, nominees = ?,
          demat_account_no = ?, bo_id = ?, dp_id = ?, dp_name = ?, depository = ?, demat_status = ?,
          bank_name = ?, bank_account_number = ?, bank_ifsc = ?, bank_branch = ?
         WHERE id = ?`,
        [
          nextName, nextMobile, nextAddress, nextDob, nextPan,
          income_range, occupation, JSON.stringify(nextNominees),
          demat_account_no, bo_id, dp_id, dp_name, depository, demat_status,
          bank_name, bank_account_number, bank_ifsc, bank_branch, req.user.id
        ]
      );
    } else {
      const store = db.getFallbackStore();
      const user = store.users.find(u => u.id === req.user.id);
      if (user) {
        user.full_name = nextName;
        user.mobile_number = nextMobile;
        user.address = nextAddress;
        user.date_of_birth = nextDob;
        user.pan_number = nextPan;
        user.income_range = income_range;
        user.occupation = occupation;
        user.nominees = nextNominees;
        user.demat_account_no = demat_account_no;
        user.bo_id = bo_id;
        user.dp_id = dp_id;
        user.dp_name = dp_name;
        user.depository = depository;
        user.demat_status = demat_status;
        user.bank_name = bank_name;
        user.bank_account_number = bank_account_number;
        user.bank_ifsc = bank_ifsc;
        user.bank_branch = bank_branch;
        user.updated_at = new Date().toISOString();
      }
    }

    const updatedUser = sanitizeUser({
      ...req.user,
      full_name: nextName,
      mobile_number: nextMobile,
      address: nextAddress,
      date_of_birth: nextDob,
      pan_number: nextPan,
      income_range,
      occupation,
      nominees: nextNominees,
      demat_account_no,
      bo_id,
      dp_id,
      dp_name,
      depository,
      demat_status,
      bank_name,
      bank_account_number,
      bank_ifsc,
      bank_branch,
    });
    req.user = updatedUser;

    return apiSuccess(res, 'Profile updated successfully.', { user: updatedUser });
  } catch (err) {
    next(err);
  }
};

/**
 * Change Password
 * PUT /api/users/change-password
 */
const changePassword = async (req, res, next) => {
  try {
    const { current_password, new_password, confirm_password } = req.body;

    if (!current_password || !new_password) {
      return apiError(res, 'Current password and new password are required.');
    }

    if (
      new_password.length < 8 ||
      new_password.length > 64 ||
      !/[A-Z]/.test(new_password) ||
      !/[a-z]/.test(new_password) ||
      !/[0-9]/.test(new_password) ||
      !/[^A-Za-z0-9]/.test(new_password)
    ) {
      return apiError(
        res,
        'New password must be 8-64 chars and include uppercase, lowercase, number, and special character.',
        422
      );
    }

    if (new_password !== confirm_password) {
      return apiError(res, 'New passwords do not match.');
    }

    let currentHash = null;
    if (db.isMySQLConnected()) {
      const rows = await db.query('SELECT password_hash FROM users WHERE id = ?', [req.user.id]);
      if (rows.length > 0) currentHash = rows[0].password_hash;
    } else {
      const store = db.getFallbackStore();
      const user = store.users.find(u => u.id === req.user.id);
      if (user) currentHash = user.password_hash;
    }

    if (!currentHash) {
      return apiError(res, 'User record not found.', 404);
    }

    const isMatch = await bcrypt.compare(current_password, currentHash);
    if (!isMatch) {
      return apiError(res, 'Current password is incorrect.', 400);
    }

    const newHash = await bcrypt.hash(new_password, 10);
    let nextTokenVersion = Number(req.user._tokenVersion || 1) + 1;

    if (db.isMySQLConnected()) {
      await db.query(
        'UPDATE users SET password_hash = ?, must_change_password = 0, token_version = COALESCE(token_version, 1) + 1, updated_at = NOW() WHERE id = ?',
        [newHash, req.user.id]
      );
      const versionRows = await db.query('SELECT COALESCE(token_version, 1) AS token_version FROM users WHERE id = ? LIMIT 1', [req.user.id]);
      if (versionRows.length > 0) {
        nextTokenVersion = Number(versionRows[0].token_version || nextTokenVersion);
      }
    } else {
      const store = db.getFallbackStore();
      const user = store.users.find(u => u.id === req.user.id);
      if (user) {
        user.password_hash = newHash;
        user.must_change_password = 0;
        user.token_version = Number(user.token_version || 1) + 1;
        user.updated_at = new Date().toISOString();
        nextTokenVersion = user.token_version;
      }
    }

    const roles = Array.isArray(req.user.roles) ? req.user.roles : ['USER'];
    const hasPanelRole = roles.includes('ADMIN') || roles.includes('BROKER');
    const sessionAgeMs = req.impersonatedBy
      ? 2 * 60 * 60 * 1000
      : hasPanelRole
      ? 12 * 60 * 60 * 1000
      : 7 * 24 * 60 * 60 * 1000;
    const tokenExpiry = req.impersonatedBy ? '2h' : hasPanelRole ? '12h' : undefined;

    const token = generateToken(
      {
        id: req.user.id,
        email: req.user.email,
        roles,
        token_version: nextTokenVersion,
        ...(req.impersonatedBy ? { impersonatedBy: req.impersonatedBy } : {})
      },
      tokenExpiry
    );

    res.cookie('finvexa_token', token, buildCookieOptions(sessionAgeMs));

    return apiSuccess(res, 'Password changed successfully.', { token });
  } catch (err) {
    next(err);
  }
};

/**
 * Upload Profile Avatar
 * POST /api/users/profile/avatar
 */
const uploadAvatar = async (req, res, next) => {
  try {
    await ensureBrokerSchema();
    const { image_data } = req.body || {};

    if (!image_data || typeof image_data !== 'string') {
      return apiError(res, 'Please select an image file to upload.', 422);
    }

    const match = image_data.match(/^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=\s]+)$/i);
    if (!match) {
      return apiError(res, 'Only PNG, JPG, JPEG, or WebP images are supported.', 422);
    }

    const rawExt = match[1].toLowerCase();
    const claimedExt = rawExt === 'jpeg' ? 'jpg' : rawExt;
    const cleanBase64 = match[2].replace(/\s+/g, '');
    const buffer = Buffer.from(cleanBase64, 'base64');

    if (!buffer.length || buffer.length > MAX_AVATAR_BYTES) {
      return apiError(res, 'Profile image size must be under 3 MB.', 422);
    }

    const detectedExt = detectValidImageFormat(buffer);
    if (!detectedExt) {
      return apiError(
        res,
        'Invalid or corrupted image file. Only genuine PNG, JPG, or WebP images are allowed.',
        422
      );
    }

    if (detectedExt !== claimedExt) {
      return apiError(
        res,
        'Image file content does not match its declared format. Please upload a valid PNG, JPG, or WebP image.',
        422
      );
    }

    const ext = detectedExt;

    await fs.promises.mkdir(AVATARS_DIR, { recursive: true });

    const filename = `user_${req.user.id}_${Date.now()}.${ext}`;
    const filePath = path.join(AVATARS_DIR, filename);
    await fs.promises.writeFile(filePath, buffer);

    // Best-effort cleanup of previous avatar file for this user
    if (req.user.avatar_url && req.user.avatar_url.startsWith('/api/users/avatar/')) {
      const oldFilename = path.basename(req.user.avatar_url);
      if (/^user_\d+_\d+\.(png|jpg|jpeg|webp)$/i.test(oldFilename) && oldFilename !== filename) {
        const oldPath = path.join(AVATARS_DIR, oldFilename);
        fs.promises.unlink(oldPath).catch(() => {});
      }
    }

    const avatarUrl = `/api/users/avatar/${filename}`;

    if (db.isMySQLConnected()) {
      await db.query('UPDATE users SET avatar_url = ? WHERE id = ?', [avatarUrl, req.user.id]);
    } else {
      const store = db.getFallbackStore();
      const user = store.users.find((u) => u.id === req.user.id);
      if (user) {
        user.avatar_url = avatarUrl;
      }
    }

    return apiSuccess(res, 'Profile photo updated successfully.', {
      avatar_url: avatarUrl,
      user: {
        ...req.user,
        avatar_url: avatarUrl,
      },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Serve Profile Avatar Image
 * GET /api/users/avatar/:filename
 */
const getAvatar = async (req, res, next) => {
  try {
    const filename = path.basename(String(req.params.filename || ''));
    if (!/^user_\d+_\d+\.(png|jpg|jpeg|webp)$/i.test(filename)) {
      return apiError(res, 'Invalid avatar filename.', 400);
    }

    const filePath = path.join(AVATARS_DIR, filename);
    if (!fs.existsSync(filePath)) {
      return apiError(res, 'Avatar image not found.', 404);
    }

    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    return res.sendFile(filePath);
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getProfile,
  updateProfile,
  changePassword,
  uploadAvatar,
  getAvatar
};
