const express = require('express');
const { body } = require('express-validator');
const voiceNoteController = require('../controllers/voiceNoteController');
const { protect } = require('../middleware/auth');
const { uploadAudioOnly } = require('../middleware/upload');
const validate = require('../middleware/validate');

const router = express.Router();

router.use(protect);

router.get('/', voiceNoteController.getVoiceNotes);
router.post(
  '/',
  uploadAudioOnly.single('audio'),
  [body('title').trim().notEmpty().withMessage('Title is required'), validate],
  voiceNoteController.createVoiceNote
);
router.put('/:id', voiceNoteController.updateVoiceNote);
router.delete('/:id', voiceNoteController.deleteVoiceNote);

module.exports = router;
