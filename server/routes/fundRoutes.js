const express = require('express');
const router = express.Router();
const fundController = require('../controllers/fundController');
const { requireAuth } = require('../middleware/auth');
const { fundRequestValidator } = require('../validators/schemas');

router.use(requireAuth);

router.get('/my', fundController.getMyFundHistory);
router.post('/request', fundRequestValidator, fundController.createFundRequest);

module.exports = router;
