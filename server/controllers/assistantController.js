const mongoose = require('mongoose');
const User = require('../models/User');
const GuideConversation = require('../models/GuideConversation');
const GuideFeedback = require('../models/GuideFeedback');
const GuideStagingUpload = require('../models/GuideStagingUpload');
const JournalEntry = require('../models/JournalEntry');
const Memory = require('../models/Memory');
const Album = require('../models/Album');
const VoiceNote = require('../models/VoiceNote');
const VisionBoard = require('../models/VisionBoard');
const MemoryJar = require('../models/MemoryJar');
const FaqItem = require('../models/FaqItem');
const { getSettingsMap } = require('../models/SystemSetting');
const { AppError, asyncHandler } = require('../utils/errors');
const { sanitizeRichHtml, htmlToPlainText } = require('../middleware/sanitize');
const { uploadBuffer, deleteMedia } = require('../services/storageService');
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
  answerFromKnowledgeBase,
  buildSystemPrompt,
} = require('../utils/dearlyKnowledgeBase');

const LUMI_PERSONALITIES = {
  Sweetheart: {
    id: 'Sweetheart',
    label: 'Sweetheart',
    summary: 'Warm, affectionate, gentle encouragement',
    prefix: 'Sweetheart note:',
    defaultExpression: 'loving',
  },
  Playful: {
    id: 'Playful',
    label: 'Playful',
    summary: 'Lighthearted, bubbly, cheerful sparkle',
    prefix: 'Sparkle note:',
    defaultExpression: 'playful',
  },
  Calm: {
    id: 'Calm',
    label: 'Calm',
    summary: 'Soothing, cozy, mindful companion',
    prefix: 'Gentle note:',
    defaultExpression: 'calm',
  },
  Curious: {
    id: 'Curious',
    label: 'Curious',
    summary: 'Thoughtful explorer who loves stories',
    prefix: 'Curious thought:',
    defaultExpression: 'curious',
  },
  Elegant: {
    id: 'Elegant',
    label: 'Elegant',
    summary: 'Poised, poetic, editorial grace',
    prefix: 'Dearly note:',
    defaultExpression: 'happy',
  },
};

const LUMI_PERSONALITY_KEYS = Object.keys(LUMI_PERSONALITIES);

function getUserLumiConfig(user) {
  const raw = user?.preferences?.lumi || {};
  const personality = LUMI_PERSONALITIES[raw.personality] ? raw.personality : 'Sweetheart';
  return {
    personality,
    randomExpressionsEnabled: raw.randomExpressionsEnabled ?? true,
    idleAnimationsEnabled: raw.idleAnimationsEnabled ?? true,
    reducedMotion: raw.reducedMotion ?? false,
    soundEnabled: raw.soundEnabled ?? false,
  };
}

async function ensureAssignedLumiPersonality(user) {
  if (!user) return getUserLumiConfig(null);
  const existing = user.preferences?.lumi?.personality;
  if (existing && LUMI_PERSONALITIES[existing]) {
    return getUserLumiConfig(user);
  }
  const chosen = LUMI_PERSONALITY_KEYS[Math.floor(Math.random() * LUMI_PERSONALITY_KEYS.length)];
  await User.findByIdAndUpdate(user._id, {
    $set: {
      'preferences.lumi': {
        personality: chosen,
        randomExpressionsEnabled: user.preferences?.lumi?.randomExpressionsEnabled ?? true,
        idleAnimationsEnabled: user.preferences?.lumi?.idleAnimationsEnabled ?? true,
        reducedMotion: user.preferences?.lumi?.reducedMotion ?? false,
        soundEnabled: user.preferences?.lumi?.soundEnabled ?? false,
      },
    },
  });
  user.preferences = user.preferences || {};
  user.preferences.lumi = { ...getUserLumiConfig(user), personality: chosen };
  return user.preferences.lumi;
}

async function callExternalAiProvider({ message, currentPage, history = [], kbHint = '', personality = 'Sweetheart' }) {
  const safeContextNote = kbHint
    ? `\n\nMatched verified Dearly Help guidance (stay consistent with these exact routes and facts):\n${kbHint.slice(0, 900)}`
    : '';
  const systemPrompt = `${buildSystemPrompt()}\n\nYou are Lumi (personality style: ${personality}).\nCurrent page viewed by user (non-sensitive route only): ${currentPage || '/app'}${safeContextNote}`;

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

  const lumiConfig = req.user ? await ensureAssignedLumiPersonality(req.user) : getUserLumiConfig(null);

  res.json({
    success: true,
    assistantName: 'Lumi',
    companionName: 'Lumi',
    lumi: lumiConfig,
    personalities: Object.values(LUMI_PERSONALITIES),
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

  const lumiConfig = await ensureAssignedLumiPersonality(req.user);
  const personalityMeta = LUMI_PERSONALITIES[lumiConfig.personality] || LUMI_PERSONALITIES.Sweetheart;

  let finalAnswer = kbMatch.answer;
  let provider = 'dearly-kb';

  if (process.env.OPENAI_API_KEY || process.env.GEMINI_API_KEY) {
    try {
      const aiResult = await callExternalAiProvider({
        message: rawMessage,
        currentPage,
        history: effectiveHistory,
        kbHint: kbMatch.answer,
        personality: lumiConfig.personality,
      });
      if (aiResult) {
        finalAnswer = aiResult.answer;
        provider = aiResult.provider;
      }
    } catch (err) {
      if (err instanceof AppError) throw err;
      throw new AppError('Lumi is temporarily unavailable. Please retry.', 503);
    }
  }

  let expression = personalityMeta.defaultExpression || 'happy';
  if (kbMatch.tutorial) expression = 'focused';
  else if (kbMatch.contextTopic === 'troubleshooting') expression = 'curious';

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
    expression,
    lumi: lumiConfig,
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

exports.getCompanionSettings = asyncHandler(async (req, res) => {
  const lumi = await ensureAssignedLumiPersonality(req.user);
  res.json({
    success: true,
    name: 'Lumi',
    lumi,
    personalities: Object.values(LUMI_PERSONALITIES),
  });
});

exports.updateCompanionSettings = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).select('+password +journalLockPinHash');
  if (!user) throw new AppError('Account not found.', 404);

  const current = await ensureAssignedLumiPersonality(user);
  const {
    personality,
    randomExpressionsEnabled,
    idleAnimationsEnabled,
    reducedMotion,
    soundEnabled,
  } = req.body || {};

  if (personality !== undefined && !LUMI_PERSONALITIES[personality]) {
    throw new AppError('Invalid Lumi personality option.', 400);
  }

  const nextLumi = {
    personality: personality || current.personality,
    randomExpressionsEnabled:
      typeof randomExpressionsEnabled === 'boolean' ? randomExpressionsEnabled : current.randomExpressionsEnabled,
    idleAnimationsEnabled:
      typeof idleAnimationsEnabled === 'boolean' ? idleAnimationsEnabled : current.idleAnimationsEnabled,
    reducedMotion: typeof reducedMotion === 'boolean' ? reducedMotion : current.reducedMotion,
    soundEnabled: typeof soundEnabled === 'boolean' ? soundEnabled : current.soundEnabled,
  };

  user.preferences = user.preferences || {};
  user.preferences.lumi = nextLumi;
  await user.save({ validateBeforeSave: false });

  res.json({
    success: true,
    message: 'Lumi companion preferences saved ♡',
    lumi: nextLumi,
    user: user.toSafeJSON(),
  });
});

exports.stageAiAttachment = asyncHandler(async (req, res) => {
  if (!req.file) {
    throw new AppError('Please choose an image, video, or audio file to attach.', 400);
  }
  const mime = String(req.file.mimetype || '').toLowerCase();
  const ext = String(req.file.originalname || '').toLowerCase().split('.').pop();
  const forbiddenExt = new Set(['exe', 'bat', 'cmd', 'sh', 'msi', 'dll', 'js', 'html', 'htm', 'svg', 'php', 'ps1']);
  if (forbiddenExt.has(ext)) {
    throw new AppError('Executable or script files cannot be uploaded.', 400);
  }

  let mediaType = '';
  if (mime.startsWith('image/') && !mime.includes('svg')) mediaType = 'image';
  else if (mime.startsWith('video/')) mediaType = 'video';
  else if (mime.startsWith('audio/')) mediaType = 'audio';
  else throw new AppError('Only safe image, video, or audio attachments are supported here.', 400);

  const uploaded = await uploadBuffer(req.file, 'dearly/ai-staging');
  const staged = await GuideStagingUpload.create({
    owner: req.user._id,
    url: uploaded.url,
    publicId: uploaded.publicId || '',
    mediaType,
    mimeType: mime,
    originalName: String(req.file.originalname || 'attachment').slice(0, 160),
    sizeBytes: uploaded.sizeBytes || req.file.size || 0,
  });

  res.status(201).json({
    success: true,
    attachment: signMediaFieldsDeep(staged, req.user._id),
  });
});

exports.deleteStagedAttachment = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError('Attachment not found.', 404);
  }
  const staged = await GuideStagingUpload.findOne({ _id: id, owner: req.user._id });
  if (!staged) {
    throw new AppError('Attachment not found.', 404);
  }
  if (!staged.consumedAt && staged.publicId) {
    await deleteMedia(staged.publicId).catch(() => null);
  }
  await staged.deleteOne();
  res.json({ success: true, message: 'Staged attachment cancelled and removed.' });
});

const DESTINATION_ROUTES = {
  memory_photo: '/app/memories?tab=gallery',
  memory_video: '/app/memories?tab=gallery',
  album_create: '/app/memories?tab=gallery',
  album_item: '/app/memories?tab=gallery',
  journal: '/app/memories?tab=journal',
  voice_note: '/app/memories?tab=voice',
  memory_jar: '/app/memories?tab=jar',
  vision_board: '/app/life?tab=vision-board',
};

function sanitizeSuggestionText(value = '', fallback = '') {
  const clean = String(value || '').trim().replace(/\s+/g, ' ');
  return clean || fallback;
}

exports.prepareAiAction = asyncHandler(async (req, res) => {
  const { destination = '', message = '', attachmentIds = [], draft = {} } = req.body || {};
  if (!DESTINATION_ROUTES[destination]) {
    throw new AppError('Please choose a valid Dearly destination for this memory.', 400);
  }

  const validIds = (Array.isArray(attachmentIds) ? attachmentIds : []).filter((id) =>
    mongoose.Types.ObjectId.isValid(id)
  );
  const stagedFiles = validIds.length
    ? await GuideStagingUpload.find({ _id: { $in: validIds }, owner: req.user._id, consumedAt: null }).lean()
    : [];

  if (validIds.length !== stagedFiles.length) {
    throw new AppError('One or more attached files could not be verified or were already saved.', 403);
  }

  const [albums, visionBoards] = await Promise.all([
    Album.find({ owner: req.user._id }).select('title').sort({ createdAt: -1 }).limit(20).lean(),
    VisionBoard.find({ owner: req.user._id, deletedAt: null }).select('title year').sort({ createdAt: -1 }).limit(10).lean(),
  ]);

  const firstFile = stagedFiles[0];
  const baseName = firstFile?.originalName ? firstFile.originalName.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ') : '';
  const defaultTitle = sanitizeSuggestionText(
    draft.title,
    sanitizeSuggestionText(message.slice(0, 60), baseName || 'Untitled Memory')
  );
  const defaultBody = sanitizeSuggestionText(draft.content || draft.description, sanitizeSuggestionText(message));

  const missingFields = [];
  if (destination === 'album_item' && albums.length > 0 && !draft.albumId) {
    missingFields.push({ field: 'albumId', label: 'Choose target album' });
  }
  if (destination === 'album_item' && albums.length === 0) {
    missingFields.push({ field: 'newAlbumTitle', label: 'Name for a new album' });
  }
  if (destination === 'album_create' && !draft.title && !baseName) {
    missingFields.push({ field: 'title', label: 'Album title' });
  }
  if (destination === 'memory_jar' && !defaultBody) {
    missingFields.push({ field: 'content', label: 'Short memory note for your jar' });
  }

  // Compatibility warnings
  const warnings = [];
  if ((destination === 'vision_board' || destination === 'memory_photo') && stagedFiles.some((f) => f.mediaType !== 'image')) {
    warnings.push('This destination works best with photo attachments.');
  }
  if (destination === 'memory_video' && stagedFiles.some((f) => f.mediaType !== 'video')) {
    warnings.push('Please attach a video file for Video Memory.');
  }
  if (destination === 'voice_note' && stagedFiles.some((f) => f.mediaType !== 'audio')) {
    warnings.push('Please attach an audio recording for Voice Memories.');
  }

  const preview = {
    destination,
    destinationRoute: DESTINATION_ROUTES[destination],
    title: defaultTitle,
    content: defaultBody,
    tags: Array.isArray(draft.tags) ? draft.tags : [],
    visibility: ['only_me', 'followers', 'public'].includes(draft.visibility)
      ? draft.visibility
      : req.user.preferences?.defaultVisibility === 'public'
        ? 'public'
        : 'only_me',
    albumId: draft.albumId || albums[0]?._id || '',
    newAlbumTitle: draft.newAlbumTitle || '',
    visionBoardId: draft.visionBoardId || visionBoards[0]?._id || '',
    mood: draft.mood || 'Peaceful',
    jarCategory: draft.jarCategory || 'Happy Moment',
    attachments: signMediaFieldsDeep(stagedFiles, req.user._id),
  };

  res.json({
    success: true,
    requiresConfirmation: true,
    preview,
    missingFields,
    warnings,
    albums,
    visionBoards,
  });
});

exports.confirmAiAction = asyncHandler(async (req, res) => {
  const { confirmed, destination, attachmentIds = [], data = {} } = req.body || {};
  if (confirmed !== true) {
    throw new AppError('Explicit confirmation is required before saving anything to Dearly.', 400);
  }
  if (!DESTINATION_ROUTES[destination]) {
    throw new AppError('Unsupported save destination.', 400);
  }

  const validIds = (Array.isArray(attachmentIds) ? attachmentIds : []).filter((id) =>
    mongoose.Types.ObjectId.isValid(id)
  );

  let stagedFiles = [];
  if (validIds.length > 0) {
    const ownedDocs = await GuideStagingUpload.find({ _id: { $in: validIds }, owner: req.user._id });
    if (ownedDocs.length !== validIds.length) {
      throw new AppError('You are not authorized to save one or more selected attachments.', 403);
    }
    const alreadyConsumed = ownedDocs.find((d) => d.consumedAt && d.consumedRecordId);
    if (alreadyConsumed) {
      return res.json({
        success: true,
        alreadySaved: true,
        message: 'Already saved to your Dearly sanctuary ♡',
        destinationRoute: DESTINATION_ROUTES[alreadyConsumed.consumedDestination || destination],
        recordId: alreadyConsumed.consumedRecordId,
      });
    }
    stagedFiles = ownedDocs;
  }

  const visibility = ['only_me', 'private', 'followers', 'public'].includes(data.visibility)
    ? data.visibility
    : 'only_me';
  const tags = Array.isArray(data.tags)
    ? data.tags.map((t) => String(t).trim()).filter(Boolean).slice(0, 12)
    : String(data.tags || '')
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, 12);
  const title = sanitizeSuggestionText(data.title, 'Saved with Lumi');
  const textBody = sanitizeSuggestionText(data.content || data.description, '');
  const firstFile = stagedFiles[0] || null;

  let recordId = null;

  if (destination === 'memory_photo' || destination === 'memory_video' || destination === 'album_item') {
    if (!firstFile) {
      throw new AppError('Please attach a photo or video first.', 400);
    }
    if (!['image', 'video'].includes(firstFile.mediaType)) {
      throw new AppError('Selected attachment is not an image or video.', 400);
    }

    let targetAlbumId = null;
    if (destination === 'album_item') {
      if (data.albumId && mongoose.Types.ObjectId.isValid(data.albumId)) {
        const album = await Album.findOne({ _id: data.albumId, owner: req.user._id });
        if (!album) throw new AppError('Selected album not found.', 404);
        targetAlbumId = album._id;
      } else {
        const createdAlbum = await Album.create({
          owner: req.user._id,
          title: sanitizeSuggestionText(data.newAlbumTitle, 'Lumi Album'),
          coverUrl: firstFile.mediaType === 'image' ? firstFile.url : '',
          visibility: visibility === 'only_me' ? 'private' : visibility,
        });
        targetAlbumId = createdAlbum._id;
      }
    }

    const mem = await Memory.create({
      owner: req.user._id,
      title,
      description: textBody,
      mediaUrl: firstFile.url,
      publicId: firstFile.publicId || '',
      mediaType: firstFile.mediaType === 'video' ? 'video' : 'photo',
      sizeBytes: firstFile.sizeBytes || 0,
      album: targetAlbumId,
      tags,
      visibility,
      memoryDate: new Date(),
    });
    recordId = mem._id;
  } else if (destination === 'album_create') {
    const cover = stagedFiles.find((f) => f.mediaType === 'image');
    const album = await Album.create({
      owner: req.user._id,
      title,
      description: textBody,
      coverUrl: cover ? cover.url : '',
      coverPublicId: cover ? cover.publicId : '',
      tags,
      visibility: visibility === 'only_me' ? 'private' : visibility,
    });
    recordId = album._id;
  } else if (destination === 'journal') {
    const cleanHtml = sanitizeRichHtml(textBody || title);
    const plainText = htmlToPlainText(cleanHtml);
    const entry = await JournalEntry.create({
      owner: req.user._id,
      title,
      content: cleanHtml,
      plainText,
      mood: data.mood || 'Peaceful',
      emotionTags: tags,
      visibility: visibility === 'only_me' ? 'private' : visibility,
      photos: stagedFiles
        .filter((f) => f.mediaType === 'image')
        .map((f) => ({ url: f.url, publicId: f.publicId || '', sizeBytes: f.sizeBytes || 0 })),
      videos: stagedFiles
        .filter((f) => f.mediaType === 'video')
        .map((f) => ({ url: f.url, publicId: f.publicId || '', sizeBytes: f.sizeBytes || 0 })),
      voiceNotes: stagedFiles
        .filter((f) => f.mediaType === 'audio')
        .map((f) => ({ url: f.url, publicId: f.publicId || '', sizeBytes: f.sizeBytes || 0 })),
      entryDate: new Date(),
    });
    recordId = entry._id;
  } else if (destination === 'voice_note') {
    if (!firstFile || firstFile.mediaType !== 'audio') {
      throw new AppError('Please attach an audio recording for Voice Memories.', 400);
    }
    const voice = await VoiceNote.create({
      owner: req.user._id,
      title,
      description: textBody,
      category: 'Voice Note',
      noteType: 'audio',
      audioUrl: firstFile.url,
      publicId: firstFile.publicId || '',
      sizeBytes: firstFile.sizeBytes || 0,
      visibility: visibility === 'only_me' ? 'private' : visibility,
      recordedAt: new Date(),
    });
    recordId = voice._id;
  } else if (destination === 'memory_jar') {
    const photo = stagedFiles.find((f) => f.mediaType === 'image');
    const jarNote = await MemoryJar.create({
      owner: req.user._id,
      note: textBody || title,
      category: data.jarCategory || 'Happy Moment',
      tags,
      photoUrl: photo ? photo.url : '',
      photoPublicId: photo ? photo.publicId : '',
      visibility,
      memoryDate: new Date(),
    });
    recordId = jarNote._id;
  } else if (destination === 'vision_board') {
    let board = null;
    if (data.visionBoardId && mongoose.Types.ObjectId.isValid(data.visionBoardId)) {
      board = await VisionBoard.findOne({ _id: data.visionBoardId, owner: req.user._id, deletedAt: null });
    }
    if (!board) {
      board = await VisionBoard.create({
        owner: req.user._id,
        title: `${new Date().getFullYear()} Vision Board`,
        year: new Date().getFullYear(),
        background: 'blush-linen',
        items: [],
        visibility: visibility === 'only_me' ? 'only_me' : visibility,
      });
    }
    const imageFile = stagedFiles.find((f) => f.mediaType === 'image');
    board.items.push({
      id: new mongoose.Types.ObjectId().toString(),
      itemType: imageFile ? 'image' : 'affirmation',
      text: textBody || title,
      imageUrl: imageFile ? imageFile.url : '',
      publicId: imageFile ? imageFile.publicId : '',
      stickerIcon: '✨',
      color: 'blush',
      x: 24 + ((board.items.length * 14) % 45),
      y: 22 + ((board.items.length * 12) % 45),
    });
    await board.save();
    recordId = board._id;
  }

  if (stagedFiles.length > 0) {
    const now = new Date();
    await GuideStagingUpload.updateMany(
      { _id: { $in: stagedFiles.map((f) => f._id) } },
      { $set: { consumedAt: now, consumedRecordId: recordId, consumedDestination: destination } }
    );
  }

  res.status(201).json({
    success: true,
    message: 'Saved safely to your Dearly sanctuary ♡',
    destination,
    destinationRoute: DESTINATION_ROUTES[destination],
    recordId,
  });
});
