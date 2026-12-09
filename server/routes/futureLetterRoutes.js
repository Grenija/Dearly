const express = require('express');
const { body } = require('express-validator');
const futureLetterController = require('../controllers/futureLetterController');
const { protect } = require('../middleware/auth');
const { uploadAnyMedia } = require('../middleware/upload');
const validate = require('../middleware/validate');

const router = express.Router();

router.use(protect);

router.get('/', futureLetterController.getFutureLetters);
router.post(
  '/',
  uploadAnyMedia.array('attachments', 5),
  [
    body('title').trim().notEmpty().withMessage('Letter title is required'),
    body('content').notEmpty().withMessage('Letter content is required'),
    validate,
  ],
  futureLetterController.createFutureLetter
);
router.post('/:id/open', futureLetterController.openFutureLetter);
router.get('/:id', futureLetterController.getFutureLetterById);
router.put('/:id', futureLetterController.updateFutureLetter);
router.delete('/:id', futureLetterController.deleteFutureLetter);

module.exports = router;
