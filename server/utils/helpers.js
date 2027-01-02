const jwt = require('jsonwebtoken');

/**
 * Generate secure JWT token
 */
const generateToken = (payload, expiresIn) => {
  return jwt.sign(payload, process.env.JWT_SECRET || 'finvexa_dev_secret_2026', {
    expiresIn: expiresIn || process.env.JWT_EXPIRES_IN || '7d'
  });
};

/**
 * Generate unique human-readable enquiry reference ID
 * Example: ENQ-202611-9482
 */
const generateEnquiryReference = () => {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const random = Math.floor(1000 + Math.random() * 9000);
  return `ENQ-${year}${month}-${random}`;
};

/**
 * Generate consistent investor client code (e.g. FNV-1002)
 */
const generateClientCode = (userId) => {
  const num = Number(userId) || 0;
  return `GS-${String(1000 + num).padStart(4, '0')}`;
};

/**
 * Shape safe client user payload (strips password & PIN hashes)
 */
const sanitizeUser = (row) => {
  if (!row) return null;
  const roles = Array.isArray(row.roles)
    ? row.roles
    : row.roles
    ? String(row.roles).split(',')
    : ['USER'];

  let parsedNominees = [];
  if (Array.isArray(row.nominees)) {
    parsedNominees = row.nominees;
  } else if (typeof row.nominees === 'string' && row.nominees.trim()) {
    try {
      const parsed = JSON.parse(row.nominees);
      if (Array.isArray(parsed)) parsedNominees = parsed;
    } catch {
      parsedNominees = [];
    }
  }

  let parsedDocs = null;
  try {
    if (typeof row.kyc_documents === 'string' && row.kyc_documents.trim()) {
      parsedDocs = JSON.parse(row.kyc_documents);
    } else if (row.kyc_documents && typeof row.kyc_documents === 'object') {
      parsedDocs = row.kyc_documents;
    }
  } catch {
    parsedDocs = null;
  }

  const rawAadhaarDigits = String(row.aadhaar_number || '').replace(/\D/g, '');
  const maskedAadhaar = rawAadhaarDigits.length === 12
    ? `XXXX XXXX ${rawAadhaarDigits.slice(8)}`
    : (row.aadhaar_number || '');

  return {
    id: row.id,
    full_name: row.full_name,
    client_code: row.client_code || generateClientCode(row.id),
    email: row.email,
    avatar_url: row.avatar_url || null,
    email_verified: !!row.email_verified,
    mobile_number: row.mobile_number,
    address: row.address || '',
    city: row.city || '',
    state: row.state || '',
    pincode: row.pincode || '',
    gender: row.gender || '',
    date_of_birth: row.date_of_birth ? String(row.date_of_birth).slice(0, 10) : '',
    pan_number: row.pan_number || '',
    aadhaar_number: maskedAadhaar,
    total_deposit: Number(row.total_deposit || 0),
    total_withdrawn: Number(row.total_withdrawn || 0),
    net_profit: Number(row.net_profit || 0),
    banking_details: {
      bank_name: row.bank_name || '',
      account_number: row.bank_account_number || '',
      ifsc_code: row.bank_ifsc || '',
      branch_name: row.bank_branch || '',
    },
    income_details: {
      annual_income: row.income_range || '',
      occupation: row.occupation || '',
      source_of_income: row.source_of_income || '',
      trading_experience: row.trading_experience || '',
    },
    kyc_documents: parsedDocs,
    demat_details: {
      demat_account_no: row.demat_account_no || '',
      bo_id: row.bo_id || '',
      dp_id: row.dp_id || '',
      dp_name: row.dp_name || '',
      depository: row.depository || 'CDSL',
      demat_status: row.demat_status || (row.demat_account_no ? 'Active (Partner Linked)' : 'Not Linked'),
    },
    nominees: parsedNominees,
    status: row.status || 'ACTIVE',
    roles,
    must_change_password: !!row.must_change_password,
    broker_id: row.broker_id ? Number(row.broker_id) : null,
    broker_code: row.broker_code || null,
    broker_name: row.broker_name || null,
    managed_broker_id: row.managed_broker_id ? Number(row.managed_broker_id) : null,
    managed_broker_code: row.managed_broker_code || null,
    managed_broker_name: row.managed_broker_name || null,
  };
};

/**
 * Format standard response
 */
const apiSuccess = (res, message = 'Success', data = {}, statusCode = 200) => {
  return res.status(statusCode).json({
    success: true,
    message,
    data,
    timestamp: new Date().toISOString()
  });
};

const apiError = (res, message = 'An error occurred', statusCode = 400, errors = null) => {
  return res.status(statusCode).json({
    success: false,
    message,
    errors,
    timestamp: new Date().toISOString()
  });
};

/**
 * Build standard HttpOnly cookie options for finvexa_token
 */
const buildCookieOptions = (maxAge) => {
  const isProd = process.env.NODE_ENV === 'production';
  const secure = process.env.COOKIE_SECURE ? process.env.COOKIE_SECURE === 'true' : isProd;
  const sameSite = process.env.COOKIE_SAME_SITE || 'lax';
  return {
    httpOnly: true,
    secure,
    sameSite,
    ...(maxAge !== undefined ? { maxAge } : {})
  };
};

const MAX_IMAGE_DIMENSION = 10000;

/**
 * Inspect binary magic bytes and image headers to verify a buffer is a genuine PNG, JPEG, or WebP.
 * Returns 'png' | 'jpg' | 'webp' or null if invalid/spoofed.
 */
const detectValidImageFormat = (buffer) => {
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
};

/**
 * Inspect PDF header, version, trailer EOF marker, and block dangerous active-content tokens.
 */
const isValidPdfBuffer = (buffer) => {
  if (!Buffer.isBuffer(buffer) || buffer.length < 32) {
    return false;
  }

  const header = buffer.toString('ascii', 0, Math.min(16, buffer.length));
  if (!/^%PDF-[12]\.\d/.test(header)) {
    return false;
  }

  const tail = buffer.toString('latin1', Math.max(0, buffer.length - 1024));
  if (!tail.includes('%%EOF')) {
    return false;
  }

  // Reject PDFs declaring embedded scripts, automatic actions, launches, or embedded files
  const fullLatin1 = buffer.toString('latin1');
  if (/\/(?:JavaScript|OpenAction|Launch|EmbeddedFile)\b/.test(fullLatin1)) {
    return false;
  }
  if (/\/JS(?:\s|\(|<|\[|\/)/.test(fullLatin1)) {
    return false;
  }

  return true;
};

module.exports = {
  generateToken,
  buildCookieOptions,
  generateEnquiryReference,
  generateClientCode,
  sanitizeUser,
  apiSuccess,
  apiError,
  detectValidImageFormat,
  isValidPdfBuffer
};
