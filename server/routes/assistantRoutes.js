const path = require('path');
const express = require('express');
const multer = require('multer');
const lumiController = require('../controllers/lumiController');
const { protect, optionalAuth } = require('../middleware/auth');
const { AppError } = require('../utils/errors');

const router = express.Router();

const SAFE_AI_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'video/mp4',
  'video/quicktime',
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/wave',
  'audio/x-wav',
  'audio/webm',
  'audio/mp4',
  'audio/x-m4a',
  'audio/aac',
  'audio/m4a',
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/plain',
]);

const ALLOWED_EXTENSIONS = new Set([
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.mp4',
  '.mov',
  '.mp3',
  '.wav',
  '.m4a',
  '.webm',
  '.pdf',
  '.doc',
  '.docx',
  '.txt',
]);

const BLOCKED_EXTENSIONS = new Set([
  '.exe',
  '.bat',
  '.cmd',
  '.sh',
  '.msi',
  '.dll',
  '.js',
  '.mjs',
  '.cjs',
  '.html',
  '.htm',
  '.svg',
  '.php',
  '.ps1',
  '.vbs',
  '.jar',
]);

const uploadAiAttachment = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 25 * 1024 * 1024,
    files: 6,
  },
  fileFilter: (req, file, cb) => {
    const mime = String(file.mimetype || '').toLowerCase();
    const ext = path.extname(String(file.originalname || '')).toLowerCase();
    if (BLOCKED_EXTENSIONS.has(ext) || !ALLOWED_EXTENSIONS.has(ext) || !SAFE_AI_MIME_TYPES.has(mime)) {
      return cb(
        new AppError(
          `Unsupported or unsafe attachment (${file.originalname}). Allowed: JPG, JPEG, PNG, WEBP, MP4, MOV, MP3, WAV, M4A, PDF, DOC, DOCX, TXT.`,
          400
        ),
        false
      );
    }
    return cb(null, true);
  },
});

// Knowledge base discovery & help centre
router.get('/faqs', optionalAuth, lumiController.getFaqsAndContext);
router.get('/search', optionalAuth, lumiController.searchHelp);

// Authenticated Lumi companion chat, settings & attachment workflows
router.post('/chat', protect, lumiController.chatWithLumi);
router.get('/companion', protect, lumiController.getCompanionSettings);
router.patch('/companion', protect, lumiController.updateCompanionSettings);
router.post('/companion/preview', protect, lumiController.previewCompanionPersonality);

router.post(
  '/attachments',
  protect,
  uploadAiAttachment.fields([
    { name: 'file', maxCount: 1 },
    { name: 'files', maxCount: 6 },
  ]),
  lumiController.stageAiAttachment
);
router.delete('/attachments/:id', protect, lumiController.deleteStagedAttachment);

router.post('/actions/prepare', protect, lumiController.prepareAiAction);
router.post('/actions/confirm', protect, lumiController.confirmAiAction);
router.post('/actions/cancel', protect, lumiController.cancelAiAction);

router.get('/conversations', protect, lumiController.listConversations);
router.post('/conversations', protect, lumiController.startNewConversation);
router.get('/conversations/:id', protect, lumiController.getConversationById);
router.delete('/conversations/:id', protect, lumiController.deleteConversation);
router.delete('/conversations', protect, lumiController.clearConversations);

// Feedback & onboarding progress
router.post('/feedback', protect, lumiController.submitFeedback);
router.get('/onboarding', protect, lumiController.getOnboardingState);
router.post('/onboarding/step', protect, lumiController.updateOnboardingStep);
router.post('/onboarding/tip-dismiss', protect, lumiController.dismissContextualTip);
router.post('/onboarding/complete', protect, lumiController.completeOnboarding);

module.exports = router;
