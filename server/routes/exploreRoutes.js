const express = require('express');
const exploreController = require('../controllers/exploreController');
const { protect } = require('../middleware/auth');

const router = express.Router();

router.use(protect);

router.get('/map', exploreController.getMemoryMap);
router.get('/time-machine', exploreController.getTimeMachine);
router.get('/birthday', exploreController.getBirthdayCountdown);

module.exports = router;
