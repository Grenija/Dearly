const { AppError } = require('../../utils/errors');
const { answerFromKnowledgeBase, buildSystemPrompt } = require('../../utils/dearlyKnowledgeBase');
const { getPersonalityMeta, styleWithPersonality } = require('./lumiPersonalities');

function hasConfiguredProvider() {
  return Boolean(process.env.OPENAI_API_KEY || process.env.GEMINI_API_KEY);
}

/**
 * Parses explicit save / workflow commands and attachment context across turns
 * so Lumi never drops uploaded files or asks for details already given.
 */
function detectWorkflowIntent({ message = '', attachments = [], pendingAction = null, history = [] }) {
  const q = String(message || '').toLowerCase().trim();
  const hasAtt = Array.isArray(attachments) && attachments.length > 0;
  const attTypes = new Set(attachments.map((a) => a.mediaType));

  const isTroubleshootingQuestion =
    /\b(why|how do i|how can i|isn't|not showing|fail|failed|failing|error|broken|unable|troubleshoot|missing)\b/i.test(
      q
    );

  const asksToSave =
    hasAtt ||
    (!isTroubleshootingQuestion &&
      (/\b(save|keep|store|put|add|create)\b.*\b(photo|picture|image|video|voice|audio|journal|diary|album|vision board|memory jar|jar|collection|memory|memories|this|these)\b/i.test(
        q
      ) ||
        /\b(new album|existing album|add to album|save to memory jar|add to vision board)\b/i.test(
          q
        )));

  if (!asksToSave && (!pendingAction || pendingAction.status === 'idle' || pendingAction.status === 'confirmed')) {
    return null;
  }

  let destination = pendingAction?.destination || '';
  if (/\b(new album|create.*album)\b/i.test(q)) destination = 'album_create';
  else if (/\b(existing album|add to album|to an album)\b/i.test(q)) destination = 'album_item';
  else if (/\b(vision board|board)\b/i.test(q)) destination = 'vision_board';
  else if (/\b(memory jar|jar)\b/i.test(q)) destination = 'memory_jar';
  else if (/\b(journal|diary)\b/i.test(q)) destination = 'journal';
  else if (/\b(voice|recording|audio)\b/i.test(q)) destination = 'voice_note';
  else if (/\b(collection|little things|favourite|favorite)\b/i.test(q)) destination = 'collection';
  else if (/\b(video memory|video memories)\b/i.test(q)) destination = 'memory_video';
  else if (/\b(photo memory|photo memories|gallery)\b/i.test(q)) destination = 'memory_photo';

  // Extract inline album name ("album named Kyoto" / "album called Summer Film")
  const albumMatch = message.match(/\b(?:album\s+(?:named|called)|new\s+album)\s+["']?([^"'\n,]{2,60})["']?/i);
  const albumTitle = albumMatch ? albumMatch[1].trim() : '';

  return {
    isSaveIntent: true,
    destination: destination || (attTypes.has('video') ? 'memory_video' : attTypes.has('audio') ? 'voice_note' : ''),
    needsDestinationChoice: !destination && hasAtt,
    albumTitle,
    historyCount: history.length,
  };
}

function detectCasualChat({ message = '', personality = 'Sweetheart' }) {
  const q = String(message || '').toLowerCase().trim().replace(/[!?.♡✨]+$/g, '').trim();

  const GREET_REGEX = /^(hi+|hii+|hey+|heyy+|hello+|hiya|yo|good\s+(morning|afternoon|evening|night)|morning|afternoon|evening)$/i;
  if (GREET_REGEX.test(q)) {
    const greetings = {
      Sweetheart: "Hiii! ♡ It's so lovely to see you. How are you feeling today?",
      Playful: 'Hiii! ✨ So happy you popped by! How is your day treating you so far?',
      Calm: 'Hello there. How is your day unfolding so far?',
      Curious: 'Hey! Lovely to see you — anything interesting on your mind today?',
      Elegant: 'Hello. It is lovely to see you today — how are you doing?',
    };
    return { answer: greetings[personality] || greetings.Sweetheart, expression: 'excited', contextTopic: 'casual_chat' };
  }

  if (/^(how are you|how r u|how're you|how are u|hru|how's it going|what's up|sup|wyd)$/i.test(q)) {
    const replies = {
      Sweetheart: "I'm feeling cozy and glad you're here ♡ How are you doing today?",
      Playful: "Doing wonderfully! Mostly wondering what you're up to today — how are you?",
      Calm: "I'm calm and right here with you. How has your day been feeling?",
      Curious: "I'm doing well! More importantly, how are you feeling today and what's been keeping you busy?",
      Elegant: 'Very well, thank you for asking. How has your day been so far?',
    };
    return { answer: replies[personality] || replies.Sweetheart, expression: 'happy', contextTopic: 'casual_chat' };
  }

  if (/\b(i'm bored|im bored|so bored|bored)\b/i.test(q)) {
    const replies = {
      Sweetheart: "Aww, I'm sorry today feels slow ♡ Want to chat for a bit, or maybe pull a random happy note from your day?",
      Playful: "Ooh, boredom — my cue to keep you company! Tell me something random you've been thinking about lately ✨",
      Calm: 'Quiet hours can feel long sometimes. Tell me what is on your mind, or we can just take it slow.',
      Curious: "Slow day? What kind of mood are you in — wanting to reminisce, watch something cozy, or just talk?",
      Elegant: 'A quiet afternoon, perhaps. Would you like to talk for a little while or explore something relaxing?',
    };
    return { answer: replies[personality] || replies.Sweetheart, expression: 'curious', contextTopic: 'casual_chat' };
  }

  if (/\b(bad day|rough day|sad today|feeling down|stressed|anxious|tired today|rough morning|hard day)\b/i.test(q)) {
    const replies = {
      Sweetheart: "I'm really sorry today has been heavy ♡ Do you want to talk about what happened, or just take a quiet breather together?",
      Playful: "Sending you the gentlest squeeze — rough days are no fun. Want to vent a little, or distract yourself?",
      Calm: 'Take a slow breath. Heavy days pass, and you do not have to carry everything at once. Want to share what is on your mind?',
      Curious: "I'm sorry today felt tough. What weighed on you most today, if you feel like talking about it?",
      Elegant: 'I am truly sorry today has been difficult. Take whatever time you need — I am listening if you wish to talk.',
    };
    return { answer: replies[personality] || replies.Sweetheart, expression: 'sad', contextTopic: 'casual_chat' };
  }

  if (/\b(happy today|great day|amazing day|good day|feeling good|excited today|feeling happy)\b/i.test(q)) {
    const replies = {
      Sweetheart: "Yay, hearing that makes me smile! ♡ What made today feel so good?",
      Playful: 'Ooh yes!! I love hearing that ✨ What was the best part of your day?',
      Calm: 'That sounds really peaceful and bright. What brought that good feeling today?',
      Curious: "Ooh, I'm so glad! What happened today that sparked that happiness?",
      Elegant: 'How wonderful to hear. What was the highlight of your day?',
    };
    return { answer: replies[personality] || replies.Sweetheart, expression: 'loving', contextTopic: 'casual_chat' };
  }

  if (/^(thank you|thanks|ty|tysm|thank u)$/i.test(q)) {
    const replies = {
      Sweetheart: "You're always welcome ♡ I'm right here whenever you need me.",
      Playful: 'Anytime at all ✨ Always happy to help!',
      Calm: "You're very welcome. Take care and let me know whenever you need anything.",
      Curious: "Of course! Let me know what else crosses your mind anytime.",
      Elegant: 'You are most welcome. Do let me know whenever I can assist.',
    };
    return { answer: replies[personality] || replies.Sweetheart, expression: 'loving', contextTopic: 'casual_chat' };
  }

  return null;
}

function isStepByStepDetailRequest(message = '') {
  return /\b(step by step|steps|i don't understand|dont understand|where do i click|where to click|show me how|detailed instructions|walk me through|explain in detail|more detail|yes)\b/i.test(
    String(message || '')
  );
}

function buildConciseHowToParagraph({ message, answer, actions = [], tutorial = null }) {
  const q = String(message || '').toLowerCase();
  if (/create my first memory|add a memory|journal entry|write entry|diary/.test(q)) {
    return 'You can start by opening My Memories and choosing Journal Entries or Memory Gallery. Give your moment a title and write whatever you want to remember — you can add photos, a mood, or tags too. When you are ready, save it and it will live safely in your archive. ♡';
  }
  if (/upload|photo|album|camera|gallery/.test(q)) {
    return 'Open My Memories and switch to Memory Gallery, then click Upload Memory to pick photos or take a picture with your camera. You can add a caption, album, and tags, then save it to your gallery.';
  }
  if (/track books|reading|add a book/.test(q)) {
    return 'Head to My Life and open Reading Tracker, then click Add Book to log your title, author, shelf status, and page progress whenever you read.';
  }
  if (/movie|series|watch/.test(q)) {
    return 'Open My Life and choose Movies and Series Tracker to add titles to your watchlist, track seasons or episodes, and record ratings or favourite quotes.';
  }
  if (/theme|dark mode|light mode|colour|color/.test(q)) {
    return 'Open your profile menu in the top-right corner and select Theme Settings to preview all 6 Light Themes and 6 Dark Themes, then click Save Theme to Account.';
  }
  if (tutorial?.steps?.length) {
    const stepSummary = tutorial.steps
      .slice(0, 3)
      .map((s) => s.instruction.replace(/\.$/, ''))
      .join(', then ');
    return `${stepSummary}. Let me know if you want the full step-by-step instructions!`;
  }
  // Shorten multi-line answer into a natural first paragraph
  return String(answer || '').replace(/\*\*/g, '').split('\n')[0];
}

function formatNumberedTutorialAnswer(tutorial) {
  if (!tutorial) return '';
  const numbered = tutorial.steps
    .map((s, idx) => `${idx + 1}. **${s.title}:** ${s.instruction}`)
    .join('\n');
  return `Of course! Here are the exact steps for ${tutorial.title.replace(/!.*$/, '')}:\n\n${numbered}`;
}

function buildLumiSystemInstruction({ personality, currentPage, attachments = [], allowExternalMediaAnalysis = false }) {
  const meta = getPersonalityMeta(personality);
  const attNotice =
    attachments.length > 0
      ? [
          `User attached ${attachments.length} file(s): ${attachments
            .map((a) => `${a.originalName} (${a.mediaType}, ${Math.round((a.sizeBytes || 0) / 1024)}KB)`)
            .join(', ')}.`,
          allowExternalMediaAnalysis
            ? 'The user explicitly opted in to attachment inspection where supported; for formats not processed deeply (such as DOC/DOCX/video frames), state honestly what could not be inspected while offering Dearly save destinations.'
            : 'External media analysis consent is NOT enabled — do NOT pretend to have seen or listened to attached media contents; acknowledge the attached files accurately by name/type and guide saving them cleanly.',
        ].join(' ')
      : '';

  return [
    buildSystemPrompt(),
    '',
    `ACTIVE PERSONALITY: ${meta.label}`,
    meta.systemDirective,
    'Personality controls your voice & tone only; choose context-sensitive expressions naturally.',
    'CONVERSATION RULES: Respond naturally to casual greetings, feelings, and everyday conversation without forcing feature guides. Never claim to know what happened in the user\'s day — ask open questions instead. For simple how-to questions, reply FIRST in one concise conversational paragraph; provide numbered steps only if the user asks for step-by-step details or says they do not understand.',
    'SUPPORTED DESTINATIONS: Journal Entries (/app/memories?tab=journal), Memory Gallery (/app/memories?tab=gallery), Voice Memories (/app/memories?tab=voice), Memory Jar (/app/memories?tab=jar), My Life (/app/life), My Collections (/app/collections: Yearbook, Wrapped, Calendar, Saved Favorites), Vision Board (/app/life?tab=vision-board). NEVER reference Personal Memory Map, Memory Timeline, Bucket List, or Little Things I Love as active tabs.',
    'If the user asks to save attached media or memories, gather only missing details and let the interactive confirmation preview confirm before anything writes to MongoDB.',
    `Current route (non-sensitive): ${currentPage || '/app'}`,
    attNotice,
  ]
    .filter(Boolean)
    .join('\n');
}

async function requestOpenAI({ systemPrompt, history, userContent }) {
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
        temperature: 0.55,
        max_tokens: 480,
        messages: [
          { role: 'system', content: systemPrompt },
          ...history,
          { role: 'user', content: userContent },
        ],
      }),
    });

    if (res.status === 429) {
      throw new AppError('Lumi is receiving lots of requests right now — please wait a moment and retry.', 429);
    }
    if (!res.ok) {
      throw new AppError('Could not reach the AI model right now. Your message is saved so you can retry.', 502);
    }
    const data = await res.json();
    const text = data.choices?.[0]?.message?.content?.trim();
    if (!text) throw new AppError('Lumi received an empty reply. Please retry.', 502);
    return { answer: text, provider: 'openai' };
  } catch (err) {
    if (err instanceof AppError) throw err;
    if (err?.name === 'AbortError') {
      throw new AppError('The AI request timed out. Please retry.', 504);
    }
    throw new AppError('Connection to the AI service failed. Please retry.', 503);
  } finally {
    clearTimeout(timer);
  }
}

async function requestGemini({ systemPrompt, history, userContent }) {
  const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const contents = [
      ...history.map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.content }],
      })),
      { role: 'user', parts: [{ text: userContent }] },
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
          generationConfig: { temperature: 0.55, maxOutputTokens: 480 },
        }),
      }
    );

    if (res.status === 429) {
      throw new AppError('Lumi is receiving lots of requests right now — please wait a moment and retry.', 429);
    }
    if (!res.ok) {
      throw new AppError('Could not reach Gemini right now. Your message is saved so you can retry.', 502);
    }
    const data = await res.json();
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
    if (!text) throw new AppError('Lumi received an empty reply. Please retry.', 502);
    return { answer: text, provider: 'gemini' };
  } catch (err) {
    if (err instanceof AppError) throw err;
    if (err?.name === 'AbortError') {
      throw new AppError('The AI request timed out. Please retry.', 504);
    }
    throw new AppError('Connection to the AI service failed. Please retry.', 503);
  } finally {
    clearTimeout(timer);
  }
}

async function generateLumiReply({
  message,
  currentPage,
  history = [],
  personality = 'Sweetheart',
  lastTopic = '',
  lastContext = '',
  attachments = [],
  pendingAction = null,
  allowExternalMediaAnalysis = false,
}) {
  const personalityMeta = getPersonalityMeta(personality);
  const workflowIntent = detectWorkflowIntent({ message, attachments, pendingAction, history });
  const kbMatch = answerFromKnowledgeBase(message, { currentPage, lastTopic, lastContext });

  const trimmedHistory = (Array.isArray(history) ? history : [])
    .slice(-8)
    .filter((m) => m && ['user', 'assistant'].includes(m.role) && typeof m.content === 'string')
    .map((m) => ({ role: m.role, content: m.content.slice(0, 700) }));

  // Build attachment disclosure / safe text snippets when explicitly consented
  const snippetContext = allowExternalMediaAnalysis
    ? attachments
        .filter((a) => a.extractedTextSnippet)
        .map((a) => `[Document text excerpt from ${a.originalName}]: ${a.extractedTextSnippet}`)
        .join('\n')
    : '';

  if (hasConfiguredProvider()) {
    const systemPrompt =
      buildLumiSystemInstruction({
        personality,
        currentPage,
        attachments,
        allowExternalMediaAnalysis,
      }) + (kbMatch.answer ? `\n\nVerified Dearly reference context:\n${kbMatch.answer.slice(0, 900)}` : '');

    const userContent = [message, snippetContext].filter(Boolean).join('\n\n');

    const aiRes = process.env.OPENAI_API_KEY
      ? await requestOpenAI({ systemPrompt, history: trimmedHistory, userContent })
      : await requestGemini({ systemPrompt, history: trimmedHistory, userContent });

    let expression = personalityMeta.defaultExpression;
    if (workflowIntent?.isSaveIntent) expression = 'excited';
    else if (kbMatch.tutorial) expression = 'focused';

    return {
      answer: aiRes.answer,
      provider: aiRes.provider,
      actions: kbMatch.actions || [],
      suggestions: kbMatch.suggestions || [],
      tutorial: kbMatch.tutorial || null,
      contextTopic: kbMatch.contextTopic || (workflowIntent ? 'save_workflow' : ''),
      expression,
      workflowIntent,
    };
  }

  // Offline / unconfigured-provider path: honest, personality-voiced casual chat, Dearly guidance & workflows
  if (workflowIntent?.isSaveIntent) {
    const fileNoun =
      attachments.length > 1
        ? `these ${attachments.length} files`
        : attachments.length === 1
          ? `"${attachments[0].originalName}"`
          : 'this memory';

    if (workflowIntent.destination) {
      const answerText = styleWithPersonality(personality, '', 'confirm_ready');
      return {
        answer: answerText,
        provider: 'dearly-local',
        actions: [],
        suggestions: ['Add caption or tags', 'Change privacy settings'],
        tutorial: null,
        contextTopic: 'save_workflow',
        expression: 'excited',
        workflowIntent,
      };
    }

    const answerText = styleWithPersonality(personality, fileNoun, 'ask_destination');
    return {
      answer: answerText,
      provider: 'dearly-local',
      actions: [
        { label: 'Memory Gallery', type: 'prepare_destination', target: 'memory_photo' },
        { label: 'Create New Album', type: 'prepare_destination', target: 'album_create' },
        { label: 'Journal Entry', type: 'prepare_destination', target: 'journal' },
        { label: 'Vision Board', type: 'prepare_destination', target: 'vision_board' },
        { label: 'Memory Jar', type: 'prepare_destination', target: 'memory_jar' },
      ],
      suggestions: ['Create a new album', 'Save as a journal entry'],
      tutorial: null,
      contextTopic: 'save_workflow',
      expression: 'curious',
      workflowIntent,
    };
  }

  // 1. Casual greetings & emotional check-ins (no feature guide!)
  const casual = detectCasualChat({ message, personality });
  if (casual) {
    return {
      answer: casual.answer,
      provider: 'dearly-local',
      actions: [],
      suggestions: [],
      tutorial: null,
      contextTopic: casual.contextTopic,
      expression: casual.expression,
      workflowIntent: null,
    };
  }

  // 2. Check if user is asking for step-by-step instructions (including follow-up to prior how-to topic)
  const wantsDetail = isStepByStepDetailRequest(message);
  if (wantsDetail && kbMatch.tutorial) {
    return {
      answer: formatNumberedTutorialAnswer(kbMatch.tutorial),
      provider: 'dearly-local',
      actions: kbMatch.actions || [],
      suggestions: kbMatch.suggestions || [],
      tutorial: kbMatch.tutorial,
      contextTopic: kbMatch.contextTopic || kbMatch.tutorial.id,
      expression: 'focused',
      workflowIntent: null,
    };
  }

  // 3. Simple how-to questions: return a short conversational paragraph FIRST (no immediate tutorial card!)
  const isHowToQuestion = /^(how do i|how can i|how to|where do i|show me how)/i.test(String(message || '').trim());
  if (isHowToQuestion && kbMatch.contextTopic && !kbMatch.answer.includes("couldn't find")) {
    const conciseText = buildConciseHowToParagraph({
      message,
      answer: kbMatch.answer,
      actions: kbMatch.actions,
      tutorial: kbMatch.tutorial,
    });
    return {
      answer: styleWithPersonality(personality, conciseText, 'guidance'),
      provider: 'dearly-local',
      actions: kbMatch.actions || [],
      suggestions: ['Show me step by step'],
      tutorial: null,
      contextTopic: kbMatch.tutorial?.id || kbMatch.contextTopic,
      expression: 'calm',
      workflowIntent: null,
    };
  }

  let expression = personalityMeta.defaultExpression || 'happy';
  if (kbMatch.tutorial) expression = 'focused';
  else if (kbMatch.contextTopic === 'troubleshooting') expression = 'curious';

  const styledAnswer =
    kbMatch.contextTopic && !kbMatch.answer.includes("couldn't find")
      ? styleWithPersonality(personality, kbMatch.answer, 'guidance')
      : kbMatch.answer;

  return {
    answer: styledAnswer,
    provider: 'dearly-local',
    providerUnconfigured: true,
    actions: kbMatch.actions || [],
    suggestions: kbMatch.suggestions || [],
    tutorial: kbMatch.tutorial || null,
    contextTopic: kbMatch.contextTopic || '',
    expression,
    workflowIntent: null,
  };
}

module.exports = {
  hasConfiguredProvider,
  detectWorkflowIntent,
  generateLumiReply,
};
