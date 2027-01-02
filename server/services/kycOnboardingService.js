const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const jwt = require('jsonwebtoken');
const { sendOtpEmail } = require('./emailService');
const { detectValidImageFormat, isValidPdfBuffer } = require('../utils/helpers');

const JWT_SECRET = process.env.JWT_SECRET || 'finvexa_dev_secret_2026';

// In-memory Email OTP Store: email -> { otpHash, expiresAt, lastSentAt, attempts }
const emailOtpStore = new Map();

// In-memory Password Reset OTP Store: email -> { otpHash, expiresAt, lastSentAt, attempts }
const resetOtpStore = new Map();

// In-memory 3-Attempt Login Rate Limiter: email -> { failures, firstFailureAt, lockedUntil }
const loginAttemptStore = new Map();

const OTP_EXPIRY_MS = 10 * 60 * 1000; // 10 minutes
const OTP_RESEND_COOLDOWN_MS = 30 * 1000; // 30 seconds
const MAX_LOGIN_ATTEMPTS = 3;
const LOGIN_LOCKOUT_MS = 5 * 60 * 1000; // 5 minutes
const MAX_DOC_BYTES = 2 * 1024 * 1024; // 2 MB per document

const UPLOAD_ROOT = path.resolve(__dirname, '../uploads/kyc');

const DOC_TYPES = {
  pan_card: { label: 'PAN Card', required: true, allowPdf: true },
  aadhaar_front: { label: 'Aadhaar Card (Front)', required: true, allowPdf: true },
  aadhaar_back: { label: 'Aadhaar Card (Back)', required: true, allowPdf: true },
  signature: { label: 'Signature', required: true, allowPdf: false },
  photograph: { label: 'Photograph', required: true, allowPdf: false },
  bank_proof: { label: 'Bank Proof (Passbook / Cheque / Bank Statement)', required: true, allowPdf: true },
  fno_statement: { label: 'F&O Income Proof / Statement', required: false, allowPdf: true }
};

const MIME_TO_EXT = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'application/pdf': 'pdf'
};

function hashValue(val) {
  return crypto.createHash('sha256').update(String(val)).digest('hex');
}

function normalizeEmailKey(email) {
  return String(email || '').trim().toLowerCase();
}

function maskAadhaar(aadhaar) {
  const digits = String(aadhaar || '').replace(/\D/g, '');
  if (digits.length !== 12) return '';
  return `XXXX XXXX ${digits.slice(8)}`;
}

/**
 * Issue a 6-digit Email OTP, send it to the user's real email inbox, and store its salted hash.
 */
async function issueEmailOtp(email) {
  const key = normalizeEmailKey(email);
  const now = Date.now();
  const existing = emailOtpStore.get(key);

  if (existing && now - existing.lastSentAt < OTP_RESEND_COOLDOWN_MS) {
    const waitSeconds = Math.ceil((OTP_RESEND_COOLDOWN_MS - (now - existing.lastSentAt)) / 1000);
    const err = new Error(`Please wait ${waitSeconds}s before requesting another OTP.`);
    err.statusCode = 429;
    throw err;
  }

  const otp = String(crypto.randomInt(100000, 1000000));
  const otpHash = hashValue(`${key}:${otp}`);

  await sendOtpEmail({
    to: key,
    otp,
    purposeLabel: 'Open Demat KYC Verification'
  });

  emailOtpStore.set(key, {
    otpHash,
    expiresAt: now + OTP_EXPIRY_MS,
    lastSentAt: now,
    attempts: 0
  });

  return {
    email: key,
    expiresInSeconds: Math.floor(OTP_EXPIRY_MS / 1000)
  };
}

/**
 * Verify a 6-digit Email OTP and return a signed short-lived email verification token.
 */
function verifyEmailOtp(email, otp) {
  const key = normalizeEmailKey(email);
  const entry = emailOtpStore.get(key);
  const now = Date.now();

  if (!entry) {
    const err = new Error('No active OTP found for this email. Please click Send OTP first.');
    err.statusCode = 400;
    throw err;
  }

  if (now > entry.expiresAt) {
    emailOtpStore.delete(key);
    const err = new Error('Email OTP has expired. Please request a new OTP.');
    err.statusCode = 400;
    throw err;
  }

  if (entry.attempts >= 5) {
    emailOtpStore.delete(key);
    const err = new Error('Maximum OTP verification attempts reached. Please request a fresh OTP.');
    err.statusCode = 429;
    throw err;
  }

  const candidateHash = hashValue(`${key}:${String(otp || '').trim()}`);
  if (candidateHash !== entry.otpHash) {
    entry.attempts += 1;
    emailOtpStore.set(key, entry);
    const err = new Error(`Invalid verification OTP. ${Math.max(0, 5 - entry.attempts)} attempt(s) remaining.`);
    err.statusCode = 400;
    throw err;
  }

  emailOtpStore.delete(key);

  const emailVerificationToken = jwt.sign(
    { purpose: 'finvexa_email_verified', email: key },
    JWT_SECRET,
    { expiresIn: '2h' }
  );

  return { email: key, emailVerificationToken };
}

/**
 * Issue a 6-digit Password Reset OTP to the user's real email inbox.
 */
async function issuePasswordResetOtp(email) {
  const key = normalizeEmailKey(email);
  const now = Date.now();
  const existing = resetOtpStore.get(key);

  if (existing && now - existing.lastSentAt < OTP_RESEND_COOLDOWN_MS) {
    const waitSeconds = Math.ceil((OTP_RESEND_COOLDOWN_MS - (now - existing.lastSentAt)) / 1000);
    const err = new Error(`Please wait ${waitSeconds}s before requesting another reset OTP.`);
    err.statusCode = 429;
    throw err;
  }

  const otp = String(crypto.randomInt(100000, 1000000));
  const otpHash = hashValue(`reset:${key}:${otp}`);

  await sendOtpEmail({
    to: key,
    otp,
    purposeLabel: 'Password Reset Verification'
  });

  resetOtpStore.set(key, {
    otpHash,
    expiresAt: now + OTP_EXPIRY_MS,
    lastSentAt: now,
    attempts: 0
  });

  return {
    email: key,
    expiresInSeconds: Math.floor(OTP_EXPIRY_MS / 1000)
  };
}

/**
 * Verify a 6-digit Password Reset OTP.
 */
function verifyPasswordResetOtp(email, otp) {
  const key = normalizeEmailKey(email);
  const entry = resetOtpStore.get(key);
  const now = Date.now();

  if (!entry) {
    const err = new Error('No active reset OTP found for this email. Please request a new OTP.');
    err.statusCode = 400;
    throw err;
  }

  if (now > entry.expiresAt) {
    resetOtpStore.delete(key);
    const err = new Error('Reset OTP has expired. Please request a new OTP.');
    err.statusCode = 400;
    throw err;
  }

  if (entry.attempts >= 5) {
    resetOtpStore.delete(key);
    const err = new Error('Maximum OTP attempts reached. Please request a new reset OTP.');
    err.statusCode = 429;
    throw err;
  }

  const candidateHash = hashValue(`reset:${key}:${String(otp || '').trim()}`);
  if (candidateHash !== entry.otpHash) {
    entry.attempts += 1;
    resetOtpStore.set(key, entry);
    const err = new Error(`Invalid reset OTP. ${Math.max(0, 5 - entry.attempts)} attempt(s) remaining.`);
    err.statusCode = 400;
    throw err;
  }

  resetOtpStore.delete(key);
  return true;
}

/**
 * Validate the signed Email OTP Verification token at final account registration.
 */
function assertEmailVerificationToken(token, expectedEmail) {
  if (!token) {
    const err = new Error('Email OTP verification is required before completing Open Demat registration.');
    err.statusCode = 422;
    throw err;
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    if (
      decoded.purpose !== 'finvexa_email_verified' ||
      normalizeEmailKey(decoded.email) !== normalizeEmailKey(expectedEmail)
    ) {
      throw new Error('Token email mismatch');
    }
    return true;
  } catch (e) {
    const err = new Error('Email OTP verification expired or invalid. Please re-verify your email.');
    err.statusCode = 422;
    throw err;
  }
}

/**
 * Format duration in M m S s for clear UI feedback.
 */
function formatLockRemaining(ms) {
  const totalSec = Math.max(1, Math.ceil(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return mins > 0 ? `${mins}m ${String(secs).padStart(2, '0')}s` : `${secs}s`;
}

/**
 * Check whether an account email is currently locked due to 3 failed login attempts.
 */
function checkLoginLock(email) {
  const key = normalizeEmailKey(email);
  const entry = loginAttemptStore.get(key);
  if (!entry || !entry.lockedUntil) return null;

  const remainingMs = entry.lockedUntil - Date.now();
  if (remainingMs <= 0) {
    loginAttemptStore.delete(key);
    return null;
  }

  return {
    locked: true,
    retryAfterSeconds: Math.ceil(remainingMs / 1000),
    lockedUntil: new Date(entry.lockedUntil).toISOString(),
    message: `Too many failed login attempts (3/3). Account temporarily locked for ${formatLockRemaining(remainingMs)}.`
  };
}

/**
 * Record a failed login attempt for the account (locks for 5 minutes at 3 failures).
 */
function recordFailedLogin(email) {
  const key = normalizeEmailKey(email);
  const now = Date.now();
  const prev = loginAttemptStore.get(key);

  const failures = prev && now - prev.firstFailureAt < 30 * 60 * 1000 ? prev.failures + 1 : 1;
  const firstFailureAt = prev ? prev.firstFailureAt : now;

  if (failures >= MAX_LOGIN_ATTEMPTS) {
    const lockedUntil = now + LOGIN_LOCKOUT_MS;
    loginAttemptStore.set(key, { failures, firstFailureAt, lockedUntil });
    return {
      locked: true,
      attemptsRemaining: 0,
      retryAfterSeconds: Math.ceil(LOGIN_LOCKOUT_MS / 1000),
      lockedUntil: new Date(lockedUntil).toISOString(),
      message: `3 failed login attempts detected. Your account is temporarily locked for ${formatLockRemaining(LOGIN_LOCKOUT_MS)}.`
    };
  }

  loginAttemptStore.set(key, { failures, firstFailureAt, lockedUntil: null });
  const attemptsRemaining = MAX_LOGIN_ATTEMPTS - failures;
  return {
    locked: false,
    attemptsRemaining,
    message: `Invalid email, password, or Security PIN. ${attemptsRemaining} login attempt${attemptsRemaining === 1 ? '' : 's'} remaining before 5-minute security lock.`
  };
}

/**
 * Clear failed login counter upon successful login.
 */
function clearLoginAttempts(email) {
  loginAttemptStore.delete(normalizeEmailKey(email));
}

/**
 * Parse data URL, enforce MIME & 2MB size limit, and persist KYC docs on disk.
 */
function processAndSaveKycDocuments(clientCode, rawDocs) {
  if (!rawDocs || typeof rawDocs !== 'object') {
    const err = new Error('KYC document uploads (Step 3) are required to complete Open Demat registration.');
    err.statusCode = 422;
    throw err;
  }

  const safeClient = String(clientCode || 'FX_TMP').replace(/[^A-Za-z0-9_-]/g, '');
  const targetDir = path.join(UPLOAD_ROOT, safeClient);
  const metadata = {};
  const buffersToWrite = [];

  for (const [docKey, rules] of Object.entries(DOC_TYPES)) {
    const item = rawDocs[docKey];
    if (!item || !item.dataUrl) {
      if (rules.required) {
        const err = new Error(`${rules.label} upload is required in Step 3.`);
        err.statusCode = 422;
        throw err;
      }
      continue;
    }

    const match = /^data:([A-Za-z0-9/+.-]+);base64,([A-Za-z0-9+/=\s]+)$/.exec(String(item.dataUrl).trim());
    if (!match) {
      const err = new Error(`Invalid file encoding for ${rules.label}. Please upload a valid JPG, PNG, WEBP, or PDF.`);
      err.statusCode = 422;
      throw err;
    }

    const mimeType = match[1].toLowerCase();
    const ext = MIME_TO_EXT[mimeType];
    if (!ext) {
      const err = new Error(`Unsupported file format (${mimeType}) for ${rules.label}. Allowed: JPG, PNG, WEBP, PDF.`);
      err.statusCode = 422;
      throw err;
    }

    if (!rules.allowPdf && mimeType === 'application/pdf') {
      const err = new Error(`${rules.label} must be uploaded as an image (PNG, JPG, or WEBP), not PDF.`);
      err.statusCode = 422;
      throw err;
    }

    const cleanBase64 = match[2].replace(/\s+/g, '');
    const fileBuffer = Buffer.from(cleanBase64, 'base64');
    if (fileBuffer.length === 0 || fileBuffer.length > MAX_DOC_BYTES) {
      const err = new Error(`${rules.label} exceeds the maximum 2 MB file size limit.`);
      err.statusCode = 422;
      throw err;
    }

    if (ext === 'pdf') {
      if (!isValidPdfBuffer(fileBuffer)) {
        const err = new Error(`Invalid or corrupted PDF file for ${rules.label}. Please upload a genuine PDF document.`);
        err.statusCode = 422;
        throw err;
      }
    } else {
      const detectedExt = detectValidImageFormat(fileBuffer);
      if (!detectedExt) {
        const err = new Error(`Invalid or corrupted image file for ${rules.label}. Only genuine JPG, PNG, or WEBP images are allowed.`);
        err.statusCode = 422;
        throw err;
      }
      if (detectedExt !== ext) {
        const err = new Error(`File content for ${rules.label} does not match its declared format (${mimeType}).`);
        err.statusCode = 422;
        throw err;
      }
    }

    const safeOriginalName = String(item.fileName || `${docKey}.${ext}`)
      .replace(/[^A-Za-z0-9._-]/g, '_')
      .slice(0, 80);
    const diskFilename = `${docKey}.${ext}`;

    buffersToWrite.push({ diskFilename, fileBuffer });
    metadata[docKey] = {
      label: rules.label,
      fileName: safeOriginalName,
      mimeType,
      sizeBytes: fileBuffer.length,
      signatureMode: docKey === 'signature' ? (item.signatureMode || 'upload') : undefined,
      storagePath: `uploads/kyc/${safeClient}/${diskFilename}`,
      status: 'UPLOADED_FOR_REVIEW',
      uploadedAt: new Date().toISOString()
    };
  }

  fs.mkdirSync(targetDir, { recursive: true });
  for (const entry of buffersToWrite) {
    fs.writeFileSync(path.join(targetDir, entry.diskFilename), entry.fileBuffer);
  }

  return metadata;
}

/**
 * Remove a KYC upload directory if registration fails after files were persisted.
 */
function cleanupKycDocuments(clientCode) {
  const safeClient = String(clientCode || '').replace(/[^A-Za-z0-9_-]/g, '');
  if (!safeClient) return;
  const targetDir = path.resolve(UPLOAD_ROOT, safeClient);
  if (!targetDir.startsWith(UPLOAD_ROOT + path.sep)) return;
  try {
    fs.rmSync(targetDir, { recursive: true, force: true });
  } catch (cleanupErr) {
    console.error('Failed to clean up orphaned KYC directory:', cleanupErr.message);
  }
}

module.exports = {
  maskAadhaar,
  issueEmailOtp,
  verifyEmailOtp,
  issuePasswordResetOtp,
  verifyPasswordResetOtp,
  assertEmailVerificationToken,
  checkLoginLock,
  recordFailedLogin,
  clearLoginAttempts,
  processAndSaveKycDocuments,
  cleanupKycDocuments
};
