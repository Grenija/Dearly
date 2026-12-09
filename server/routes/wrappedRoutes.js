const express = require('express');
const wrappedController = require('../controllers/wrappedController');
const { protect } = require('../middleware/auth');

const router = express.Router();

router.use(protect);

router.get('/', wrappedController.getWrapped);
router.get('/export', wrappedController.exportWrappedPdf);

module.exports = router;
