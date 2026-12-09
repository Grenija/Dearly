const express = require('express');
const privacyController = require('../controllers/privacyController');
const { protect, optionalAuth } = require('../middleware/auth');

const router = express.Router();

router.get('/overview', protect, privacyController.getPrivacyOverview);
router.put('/account', protect, privacyController.updateAccountPrivacy);
router.put('/item', protect, privacyController.updateItemPrivacy);
router.get('/item-view', optionalAuth, privacyController.getAuthorizedItem);

module.exports = router;
