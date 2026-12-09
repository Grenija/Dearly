const express = require('express');
const recapController = require('../controllers/recapController');
const { protect } = require('../middleware/auth');

const router = express.Router();

router.use(protect);

router.get('/monthly', recapController.getMonthlyRecap);
router.get('/yearly', recapController.getYearlyRecap);
router.get('/export', recapController.exportRecapPdf);
router.post('/generate', recapController.generateRecap);
router.put('/monthly/:id', recapController.updateMonthlyRecap);
router.put('/yearly/:id', recapController.updateYearlyRecap);

module.exports = router;
