const express = require('express');
const assistantController = require('../controllers/assistantController');
const { protect, optionalAuth } = require('../middleware/auth');

const router = express.Router();

// Public/optional-auth knowledge base discovery
router.get('/faqs', optionalAuth, assistantController.getFaqsAndContext);
router.get('/search', optionalAuth, assistantController.searchHelp);

// Authenticated Dearly Guide chat & persisted history
router.post('/chat', protect, assistantController.chatWithGuide);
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
