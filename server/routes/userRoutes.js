const express = require('express');
const router = express.Router();
const userController = require('../controllers/userController');
const adminOpsController = require('../controllers/adminOpsController');
const { requireAuth } = require('../middleware/auth');

router.get('/profile', requireAuth, userController.getProfile);
router.put('/profile', requireAuth, userController.updateProfile);
router.post('/profile/avatar', requireAuth, userController.uploadAvatar);
router.get('/avatar/:filename', userController.getAvatar);
router.put('/change-password', requireAuth, userController.changePassword);
router.get('/portal-feed', requireAuth, adminOpsController.getClientPortalFeed);

module.exports = router;
