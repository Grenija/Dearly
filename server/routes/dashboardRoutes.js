const express = require('express');
const dashboardController = require('../controllers/dashboardController');
const onThisDayController = require('../controllers/onThisDayController');
const { protect } = require('../middleware/auth');

const router = express.Router();

router.use(protect);

router.get('/dashboard', dashboardController.getDashboardSummary);
router.get('/calendar', dashboardController.getCalendarData);
router.get('/search', dashboardController.globalSearch);
router.get('/on-this-day', onThisDayController.getOnThisDay);

module.exports = router;
