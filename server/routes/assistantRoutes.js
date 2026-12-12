const express = require('express');
const multer = require('multer');
const assistantController = require('../controllers/assistantController');
const { protect, optionalAuth } = require('../middleware/auth');
const { AppError } = require('../utils/errors');

const router = express.Router();

const SAFE_AI_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
  'video/mp4',
  'video/webm',
  'video/quicktime',
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/wave',
  'audio/ogg',
  'audio/webm',
  'audio/mp4',
  'audio/x-m4a',
  'audio/aac',
]);

const uploadAiAttachment = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 25 * 1024 * 1024,
    files: 4,
  },
  fileFilter: (req, file, cb) => {
    const mime = String(file.mimetype || '').toLowerCase();
    const ext = String(file.originalname || '').toLowerCase().split('.').pop();
    const blockedExt = new Set(['exe', 'bat', 'cmd', 'sh', 'msi', 'dll', 'js', 'html', 'htm', 'svg', 'php', 'ps1']);
    if (!SAFE_AI_MIME_TYPES.has(mime) || blockedExt.has(ext)) {
      return cb(new AppError(`Unsupported or unsafe file attachment: ${file.originalname}`, 400), false);
    }
    return cb(null, true);
  },
});

// Public/optional-auth knowledge base discovery
router.get('/faqs', optionalAuth, assistantController.getFaqsAndContext);
router.get('/search', optionalAuth, assistantController.searchHelp);

// Authenticated Lumi companion chat, settings & attachment workflows
router.post('/chat', protect, assistantController.chatWithGuide);
router.get('/companion', protect, assistantController.getCompanionSettings);
router.patch('/companion', protect, assistantController.updateCompanionSettings);
router.post('/attachments', protect, uploadAiAttachment.single('file'), assistantController.stageAiAttachment);
router.delete('/attachments/:id', protect, assistantController.deleteStagedAttachment);
router.post('/actions/prepare', protect, assistantController.prepareAiAction);
router.post('/actions/confirm', protect, assistantController.confirmAiAction);

router.get('/conversations', protect, assistantController.listConversations);
router.post('/conversations', protect, assistantController.startNewConversation);
router.get('/conversations/:id', protect, assistantController.getConversationById);
router.delete('/conversations/:id', protect, assistantController.deleteConversation);
router.delete('/conversations', protect, assistantController.clearConversations);

// Feedback & onboarding progress
router.post('/feedback', protect, assistantController.submitFeedback);
router.get('/onboarding', protect, assistantController.getOnboardingState);
router.post('/onboarding/step', protect, assistantController.updateOnboardingStep);
router.post('/onboarding/tip-dismiss', protect, assistantController.dismissContextualTip);
router.post('/onboarding/complete', protect, assistantController.completeOnboarding);

module.exports = router;
