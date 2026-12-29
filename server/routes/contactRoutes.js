const express = require('express');
const router = express.Router();
const contactController = require('../controllers/contactController');
const { authLimiter } = require('../middleware/rateLimiter');
const {
  contactValidator,
  sendOtpValidator,
  verifyOtpValidator
} = require('../validators/schemas');

router.post('/send-otp', authLimiter, sendOtpValidator, contactController.sendContactOtp);
router.post('/verify-otp', authLimiter, verifyOtpValidator, contactController.verifyContactOtp);
router.post('/', contactValidator, contactController.submitContactMessage);

module.exports = router;
