const express = require('express');
const router = express.Router();
const tradeController = require('../controllers/tradeController');
const { requireAuth } = require('../middleware/auth');

router.use(requireAuth);

router.get('/my', tradeController.getMyTrades);

module.exports = router;
