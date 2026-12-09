const express = require('express');
const themeController = require('../controllers/themeController');
const { protect } = require('../middleware/auth');

const router = express.Router();

router.get('/', themeController.getThemes);
router.put('/preference', protect, themeController.updateThemePreference);

module.exports = router;
