const db = require('../config/db');
const { apiSuccess, apiError } = require('../utils/helpers');
const {
  issueContactEmailOtp,
  verifyContactEmailOtp,
  assertContactEmailVerificationToken
} = require('../services/contactOtpService');

/**
 * Send Real Email OTP for Contact Form
 * POST /api/contact/send-otp
 */
const sendContactOtp = async (req, res, next) => {
  try {
    const { email } = req.body;
    const result = await issueContactEmailOtp(email);
    return apiSuccess(res, 'Verification OTP sent to your email inbox.', result);
  } catch (err) {
    next(err);
  }
};

/**
 * Verify Contact Form Email OTP
 * POST /api/contact/verify-otp
 */
const verifyContactOtp = async (req, res, next) => {
  try {
    const { email, otp } = req.body;
    const result = verifyContactEmailOtp(email, otp);
    return apiSuccess(res, 'Email verified successfully.', result);
  } catch (err) {
    next(err);
  }
};

/**
 * Submit Contact Us Message
 * POST /api/contact
 */
const submitContactMessage = async (req, res, next) => {
  try {
    const {
      full_name,
      email,
      mobile_number,
      subject,
      message,
      consent_given,
      email_verification_token
    } = req.body;

    if (!consent_given) {
      return apiError(res, 'Consent is required to submit your message.', 422);
    }

    assertContactEmailVerificationToken(email_verification_token, email);

    if (db.isMySQLConnected()) {
      await db.query(
        `INSERT INTO contact_messages (full_name, email, mobile_number, subject, message, consent_given, status)
         VALUES (?, ?, ?, ?, ?, TRUE, 'NEW')`,
        [full_name, email, mobile_number || null, subject, message]
      );
    } else {
      const store = db.getFallbackStore();
      store.contact_messages.push({
        id: store.contact_messages.length + 1,
        full_name,
        email,
        mobile_number,
        subject,
        message,
        consent_given: 1,
        status: 'NEW',
        created_at: new Date().toISOString()
      });
    }

    return apiSuccess(res, 'Thank you for reaching out. The FINVEXA team will get back to you shortly.', {
      submitted_at: new Date().toISOString()
    }, 201);
  } catch (err) {
    next(err);
  }
};

module.exports = {
  sendContactOtp,
  verifyContactOtp,
  submitContactMessage
};
