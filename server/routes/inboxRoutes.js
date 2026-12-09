const express = require('express');
const inboxController = require('../controllers/inboxController');
const { protect } = require('../middleware/auth');
const { uploadImageOnly, uploadAudioOnly, uploadAnyMedia } = require('../middleware/upload');

const router = express.Router();

router.use(protect);

router.get('/', inboxController.getInbox);

router.post('/letters', uploadImageOnly.array('photos', 5), inboxController.sendUserLetter);
router.get('/letters/sent', inboxController.getSentLetters);
router.patch('/letters/:id/state', inboxController.updateLetterInboxState);

router.get('/birthdays/upcoming', inboxController.getUpcomingBirthdays);

router.post('/voice-notes', uploadAudioOnly.single('audio'), inboxController.sendVoiceNoteToUser);
router.patch('/voice-notes/:id/state', inboxController.updateVoiceNoteInboxState);

router.post('/capsules', uploadAnyMedia.array('attachments', 8), inboxController.createMemoryCapsule);
router.get('/capsules', inboxController.listMemoryCapsules);
router.get('/capsules/:id', inboxController.getMemoryCapsuleById);
router.post('/capsules/:id/open', inboxController.openMemoryCapsule);
router.patch('/capsules/:id/archive', inboxController.archiveMemoryCapsule);
router.delete('/capsules/:id', inboxController.deleteOrCancelMemoryCapsule);

module.exports = router;
