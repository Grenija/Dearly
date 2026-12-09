const express = require('express');
const profileController = require('../controllers/profileController');
const { protect, optionalAuth } = require('../middleware/auth');
const { uploadImageOnly } = require('../middleware/upload');

const router = express.Router();

router.get('/me/feature-items', protect, profileController.getSelectableFeatureItems);
router.post('/me/preview', protect, profileController.previewMyProfile);
router.put('/me/customise', protect, profileController.updateCustomProfile);
router.post('/me/cover', protect, uploadImageOnly.single('cover'), profileController.uploadCoverPhoto);
router.post('/me/reset-layout', protect, profileController.resetProfileLayout);

router.get('/:username', optionalAuth, profileController.getProfileByUsername);

module.exports = router;
