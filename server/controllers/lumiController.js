const mongoose = require('mongoose');
const User = require('../models/User');
const GuideConversation = require('../models/GuideConversation');
const GuideFeedback = require('../models/GuideFeedback');
const GuideStagingUpload = require('../models/GuideStagingUpload');
const JournalEntry = require('../models/JournalEntry');
const Memory = require('../models/Memory');
const FaqItem = require('../models/FaqItem');
const { getSettingsMap } = require('../models/SystemSetting');
const { AppError, asyncHandler } = require('../utils/errors');
const { signMediaFieldsDeep } = require('../utils/privacy');
const {
  FEATURE_EXPLORER_GROUPS,
  GUIDE_TUTORIALS,
  FAQ_CATEGORIES,
  TROUBLESHOOTING_FLOWS,
  SUGGESTED_STARTER_PROMPTS,
  ONBOARDING_STEPS,
  getContextualSuggestion,
  searchKnowledgeBase,
  findTutorialById,
} = require('../utils/dearlyKnowledgeBase');
const { LUMI_PERSONALITIES } = require('../services/lumi/lumiPersonalities');
const {
  ensureCompanionPreferences,
  updateCompanionPreferences,
  previewPersonality,
} = require('../services/lumi/lumiCompanionService');
const {
  stageUploadedAttachments,
  removeUnconsumedAttachment,
} = require('../services/lumi/lumiAttachmentService');
const {
  prepareActionPreview,
  confirmAndExecuteAction,
  cancelPendingAction,
} = require('../services/lumi/lumiActionService');
const { hasConfiguredProvider, generateLumiReply } = require('../services/lumi/lumiAiProvider');

async function buildOnboardingPayload(user) {
  const [journalCount, memoryCount] = await Promise.all([
    JournalEntry.countDocuments({ owner: user._id, deletedAt: null }),
    Memory.countDocuments({ owner: user._id, deletedAt: null }),
  ]);

  const progress = user.onboardingProgress || {};
  const completedSet = new Set(Array.isArray(progress.completedSteps) ? progress.completedSteps : []);
  const skippedSet = new Set(Array.isArray(progress.skippedSteps) ? progress.skippedSteps : []);

  if (user.avatarUrl) completedSet.add('avatar');
  if (user.bio && user.bio.trim().length > 0) completedSet.add('bio');
  if (user.preferences?.theme && user.preferences.theme !== 'blush-pink') completedSet.add('theme');
  if (journalCount > 0) completedSet.add('journal');
  if (memoryCount > 0) completedSet.add('memory');

  const steps = ONBOARDING_STEPS.map((s) => ({
    ...s,
    completed: completedSet.has(s.id),
    skipped: !completedSet.has(s.id) && skippedSet.has(s.id),
  }));

  const completedCount = steps.filter((s) => s.completed).length;

  return {
    steps,
    completedCount,
    totalCount: ONBOARDING_STEPS.length,
    dismissedPermanent: Boolean(progress.dismissedPermanent),
    dismissedTips: Array.isArray(progress.dismissedTips) ? progress.dismissedTips : [],
    hasSeenOnboarding: Boolean(user.hasSeenOnboarding),
  };
}

exports.getFaqsAndContext = asyncHandler(async (req, res) => {
  const currentPage = String(req.query.page || '/app');
  const contextual = getContextualSuggestion(currentPage);

  const [settings, dbFaqCount, publishedDbFaqs, onboarding, lumi] = await Promise.all([
    getSettingsMap(),
    FaqItem.countDocuments({}),
    FaqItem.find({ published: true }).sort({ category: 1, order: 1, createdAt: 1 }).lean(),
    req.user ? buildOnboardingPayload(req.user) : Promise.resolve(null),
    req.user ? ensureCompanionPreferences(req.user._id, req.user) : Promise.resolve(null),
  ]);

  let categories = FAQ_CATEGORIES;
  if (dbFaqCount > 0) {
    const grouped = new Map();
    for (const item of publishedDbFaqs) {
      if (!grouped.has(item.category)) grouped.set(item.category, []);
      grouped.get(item.category).push({
        q: item.question,
        a: item.answer,
        steps: item.steps || [],
        actions: item.relatedRoute ? [{ label: item.relatedFeature || 'Open Page', type: 'navigate', target: item.relatedRoute }] : [],
        related: [],
      });
    }
    categories = Array.from(grouped.entries()).map(([category, items]) => ({ category, items }));
  }

  res.json({
    success: true,
    assistantName: 'Lumi',
    companionName: 'Lumi',
    lumi,
    personalities: Object.values(LUMI_PERSONALITIES),
    aiAssistantEnabled: settings.aiAssistantEnabled !== false,
    welcomeMessage: settings.aiWelcomeMessage,
    aiProviderConfigured: hasConfiguredProvider(),
    categories,
    explorerGroups: FEATURE_EXPLORER_GROUPS,
    tutorials: GUIDE_TUTORIALS,
    troubleshooting: TROUBLESHOOTING_FLOWS,
    starterPrompts: SUGGESTED_STARTER_PROMPTS,
    onboardingSteps: ONBOARDING_STEPS,
    contextual,
    onboarding,
  });
});

exports.searchHelp = asyncHandler(async (req, res) => {
  const q = String(req.query.q || '').trim().slice(0, 120);
  const results = q
    ? searchKnowledgeBase(q)
    : {
        faqs: FAQ_CATEGORIES.flatMap((c) => c.items.slice(0, 2).map((item) => ({ ...item, category: c.category }))),
        features: FEATURE_EXPLORER_GROUPS.flatMap((g) => g.features.slice(0, 2).map((f) => ({ ...f, category: g.category }))),
        tutorials: GUIDE_TUTORIALS.slice(0, 6),
        troubleshooting: TROUBLESHOOTING_FLOWS.slice(0, 4),
      };

  res.json({
    success: true,
    query: q,
    results,
  });
});

exports.getCompanionSettings = asyncHandler(async (req, res) => {
  const lumi = await ensureCompanionPreferences(req.user._id, req.user);
  res.json({
    success: true,
    name: 'Lumi',
    aiProviderConfigured: hasConfiguredProvider(),
    lumi,
    personalities: Object.values(LUMI_PERSONALITIES),
  });
});

exports.updateCompanionSettings = asyncHandler(async (req, res) => {
  try {
    const result = await updateCompanionPreferences(req.user._id, req.body || {});
    res.json({
      success: true,
      message: 'Lumi companion preferences saved ♡',
      ...result,
    });
  } catch (err) {
    if (err.statusCode === 400) {
      throw new AppError(err.message, 400);
    }
    throw err;
  }
});

exports.previewCompanionPersonality = asyncHandler(async (req, res) => {
  const { personality } = req.body || {};
  const preview = previewPersonality(personality);
  if (!preview) {
    throw new AppError('Unknown Lumi personality option.', 400);
  }
  res.json({ success: true, preview });
});

exports.chatWithLumi = asyncHandler(async (req, res) => {
  const settings = await getSettingsMap();
  if (settings.aiAssistantEnabled === false) {
    throw new AppError('Lumi is currently paused by the platform administrator.', 503);
  }

  const rawMessage = String(req.body.message || '').trim();
  const currentPage = String(req.body.currentPage || '/app').slice(0, 120);
  const conversationId = req.body.conversationId ? String(req.body.conversationId) : null;
  const clientHistory = Array.isArray(req.body.history) ? req.body.history : [];
  const requestedAttachmentIds = Array.isArray(req.body.attachmentIds)
    ? req.body.attachmentIds.filter((id) => mongoose.Types.ObjectId.isValid(id))
    : [];

  if (!rawMessage && requestedAttachmentIds.length === 0) {
    throw new AppError('Please type a message or attach a file for Lumi.', 400);
  }

  const maxLen = Math.max(600, Number(settings.aiMaxResponseLength) || 600);
  if (rawMessage.length > maxLen) {
    throw new AppError(`Please keep messages under ${maxLen} characters.`, 400);
  }

  const lumiConfig = await ensureCompanionPreferences(req.user._id, req.user);
  const shouldSaveHistory = req.user.preferences?.saveGuideHistory !== false;

  let conversation = null;
  if (conversationId) {
    if (!mongoose.Types.ObjectId.isValid(conversationId)) {
      throw new AppError('Conversation not found.', 404);
    }
    conversation = await GuideConversation.findOne({
      _id: conversationId,
      user: req.user._id,
      deletedAt: null,
    });
    if (!conversation) {
      throw new AppError('Conversation not found.', 404);
    }
  }

  // Verify ownership of attached files (either newly uploaded or carried on pendingAction)
  let attachedDocs = [];
  if (requestedAttachmentIds.length > 0) {
    attachedDocs = await GuideStagingUpload.find({
      _id: { $in: requestedAttachmentIds },
      owner: req.user._id,
      consumedAt: null,
    }).lean();
    if (attachedDocs.length !== requestedAttachmentIds.length) {
      throw new AppError('One or more attached files could not be accessed.', 403);
    }
  } else if (
    conversation?.pendingAction?.status &&
    ['awaiting_details', 'awaiting_confirmation'].includes(conversation.pendingAction.status) &&
    Array.isArray(conversation.pendingAction.attachmentIds) &&
    conversation.pendingAction.attachmentIds.length > 0
  ) {
    attachedDocs = await GuideStagingUpload.find({
      _id: { $in: conversation.pendingAction.attachmentIds },
      owner: req.user._id,
      consumedAt: null,
    }).lean();
  }

  const effectiveMessage = rawMessage || `I attached ${attachedDocs.length} file(s) and want to save them.`;
  const effectiveLastTopic = conversation?.lastTopic || String(req.body.lastTopic || '');
  const effectiveHistory = conversation
    ? conversation.messages.slice(-8).map((m) => ({ role: m.role, content: m.content }))
    : clientHistory;

  const reply = await generateLumiReply({
    message: effectiveMessage,
    currentPage,
    history: effectiveHistory,
    personality: lumiConfig.personality,
    lastTopic: effectiveLastTopic,
    lastContext: String(req.body.lastContext || ''),
    attachments: attachedDocs,
    pendingAction: conversation?.pendingAction || null,
    allowExternalMediaAnalysis: Boolean(
      req.body.analyzeAttachments && lumiConfig.externalAttachmentAnalysisConsent
    ),
  });

  // If intent + destination is already clear (including follow-ups with attached photos), prepare preview cleanly
  let preparedAction = null;
  if (reply.workflowIntent?.isSaveIntent && reply.workflowIntent?.destination) {
    preparedAction = await prepareActionPreview({
      user: req.user,
      destination: reply.workflowIntent.destination,
      message: rawMessage,
      attachmentIds: attachedDocs.map((a) => String(a._id)),
      draft: {
        newAlbumTitle: reply.workflowIntent.albumTitle || '',
        title: reply.workflowIntent.albumTitle || '',
      },
      conversationId: conversation ? conversation._id : null,
    }).catch(() => null);
  }

  const actions = Array.isArray(reply.actions) ? reply.actions : [];
  const suggestions = Array.isArray(reply.suggestions) ? reply.suggestions : [];
  const tutorial = reply.tutorial || null;
  const contextTopic = reply.contextTopic || '';

  const matchedRoutes = actions
    .filter((a) => a.type === 'navigate' && a.target)
    .map((a) => ({ label: a.label, to: a.target }));

  const userAttachmentsPayload = signMediaFieldsDeep(attachedDocs, req.user._id).map((a) => ({
    stagingId: a._id,
    originalName: a.originalName,
    mediaType: a.mediaType,
    mimeType: a.mimeType,
    sizeBytes: a.sizeBytes,
    url: a.url,
  }));

  let savedAssistantMessage = {
    role: 'assistant',
    content: reply.answer,
    expression: reply.expression || 'happy',
    personality: lumiConfig.personality,
    provider: reply.provider || 'lumi',
    actions,
    suggestions,
    tutorialId: tutorial ? tutorial.id : null,
    contextTopic,
    feedback: null,
    timestamp: new Date(),
  };

  if (shouldSaveHistory) {
    const pendingStateUpdate =
      reply.workflowIntent?.isSaveIntent && !preparedAction && attachedDocs.length > 0
        ? {
            destination: reply.workflowIntent.destination || '',
            attachmentIds: attachedDocs.map((a) => a._id),
            draft: conversation?.pendingAction?.draft || null,
            status: 'awaiting_details',
            updatedAt: new Date(),
          }
        : undefined;

    if (!conversation) {
      conversation = await GuideConversation.create({
        user: req.user._id,
        title: effectiveMessage.length > 56 ? `${effectiveMessage.slice(0, 56)}…` : effectiveMessage,
        lastTopic: contextTopic,
        lastRoute: currentPage,
        ...(pendingStateUpdate ? { pendingAction: pendingStateUpdate } : {}),
        messages: [
          {
            role: 'user',
            content: effectiveMessage,
            attachments: userAttachmentsPayload,
            timestamp: new Date(),
          },
          savedAssistantMessage,
        ],
      });
    } else {
      if (!conversation.title || conversation.title === 'Lumi Conversation' || conversation.title === 'New Dearly Guide Chat') {
        conversation.title = effectiveMessage.length > 56 ? `${effectiveMessage.slice(0, 56)}…` : effectiveMessage;
      }
      conversation.lastTopic = contextTopic;
      conversation.lastRoute = currentPage;
      if (pendingStateUpdate) {
        conversation.pendingAction = pendingStateUpdate;
      }
      conversation.messages.push(
        {
          role: 'user',
          content: effectiveMessage,
          attachments: userAttachmentsPayload,
          timestamp: new Date(),
        },
        savedAssistantMessage
      );
      if (conversation.messages.length > 100) {
        conversation.messages = conversation.messages.slice(-100);
      }
      await conversation.save();
    }
    const lastMsg = conversation.messages[conversation.messages.length - 1];
    savedAssistantMessage = lastMsg.toObject ? lastMsg.toObject() : lastMsg;
  }

  res.json({
    success: true,
    conversationId: conversation ? conversation._id : null,
    conversationTitle: conversation ? conversation.title : null,
    messageId: savedAssistantMessage._id || null,
    savedToHistory: shouldSaveHistory,
    message: savedAssistantMessage,
    answer: reply.answer,
    provider: reply.provider,
    providerUnconfigured: Boolean(reply.providerUnconfigured),
    actions,
    suggestions,
    tutorial,
    contextTopic,
    matchedRoutes,
    relatedPrompts: suggestions,
    expression: reply.expression || 'happy',
    lumi: lumiConfig,
    preparedAction,
  });
});

exports.stageAiAttachment = asyncHandler(async (req, res) => {
  const uploadedFiles = [];
  if (req.file) uploadedFiles.push(req.file);
  if (Array.isArray(req.files)) uploadedFiles.push(...req.files);
  else if (req.files && typeof req.files === 'object') {
    Object.values(req.files).forEach((arr) => {
      if (Array.isArray(arr)) uploadedFiles.push(...arr);
    });
  }

  const stagedDocs = await stageUploadedAttachments(req.user._id, uploadedFiles);
  res.status(201).json({
    success: true,
    attachment: stagedDocs[0] || null,
    attachments: stagedDocs,
  });
});

exports.deleteStagedAttachment = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError('Attachment not found.', 404);
  }
  await removeUnconsumedAttachment(req.user._id, id);
  res.json({ success: true, message: 'Attachment removed cleanly.' });
});

exports.prepareAiAction = asyncHandler(async (req, res) => {
  const { destination = '', message = '', attachmentIds = [], draft = {}, conversationId = null } = req.body || {};
  const result = await prepareActionPreview({
    user: req.user,
    destination,
    message,
    attachmentIds,
    draft,
    conversationId,
  });
  res.json({ success: true, ...result });
});

exports.confirmAiAction = asyncHandler(async (req, res) => {
  const { confirmed, destination, attachmentIds = [], data = {}, conversationId = null } = req.body || {};
  const result = await confirmAndExecuteAction({
    user: req.user,
    confirmed,
    destination,
    attachmentIds,
    data,
    conversationId,
  });
  res.status(result.alreadySaved ? 200 : 201).json({
    success: true,
    ...result,
  });
});

exports.cancelAiAction = asyncHandler(async (req, res) => {
  const { conversationId = null, attachmentIds = [] } = req.body || {};
  const result = await cancelPendingAction({
    user: req.user,
    conversationId,
    attachmentIds,
  });
  res.json({ success: true, ...result, message: 'Action cancelled and temporary attachments cleaned up.' });
});

exports.listConversations = asyncHandler(async (req, res) => {
  const docs = await GuideConversation.find({
    user: req.user._id,
    deletedAt: null,
  })
    .sort({ updatedAt: -1 })
    .limit(25)
    .select('title lastTopic lastRoute messages pendingAction updatedAt createdAt');

  const conversations = docs.map((c) => {
    const lastMsg = c.messages[c.messages.length - 1];
    return {
      _id: c._id,
      title: c.title,
      lastTopic: c.lastTopic,
      lastRoute: c.lastRoute,
      messageCount: c.messages.length,
      preview: lastMsg ? String(lastMsg.content || '').slice(0, 90) : '',
      hasPendingAction: Boolean(
        c.pendingAction?.status && ['awaiting_details', 'awaiting_confirmation'].includes(c.pendingAction.status)
      ),
      updatedAt: c.updatedAt,
      createdAt: c.createdAt,
    };
  });

  res.json({
    success: true,
    saveGuideHistory: req.user.preferences?.saveGuideHistory !== false,
    conversations,
  });
});

exports.startNewConversation = asyncHandler(async (req, res) => {
  const shouldSave = req.user.preferences?.saveGuideHistory !== false;
  if (!shouldSave) {
    return res.status(201).json({
      success: true,
      savedToHistory: false,
      conversation: null,
    });
  }

  const conv = await GuideConversation.create({
    user: req.user._id,
    title: 'Lumi Conversation',
    lastTopic: '',
    lastRoute: String(req.body.currentPage || '/app').slice(0, 120),
    messages: [],
  });

  res.status(201).json({
    success: true,
    savedToHistory: true,
    conversation: conv,
  });
});

exports.getConversationById = asyncHandler(async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    throw new AppError('Conversation not found.', 404);
  }
  const conversation = await GuideConversation.findOne({
    _id: req.params.id,
    user: req.user._id,
    deletedAt: null,
  });
  if (!conversation) {
    throw new AppError('Conversation not found.', 404);
  }

  const enrichedMessages = conversation.messages.map((m) => {
    const obj = m.toObject ? m.toObject() : m;
    return {
      ...obj,
      tutorial: obj.tutorialId ? findTutorialById(obj.tutorialId) : null,
    };
  });

  res.json({
    success: true,
    conversation: {
      _id: conversation._id,
      title: conversation.title,
      lastTopic: conversation.lastTopic,
      lastRoute: conversation.lastRoute,
      pendingAction: conversation.pendingAction || null,
      messages: enrichedMessages,
      updatedAt: conversation.updatedAt,
    },
  });
});

exports.deleteConversation = asyncHandler(async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    throw new AppError('Conversation not found.', 404);
  }
  const conv = await GuideConversation.findOneAndUpdate(
    { _id: req.params.id, user: req.user._id, deletedAt: null },
    { $set: { deletedAt: new Date() } },
    { new: true }
  );
  if (!conv) {
    throw new AppError('Conversation not found.', 404);
  }
  res.json({ success: true, message: 'Conversation deleted.' });
});

exports.clearConversations = asyncHandler(async (req, res) => {
  await GuideConversation.updateMany(
    { user: req.user._id, deletedAt: null },
    { $set: { deletedAt: new Date() } }
  );
  res.json({ success: true, message: 'Lumi chat history cleared.' });
});

exports.submitFeedback = asyncHandler(async (req, res) => {
  const { conversationId, messageId, rating, comment, promptContext } = req.body || {};
  if (!['helpful', 'unhelpful', 'report', 'suggestion'].includes(rating)) {
    throw new AppError('Invalid feedback type.', 400);
  }

  const feedbackDoc = await GuideFeedback.create({
    user: req.user._id,
    conversationId: mongoose.Types.ObjectId.isValid(conversationId) ? conversationId : null,
    messageId: String(messageId || '').slice(0, 80),
    rating,
    comment: String(comment || '').trim().slice(0, 800),
    promptContext: String(promptContext || '').trim().slice(0, 400),
  });

  if (
    mongoose.Types.ObjectId.isValid(conversationId) &&
    messageId &&
    ['helpful', 'unhelpful'].includes(rating)
  ) {
    await GuideConversation.updateOne(
      { _id: conversationId, user: req.user._id, 'messages._id': messageId },
      { $set: { 'messages.$.feedback': rating } }
    ).catch(() => null);
  }

  res.status(201).json({
    success: true,
    message: 'Thank you for helping improve Lumi ♡',
    feedback: feedbackDoc,
  });
});

exports.getOnboardingState = asyncHandler(async (req, res) => {
  const [onboarding, lumi] = await Promise.all([
    buildOnboardingPayload(req.user),
    ensureCompanionPreferences(req.user._id, req.user),
  ]);
  res.json({
    success: true,
    onboarding,
    lumi,
  });
});

exports.updateOnboardingStep = asyncHandler(async (req, res) => {
  const { stepId, action } = req.body || {};
  const validStepIds = new Set(ONBOARDING_STEPS.map((s) => s.id));

  if (action === 'dismiss_permanent') {
    await User.findByIdAndUpdate(req.user._id, {
      $set: { hasSeenOnboarding: true, 'onboardingProgress.dismissedPermanent': true },
    });
  } else if (action === 'reopen') {
    await User.findByIdAndUpdate(req.user._id, {
      $set: { 'onboardingProgress.dismissedPermanent': false },
    });
  } else if (action === 'reset') {
    await User.findByIdAndUpdate(req.user._id, {
      $set: {
        hasSeenOnboarding: false,
        'onboardingProgress.completedSteps': [],
        'onboardingProgress.skippedSteps': [],
        'onboardingProgress.dismissedPermanent': false,
      },
    });
  } else if (stepId && validStepIds.has(stepId)) {
    if (action === 'complete') {
      await User.findByIdAndUpdate(req.user._id, {
        $addToSet: { 'onboardingProgress.completedSteps': stepId },
        $pull: { 'onboardingProgress.skippedSteps': stepId },
      });
    } else if (action === 'skip') {
      await User.findByIdAndUpdate(req.user._id, {
        $addToSet: { 'onboardingProgress.skippedSteps': stepId },
      });
    } else {
      throw new AppError('Invalid onboarding action.', 400);
    }
  } else {
    throw new AppError('Invalid onboarding step or action.', 400);
  }

  const freshUser = await User.findById(req.user._id);
  const onboarding = await buildOnboardingPayload(freshUser);

  res.json({
    success: true,
    user: freshUser.toSafeJSON(),
    onboarding,
  });
});

exports.dismissContextualTip = asyncHandler(async (req, res) => {
  const tipKey = String(req.body?.tipKey || '').trim().slice(0, 64);
  if (!tipKey) {
    throw new AppError('Missing tip key.', 400);
  }

  const user = await User.findByIdAndUpdate(
    req.user._id,
    { $addToSet: { 'onboardingProgress.dismissedTips': tipKey } },
    { new: true }
  );
  if (!user) throw new AppError('Account not found.', 404);

  res.json({
    success: true,
    dismissedTips: user.onboardingProgress?.dismissedTips || [],
    user: user.toSafeJSON(),
  });
});

exports.completeOnboarding = asyncHandler(async (req, res) => {
  const updates = { hasSeenOnboarding: true };
  if (req.body?.dismissPermanent) {
    updates['onboardingProgress.dismissedPermanent'] = true;
  }

  const user = await User.findByIdAndUpdate(
    req.user._id,
    { $set: updates },
    { new: true }
  );
  if (!user) throw new AppError('Account not found.', 404);

  const [onboarding, lumi] = await Promise.all([
    buildOnboardingPayload(user),
    ensureCompanionPreferences(user._id, user),
  ]);
  res.json({
    success: true,
    user: user.toSafeJSON(),
    onboarding,
    lumi,
  });
});
