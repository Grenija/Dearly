const express = require('express');
const storageController = require('../controllers/storageController');
const { protect } = require('../middleware/auth');

const router = express.Router();

router.use(protect);

router.get('/', storageController.getStorageSummary);
router.post('/restore', storageController.restoreItem);
router.delete('/permanent', storageController.permanentlyDeleteItem);
router.post('/purge-expired', storageController.purgeExpired);
router.get('/export/:kind', storageController.exportByKind);

module.exports = router;
