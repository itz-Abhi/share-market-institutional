const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { sendOtpEmail } = require('./emailService');

const JWT_SECRET = process.env.JWT_SECRET || 'finvexa_dev_secret_2026';

const contactOtpStore = new Map();
const OTP_EXPIRY_MS = 10 * 60 * 1000; // 10 minutes
const OTP_RESEND_COOLDOWN_MS = 30 * 1000; // 30 seconds

function normalizeEmailKey(email) {
  return String(email || '').trim().toLowerCase();
}

function hashValue(val) {
  return crypto.createHash('sha256').update(String(val)).digest('hex');
}

/**
 * Generate and email a real 6-digit OTP to the contact form user.
 */
async function issueContactEmailOtp(email) {
  const key = normalizeEmailKey(email);
  const now = Date.now();
  const existing = contactOtpStore.get(key);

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
    purposeLabel: 'Contact Support Verification'
  });

  contactOtpStore.set(key, {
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
 * Verify 6-digit OTP and issue a short-lived signed verification token.
 */
function verifyContactEmailOtp(email, otp) {
  const key = normalizeEmailKey(email);
  const entry = contactOtpStore.get(key);
  const now = Date.now();

  if (!entry) {
    const err = new Error('No active OTP found for this email. Please click Send OTP first.');
    err.statusCode = 400;
    throw err;
  }

  if (now > entry.expiresAt) {
    contactOtpStore.delete(key);
    const err = new Error('Email OTP has expired. Please request a new OTP.');
    err.statusCode = 400;
    throw err;
  }

  if (entry.attempts >= 5) {
    contactOtpStore.delete(key);
    const err = new Error('Maximum OTP verification attempts reached. Please request a fresh OTP.');
    err.statusCode = 429;
    throw err;
  }

  const candidateHash = hashValue(`${key}:${String(otp || '').trim()}`);
  if (candidateHash !== entry.otpHash) {
    entry.attempts += 1;
    contactOtpStore.set(key, entry);
    const err = new Error(`Invalid verification OTP. ${Math.max(0, 5 - entry.attempts)} attempt(s) remaining.`);
    err.statusCode = 400;
    throw err;
  }

  contactOtpStore.delete(key);

  const emailVerificationToken = jwt.sign(
    { purpose: 'finvexa_contact_email_verified', email: key },
    JWT_SECRET,
    { expiresIn: '2h' }
  );

  return {
    email: key,
    verified: true,
    email_verification_token: emailVerificationToken
  };
}

/**
 * Verify that the contact form email verification token is valid and matches the submitted email.
 */
function assertContactEmailVerificationToken(token, email) {
  const key = normalizeEmailKey(email);
  if (!token) {
    const err = new Error('Please verify your email address with OTP before submitting.');
    err.statusCode = 400;
    throw err;
  }

  try {
    const decoded = jwt.verify(String(token), JWT_SECRET);
    if (decoded.purpose !== 'finvexa_contact_email_verified' || decoded.email !== key) {
      const err = new Error('Email verification token does not match the entered email.');
      err.statusCode = 400;
      throw err;
    }
  } catch (e) {
    if (e.statusCode) throw e;
    const err = new Error('Email verification expired. Please re-verify your email.');
    err.statusCode = 400;
    throw err;
  }
}

module.exports = {
  issueContactEmailOtp,
  verifyContactEmailOtp,
  assertContactEmailVerificationToken
};
