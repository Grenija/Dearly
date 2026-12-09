const express = require('express');
const yearbookController = require('../controllers/yearbookController');
const { protect } = require('../middleware/auth');
const { uploadImageOnly } = require('../middleware/upload');

const router = express.Router();

router.use(protect);

router.get('/', yearbookController.getYearbooks);
router.post('/generate', yearbookController.generateYearbook);
router.get('/:id', yearbookController.getYearbookById);
router.put('/:id', uploadImageOnly.single('cover'), yearbookController.updateYearbook);
router.delete('/:id', yearbookController.deleteYearbook);
router.get('/:id/export', yearbookController.exportYearbookPdf);

module.exports = router;
