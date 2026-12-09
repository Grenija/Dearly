const express = require('express');
const { body } = require('express-validator');
const recipientLetterController = require('../controllers/recipientLetterController');
const { protect, optionalAuth } = require('../middleware/auth');
const { uploadAnyMedia } = require('../middleware/upload');
const validate = require('../middleware/validate');

const router = express.Router();

router.get('/shared/:slug', optionalAuth, recipientLetterController.getSharedLetter);

router.use(protect);

router.get('/', recipientLetterController.getLetters);
router.post(
  '/',
  uploadAnyMedia.array('attachments', 6),
  [
    body('recipientName').trim().notEmpty().withMessage('Recipient name is required'),
    body('title').trim().notEmpty().withMessage('Letter title is required'),
    body('content').notEmpty().withMessage('Letter content is required'),
    validate,
  ],
  recipientLetterController.createLetter
);
router.get('/:id/export', recipientLetterController.exportLetterPdf);
router.put('/:id', recipientLetterController.updateLetter);
router.delete('/:id', recipientLetterController.deleteLetter);

module.exports = router;
