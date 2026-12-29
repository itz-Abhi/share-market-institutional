const express = require('express');
const router = express.Router();
const enquiryController = require('../controllers/enquiryController');
const brokerController = require('../controllers/brokerController');
const { optionalAuth, requireAuth } = require('../middleware/auth');
const { enquiryLimiter } = require('../middleware/rateLimiter');
const { enquiryValidator } = require('../validators/schemas');

router.get('/brokers', brokerController.getPublicActiveBrokers);
router.post('/', enquiryLimiter, optionalAuth, enquiryValidator, enquiryController.createEnquiry);
router.get('/my', requireAuth, enquiryController.getMyEnquiries);
router.get('/:id', requireAuth, enquiryController.getEnquiryById);

module.exports = router;
