const bcrypt = require('bcryptjs');
const fs = require('fs');
const path = require('path');
const db = require('../config/db');
const { generateToken, buildCookieOptions, sanitizeUser, apiSuccess, apiError } = require('../utils/helpers');
const { ensureBrokerSchema } = require('../utils/brokerHelper');

const AVATARS_DIR = path.join(__dirname, '..', 'uploads', 'avatars');
const MAX_AVATAR_BYTES = 3 * 1024 * 1024; // 3 MB
const MAX_IMAGE_DIMENSION = 10000;

/**
 * Inspect binary magic bytes and image headers to verify a buffer is a genuine PNG, JPEG, or WebP.
 * Returns 'png' | 'jpg' | 'webp' or null if invalid/spoofed.
 */
function detectValidImageFormat(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 16) {
    return null;
  }

  // 1. PNG: 8-byte signature + IHDR chunk with non-zero dimensions
  if (
    buffer.length >= 24 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a &&
    buffer.toString('ascii', 12, 16) === 'IHDR'
  ) {
    const width = buffer.readUInt32BE(16);
    const height = buffer.readUInt32BE(20);
    if (width > 0 && height > 0 && width <= MAX_IMAGE_DIMENSION && height <= MAX_IMAGE_DIMENSION) {
      return 'png';
    }
    return null;
  }

  // 2. WebP: RIFF....WEBP + valid VP8/VP8L/VP8X chunk
  if (
    buffer.length >= 20 &&
    buffer.toString('ascii', 0, 4) === 'RIFF' &&
    buffer.toString('ascii', 8, 12) === 'WEBP'
  ) {
    const chunkType = buffer.toString('ascii', 12, 16);
    if (chunkType === 'VP8 ' && buffer.length >= 30 && buffer[23] === 0x9d && buffer[24] === 0x01 && buffer[25] === 0x2a) {
      const width = buffer.readUInt16LE(26) & 0x3fff;
      const height = buffer.readUInt16LE(28) & 0x3fff;
      if (width > 0 && height > 0 && width <= MAX_IMAGE_DIMENSION && height <= MAX_IMAGE_DIMENSION) {
        return 'webp';
      }
      return null;
    }
    if (chunkType === 'VP8L' && buffer.length >= 25 && buffer[20] === 0x2f) {
      const b1 = buffer.readUInt32LE(21);
      const width = (b1 & 0x3fff) + 1;
      const height = ((b1 >> 14) & 0x3fff) + 1;
      if (width > 0 && height > 0 && width <= MAX_IMAGE_DIMENSION && height <= MAX_IMAGE_DIMENSION) {
        return 'webp';
      }
      return null;
    }
    if (chunkType === 'VP8X' && buffer.length >= 30) {
      const width = 1 + (buffer[24] | (buffer[25] << 8) | (buffer[26] << 16));
      const height = 1 + (buffer[27] | (buffer[28] << 8) | (buffer[29] << 16));
      if (width > 0 && height > 0 && width <= MAX_IMAGE_DIMENSION && height <= MAX_IMAGE_DIMENSION) {
        return 'webp';
      }
      return null;
    }
    return null;
  }

  // 3. JPEG: SOI (FF D8 FF) + valid SOF marker with non-zero dimensions
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    let offset = 2;
    while (offset < buffer.length) {
      if (buffer[offset] !== 0xff) {
        return null;
      }
      while (offset < buffer.length && buffer[offset] === 0xff) {
        offset += 1;
      }
      if (offset >= buffer.length) break;

      const marker = buffer[offset];
      offset += 1;

      if (marker === 0xd9 || marker === 0xda) {
        break;
      }
      if (marker === 0x00 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) {
        continue;
      }

      if (offset + 2 > buffer.length) {
        return null;
      }
      const segmentLength = buffer.readUInt16BE(offset);
      if (segmentLength < 2 || offset + segmentLength > buffer.length) {
        return null;
      }

      const isSofMarker =
        (marker >= 0xc0 && marker <= 0xc3) ||
        (marker >= 0xc5 && marker <= 0xc7) ||
        (marker >= 0xc9 && marker <= 0xcb) ||
        (marker >= 0xcd && marker <= 0xcf);

      if (isSofMarker && segmentLength >= 7) {
        const height = buffer.readUInt16BE(offset + 3);
        const width = buffer.readUInt16BE(offset + 5);
        if (width > 0 && height > 0 && width <= MAX_IMAGE_DIMENSION && height <= MAX_IMAGE_DIMENSION) {
          return 'jpg';
        }
        return null;
      }

      offset += segmentLength;
    }
  }

  return null;
}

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
    const nextPan = pan_number !== undefined ? String(pan_number).trim().toUpperCase() : (req.user.pan_number || '');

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
