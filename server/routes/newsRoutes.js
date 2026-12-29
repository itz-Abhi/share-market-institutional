const express = require('express');
const router = express.Router();
const newsController = require('../controllers/newsController');

router.get('/', newsController.getNewsArticles);
router.get('/announcements', newsController.getAnnouncements);

module.exports = router;
