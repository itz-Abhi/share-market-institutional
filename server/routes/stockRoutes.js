const express = require('express');
const router = express.Router();
const stockController = require('../controllers/stockController');

router.get('/', stockController.getAllStocks);
router.get('/indices', stockController.getIndices);
router.get('/derivatives', stockController.getDerivatives);
router.get('/option-chain/:symbol', stockController.getOptionChain);
router.get('/chart/:symbol', stockController.getSymbolChart);
router.get('/search', stockController.searchStocks);
router.get('/stream', stockController.streamLiveQuotes);
router.get('/logo/:symbol', stockController.getStockLogo);
router.get('/:id', stockController.getStockById);

module.exports = router;
