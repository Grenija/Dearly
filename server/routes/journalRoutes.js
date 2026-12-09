const express = require('express');
const { body } = require('express-validator');
const journalController = require('../controllers/journalController');
const { protect } = require('../middleware/auth');
const { uploadAnyMedia } = require('../middleware/upload');
const validate = require('../middleware/validate');

const router = express.Router();

router.use(protect);

router.get('/', journalController.getEntries);
router.post('/pin', journalController.setJournalPin);
router.post(
  '/',
  uploadAnyMedia.array('attachments', 10),
  [body('title').trim().notEmpty().withMessage('Entry title is required'), validate],
  journalController.createEntry
);
router.get('/:id', journalController.getEntryById);
router.post('/:id/unlock', journalController.unlockEntryWithPin);
router.put('/:id', uploadAnyMedia.array('attachments', 10), journalController.updateEntry);
router.patch('/:id/favorite', journalController.toggleFavorite);
router.delete('/:id', journalController.deleteEntry);

module.exports = router;
