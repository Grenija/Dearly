const mongoose = require('mongoose');
const User = require('../models/User');
const GuideConversation = require('../models/GuideConversation');
const GuideFeedback = require('../models/GuideFeedback');
const JournalEntry = require('../models/JournalEntry');
const Memory = require('../models/Memory');
const FaqItem = require('../models/FaqItem');
const { getSettingsMap } = require('../models/SystemSetting');
const { AppError, asyncHandler } = require('../utils/errors');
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
  answerFromKnowledgeBase,
  buildSystemPrompt,
} = require('../utils/dearlyKnowledgeBase');

async function callExternalAiProvider({ message, currentPage, history = [], kbHint = '' }) {
  const safeContextNote = kbHint
    ? `\n\nMatched verified Dearly Help guidance (stay consistent with these exact routes and facts):\n${kbHint.slice(0, 900)}`
    : '';
  const systemPrompt = `${buildSystemPrompt()}\n\nCurrent page viewed by user (non-sensitive route only): ${currentPage || '/app'}${safeContextNote}`;

  const trimmedHistory = (Array.isArray(history) ? history : [])
    .slice(-6)
    .filter((m) => m && ['user', 'assistant'].includes(m.role) && typeof m.content === 'string')
    .map((m) => ({ role: m.role, content: m.content.slice(0, 600) }));

  if (process.env.OPENAI_API_KEY) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    try {
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
        },
        body: JSON.stringify({
          model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
          temperature: 0.4,
          max_tokens: 450,
          messages: [
            { role: 'system', content: systemPrompt },
            ...trimmedHistory,
            { role: 'user', content: message },
          ],
        }),
      });
      if (!res.ok) {
        throw new AppError('Dearly Guide AI service returned an error. Please retry in a moment.', 502);
      }
      const data = await res.json();
      const text = data.choices?.[0]?.message?.content?.trim();
      if (!text) throw new AppError('AI response was empty.', 502);
      return { answer: text, provider: 'openai' };
    } finally {
      clearTimeout(timer);
    }
  }

  if (process.env.GEMINI_API_KEY) {
    const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    try {
      const contents = [
        ...trimmedHistory.map((m) => ({
          role: m.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: m.content }],
        })),
        { role: 'user', parts: [{ text: message }] },
      ];
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(process.env.GEMINI_API_KEY)}`,
        {
          method: 'POST',
          signal: controller.signal,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemPrompt }] },
            contents,
            generationConfig: { temperature: 0.4, maxOutputTokens: 450 },
          }),
        }
      );
      if (!res.ok) {
        throw new AppError('Dearly Guide AI service returned an error. Please retry.', 502);
      }
      const data = await res.json();
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
      if (!text) throw new AppError('AI response was empty.', 502);
      return { answer: text, provider: 'gemini' };
    } finally {
      clearTimeout(timer);
    }
  }

  return null;
}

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

  const [settings, dbFaqCount, publishedDbFaqs, onboarding] = await Promise.all([
    getSettingsMap(),
    FaqItem.countDocuments({}),
    FaqItem.find({ published: true }).sort({ category: 1, order: 1, createdAt: 1 }).lean(),
    req.user ? buildOnboardingPayload(req.user) : Promise.resolve(null),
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
    assistantName: 'Dearly Guide',
    aiAssistantEnabled: settings.aiAssistantEnabled !== false,
    welcomeMessage: settings.aiWelcomeMessage,
    aiProviderConfigured: Boolean(process.env.OPENAI_API_KEY || process.env.GEMINI_API_KEY),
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
  const results = q ? searchKnowledgeBase(q) : {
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

exports.chatWithGuide = asyncHandler(async (req, res) => {
  const settings = await getSettingsMap();
  if (settings.aiAssistantEnabled === false) {
    throw new AppError('Dearly Guide is currently paused by the platform administrator.', 503);
  }

  const rawMessage = String(req.body.message || '').trim();
  const currentPage = String(req.body.currentPage || '/app').slice(0, 120);
  const conversationId = req.body.conversationId ? String(req.body.conversationId) : null;
  const clientHistory = Array.isArray(req.body.history) ? req.body.history : [];

  if (!rawMessage) {
    throw new AppError('Please type a question for Dearly Guide.', 400);
  }
  const maxLen = Number(settings.aiMaxResponseLength) || 600;
  if (rawMessage.length > Math.max(600, maxLen)) {
    throw new AppError('Please keep questions under 600 characters.', 400);
  }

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

  const effectiveLastTopic = conversation?.lastTopic || String(req.body.lastTopic || '');
  const effectiveHistory = conversation
    ? conversation.messages.slice(-6).map((m) => ({ role: m.role, content: m.content }))
    : clientHistory;

  const kbMatch = answerFromKnowledgeBase(rawMessage, {
    currentPage,
    lastTopic: effectiveLastTopic,
    lastContext: String(req.body.lastContext || ''),
  });

  let finalAnswer = kbMatch.answer;
  let provider = 'dearly-kb';

  if (process.env.OPENAI_API_KEY || process.env.GEMINI_API_KEY) {
    try {
      const aiResult = await callExternalAiProvider({
        message: rawMessage,
        currentPage,
        history: effectiveHistory,
        kbHint: kbMatch.answer,
      });
      if (aiResult) {
        finalAnswer = aiResult.answer;
        provider = aiResult.provider;
      }
    } catch (err) {
      if (err instanceof AppError) throw err;
      throw new AppError('Dearly Guide is temporarily unavailable. Please retry.', 503);
    }
  }

  const actions = Array.isArray(kbMatch.actions) ? kbMatch.actions : [];
  const suggestions = Array.isArray(kbMatch.suggestions) ? kbMatch.suggestions : [];
  const tutorial = kbMatch.tutorial || null;
  const contextTopic = kbMatch.contextTopic || '';

  const matchedRoutes = actions
    .filter((a) => a.type === 'navigate' && a.target)
    .map((a) => ({ label: a.label, to: a.target }));

  let savedAssistantMessage = {
    role: 'assistant',
    content: finalAnswer,
    actions,
    suggestions,
    tutorialId: tutorial ? tutorial.id : null,
    contextTopic,
    feedback: null,
    timestamp: new Date(),
  };

  if (shouldSaveHistory) {
    if (!conversation) {
      conversation = await GuideConversation.create({
        user: req.user._id,
        title: rawMessage.length > 56 ? `${rawMessage.slice(0, 56)}…` : rawMessage,
        lastTopic: contextTopic,
        lastRoute: currentPage,
        messages: [
          { role: 'user', content: rawMessage, timestamp: new Date() },
          savedAssistantMessage,
        ],
      });
    } else {
      if (!conversation.title || conversation.title === 'New Dearly Guide Chat') {
        conversation.title = rawMessage.length > 56 ? `${rawMessage.slice(0, 56)}…` : rawMessage;
      }
      conversation.lastTopic = contextTopic;
      conversation.lastRoute = currentPage;
      conversation.messages.push(
        { role: 'user', content: rawMessage, timestamp: new Date() },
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
    answer: finalAnswer,
    provider,
    actions,
    suggestions,
    tutorial,
    contextTopic,
    matchedRoutes,
    relatedPrompts: suggestions,
  });
});

exports.listConversations = asyncHandler(async (req, res) => {
  const docs = await GuideConversation.find({
    user: req.user._id,
    deletedAt: null,
  })
    .sort({ updatedAt: -1 })
    .limit(25)
    .select('title lastTopic lastRoute messages updatedAt createdAt');

  const conversations = docs.map((c) => {
    const lastMsg = c.messages[c.messages.length - 1];
    return {
      _id: c._id,
      title: c.title,
      lastTopic: c.lastTopic,
      lastRoute: c.lastRoute,
      messageCount: c.messages.length,
      preview: lastMsg ? String(lastMsg.content || '').slice(0, 90) : '',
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
    title: 'New Dearly Guide Chat',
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
      messages: enrichedMessages,
      updatedAt: conversation.updatedAt,
    },
  });
});

exports.deleteConversation = asyncHandler(async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    throw new AppError('Conversation not found.', 404);
  }
  const updated = await GuideConversation.findOneAndUpdate(
    { _id: req.params.id, user: req.user._id, deletedAt: null },
    { $set: { deletedAt: new Date() } },
    { new: true }
  );
  if (!updated) {
    throw new AppError('Conversation not found.', 404);
  }

  res.json({
    success: true,
    message: 'Conversation deleted.',
  });
});

exports.clearConversations = asyncHandler(async (req, res) => {
  await GuideConversation.updateMany(
    { user: req.user._id, deletedAt: null },
    { $set: { deletedAt: new Date() } }
  );

  res.json({
    success: true,
    message: 'All Dearly Guide conversations cleared.',
  });
});

exports.submitFeedback = asyncHandler(async (req, res) => {
  const { conversationId, messageId, rating, comment, promptContext } = req.body || {};
  if (!['helpful', 'unhelpful', 'report', 'suggestion'].includes(rating)) {
    throw new AppError('Please choose a valid feedback rating.', 400);
  }

  let validConvId = null;
  if (conversationId && mongoose.Types.ObjectId.isValid(conversationId)) {
    const conv = await GuideConversation.findOne({
      _id: conversationId,
      user: req.user._id,
      deletedAt: null,
    });
    if (conv) {
      validConvId = conv._id;
      if (messageId && (rating === 'helpful' || rating === 'unhelpful')) {
        const targetMsg = conv.messages.id(messageId);
        if (targetMsg) {
          targetMsg.feedback = rating;
          await conv.save();
        }
      }
    }
  }

  const feedbackDoc = await GuideFeedback.create({
    user: req.user._id,
    conversationId: validConvId,
    messageId: messageId ? String(messageId).slice(0, 64) : '',
    rating,
    comment: String(comment || '').trim().slice(0, 500),
    promptContext: String(promptContext || '').trim().slice(0, 160),
  });

  res.status(201).json({
    success: true,
    message: 'Thank you for helping improve Dearly Guide ♡',
    feedback: feedbackDoc,
  });
});

exports.getOnboardingState = asyncHandler(async (req, res) => {
  const onboarding = await buildOnboardingPayload(req.user);
  res.json({
    success: true,
    onboarding,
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

  const onboarding = await buildOnboardingPayload(user);
  res.json({
    success: true,
    user: user.toSafeJSON(),
    onboarding,
  });
});
