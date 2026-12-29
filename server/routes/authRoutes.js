const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const { requireAuth, optionalAuth } = require('../middleware/auth');
const { authLimiter } = require('../middleware/rateLimiter');
const {
  registerValidator,
  loginValidator,
  sendOtpValidator,
  verifyOtpValidator,
  verifyKycCredentialsValidator
} = require('../validators/schemas');

router.post('/send-email-otp', authLimiter, sendOtpValidator, authController.sendEmailOtp);
router.post('/verify-email-otp', authLimiter, verifyOtpValidator, authController.verifyEmailOtp);
router.post('/verify-kyc-credentials', authLimiter, verifyKycCredentialsValidator, authController.verifyKycCredentials);
router.get('/lookup-pincode', authController.lookupPincode);
router.get('/lookup-bank', authController.lookupBank);
router.post('/register', authLimiter, registerValidator, authController.register);
router.post('/login', authLimiter, loginValidator, authController.login);
router.post('/admin-login', authLimiter, loginValidator, authController.adminLogin);
router.post('/logout', authController.logout);
router.get('/session', optionalAuth, authController.getSession);
router.get('/me', requireAuth, authController.getMe);
router.post('/exit-impersonation', requireAuth, authController.exitImpersonation);
router.post('/forgot-password', authLimiter, authController.forgotPassword);
router.post('/reset-password', authLimiter, authController.resetPassword);

module.exports = router;
