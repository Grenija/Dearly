import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Compass,
  History,
  Loader2,
  MessageSquarePlus,
  Minimize2,
  MoreVertical,
  Paperclip,
  RefreshCw,
  Send,
  SlidersHorizontal,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import api, { resolveMediaUrl } from '../services/api';
import { useAuth } from '../context/AuthContext';
import LumiMascot, { playLumiChime } from './LumiMascot';
import LumiSettingsPanel from './LumiSettingsPanel';

const WELCOME_INTRO = `Hello! ♡ I'm Lumi, your Dearly companion.

I'm here to help you explore Dearly, save photos, videos, voice notes, or thoughts straight into your sanctuary, and find your way around effortlessly!`;

const SAVE_DESTINATIONS = [
  { id: 'memory_photo', label: 'Photo Memory', route: '/app/memories?tab=gallery' },
  { id: 'memory_video', label: 'Video Memory', route: '/app/memories?tab=gallery' },
  { id: 'journal', label: 'Journal Entry', route: '/app/memories?tab=journal' },
  { id: 'album_item', label: 'Add to Album', route: '/app/memories?tab=gallery' },
  { id: 'album_create', label: 'Create Album', route: '/app/memories?tab=gallery' },
  { id: 'voice_note', label: 'Voice Memory', route: '/app/memories?tab=voice' },
  { id: 'vision_board', label: 'Vision Board', route: '/app/life?tab=vision-board' },
  { id: 'memory_jar', label: 'Memory Jar', route: '/app/memories?tab=jar' },
];

function formatTime(ts) {
  if (!ts) return '';
  try {
    return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

function TutorialCard({ tutorial, onNavigate }) {
  const [stepIdx, setStepIdx] = useState(0);
  const [finished, setFinished] = useState(false);

  if (!tutorial || !Array.isArray(tutorial.steps) || tutorial.steps.length === 0) {
    return null;
  }

  const total = tutorial.steps.length;
  const current = tutorial.steps[stepIdx] || tutorial.steps[0];

  return (
    <div className="mt-2.5 rounded-2xl border border-roseSoft/55 bg-ivory/90 p-3 text-xs text-cocoa shadow-sm">
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <span className="font-serif font-semibold text-sm text-cocoa">{tutorial.title}</span>
        <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-blush/70 text-cocoa">
          {finished ? 'Completed ♡' : `Step ${stepIdx + 1} of ${total}`}
        </span>
      </div>

      {finished ? (
        <div className="py-1.5 space-y-2">
          <div className="flex items-center gap-1.5 text-dusty font-medium">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>You&apos;re all set to try {tutorial.title}!</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setFinished(false);
                setStepIdx(0);
              }}
              className="rounded-full border border-roseSoft/60 px-2.5 py-1 text-[11px] hover:bg-blush/50"
            >
              Review steps
            </button>
            {tutorial.route && (
              <button
                type="button"
                onClick={() => onNavigate(tutorial.route)}
                className="inline-flex items-center gap-1 rounded-full bg-btnBg text-btnText px-3 py-1 text-[11px] font-medium hover:opacity-90"
              >
                {tutorial.buttonLabel || 'Open Page'} <ArrowRight className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>
      ) : (
        <>
          <div className="rounded-xl bg-cream/90 border border-roseSoft/35 p-2.5 space-y-1">
            <p className="font-semibold text-cocoa">
              {stepIdx + 1}. {current.title}
            </p>
            <p className="text-cocoa/85 leading-relaxed">{current.instruction}</p>
            {current.visualHint && (
              <p className="text-[11px] text-dusty italic pt-0.5">Look for: {current.visualHint}</p>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-1.5 mt-2">
            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={stepIdx === 0}
                onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
                className="inline-flex items-center gap-0.5 rounded-full border border-roseSoft/60 px-2.5 py-1 text-[11px] disabled:opacity-40 hover:bg-blush/50"
              >
                <ArrowLeft className="w-3 h-3" /> Prev
              </button>
              {stepIdx < total - 1 ? (
                <button
                  type="button"
                  onClick={() => setStepIdx((i) => Math.min(total - 1, i + 1))}
                  className="inline-flex items-center gap-0.5 rounded-full bg-blush/80 text-cocoa px-2.5 py-1 text-[11px] font-medium hover:bg-roseSoft/60"
                >
                  Next <ArrowRight className="w-3 h-3" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setFinished(true)}
                  className="inline-flex items-center gap-1 rounded-full bg-dusty text-cream px-2.5 py-1 text-[11px] font-medium"
                >
                  Finish Tutorial ♡
                </button>
              )}
            </div>

            {tutorial.route && (
              <button
                type="button"
                onClick={() => onNavigate(tutorial.route)}
                className="inline-flex items-center gap-1 rounded-full bg-btnBg text-btnText px-2.5 py-1 text-[11px] font-medium hover:opacity-90"
              >
                {tutorial.buttonLabel || 'Open'} <ArrowRight className="w-3 h-3" />
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
}

export default function DearlyGuide({ onOpenOnboarding, openSignal = 0 }) {
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [open, setOpen] = useState(false);
  const [minimized, setMinimized] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [activeTab, setActiveTab] = useState('chat'); // 'chat' | 'explore' | 'history'
  const [menuOpen, setMenuOpen] = useState(false);

  const [guideMeta, setGuideMeta] = useState({
    explorerGroups: [],
    starterPrompts: [],
    contextual: null,
    onboarding: null,
  });

  const [messages, setMessages] = useState([]);
  const [conversationId, setConversationId] = useState(null);
  const [lastTopic, setLastTopic] = useState('');
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [lastFailedPrompt, setLastFailedPrompt] = useState('');
  const [welcomeSkipped, setWelcomeSkipped] = useState(false);

  const [selectedFeature, setSelectedFeature] = useState(null);
  const [historyList, setHistoryList] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [feedbackText, setFeedbackText] = useState('');
  const [feedbackSent, setFeedbackSent] = useState(false);

  // Lumi Mascot Animation + File Staging + Confirm/Edit/Cancel Workflow State
  const [lumiState, setLumiState] = useState('greeting'); // idle | greeting | thinking | talking | confirm
  const [lumiExpression, setLumiExpression] = useState('happy');
  const [stagedAttachments, setStagedAttachments] = useState([]);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [pendingAction, setPendingAction] = useState(null); // { preview, albums, visionBoards, warnings, savedResult }
  const [confirmingAction, setConfirmingAction] = useState(false);
  const [selectedDestination, setSelectedDestination] = useState('');

  const scrollRef = useRef(null);
  const inputRef = useRef(null);
  const menuRef = useRef(null);
  const fileInputRef = useRef(null);

  const lumiConfig = user?.preferences?.lumi || {};
  const lumiPersonality = lumiConfig.personality || 'Sweetheart';
  const lumiIdleEnabled = lumiConfig.idleAnimationsEnabled ?? true;
  const lumiRandomExpr = lumiConfig.randomExpressionsEnabled ?? true;
  const lumiSoundEnabled = Boolean(lumiConfig.soundEnabled);

  const prefersReducedMotion =
    Boolean(lumiConfig.reducedMotion || user?.preferences?.reducedMotionGuide) ||
    (typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  useEffect(() => {
    if (openSignal > 0) {
      setOpen(true);
      setMinimized(false);
      setActiveTab('chat');
    }
  }, [openSignal]);

  // Listen to custom event from Help Centre or anywhere else
  useEffect(() => {
    const handler = () => {
      setOpen(true);
      setMinimized(false);
      setActiveTab('chat');
    };
    window.addEventListener('dearly:open-guide', handler);
    return () => window.removeEventListener('dearly:open-guide', handler);
  }, []);

  // Load metadata & contextual suggestion on route change
  useEffect(() => {
    let active = true;
    api
      .get('/assistant/faqs', { params: { page: location.pathname } })
      .then((res) => {
        if (!active) return;
        setGuideMeta({
          explorerGroups: res.data.explorerGroups || [],
          starterPrompts: res.data.starterPrompts || [],
          contextual: res.data.contextual || null,
          onboarding: res.data.onboarding || null,
        });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [location.pathname, open]);

  // Remember whether intro welcome was already greeted for this user
  useEffect(() => {
    const key = `dearly_guide_intro_v2_${user?._id || 'user'}`;
    const stored = localStorage.getItem(key);
    setWelcomeSkipped(Boolean(stored));
  }, [user?._id]);

  // Close 3-dot menu on outside click
  useEffect(() => {
    if (!menuOpen) return;
    const onDown = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [menuOpen]);

  // Auto-scroll chat
  useEffect(() => {
    if (scrollRef.current && activeTab === 'chat') {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, sending, open, activeTab]);

  // Auto-resize textarea
  useEffect(() => {
    if (!inputRef.current) return;
    inputRef.current.style.height = 'auto';
    inputRef.current.style.height = `${Math.min(inputRef.current.scrollHeight, 108)}px`;
  }, [input]);

  const loadConversations = useCallback(async () => {
    setLoadingHistory(true);
    try {
      const { data } = await api.get('/assistant/conversations');
      setHistoryList(data.conversations || []);
    } catch {
      setHistoryList([]);
    } finally {
      setLoadingHistory(false);
    }
  }, []);

  useEffect(() => {
    if (open && activeTab === 'history') {
      loadConversations();
    }
  }, [open, activeTab, loadConversations]);

  const markIntroSeen = () => {
    const key = `dearly_guide_intro_v2_${user?._id || 'user'}`;
    localStorage.setItem(key, '1');
    setWelcomeSkipped(true);
  };

  const handleNavigate = (target) => {
    if (!target) return;
    navigate(target);
  };

  const sendQuestion = async (textOverride) => {
    const question = String(textOverride !== undefined ? textOverride : input).trim();
    if (!question || sending) return;

    markIntroSeen();
    setActiveTab('chat');
    setLastFailedPrompt('');

    const userMsg = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: question,
      timestamp: new Date().toISOString(),
    };

    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    if (textOverride === undefined) setInput('');
    setSending(true);
    setLumiState('thinking');
    setLumiExpression('thinking');

    try {
      const { data } = await api.post('/ai/chat', {
        message: question,
        currentPage: location.pathname,
        conversationId,
        lastTopic,
        history: nextMessages.slice(-6).map((m) => ({ role: m.role, content: m.content })),
      });

      if (data.conversationId) {
        setConversationId(data.conversationId);
      }
      if (data.contextTopic) {
        setLastTopic(data.contextTopic);
      }

      setLumiState('talking');
      setLumiExpression(data.expression || 'happy');
      playLumiChime(lumiSoundEnabled);

      setMessages((prev) => [
        ...prev,
        {
          id: data.messageId || `assistant-${Date.now()}`,
          role: 'assistant',
          content: data.answer,
          actions: data.actions || [],
          suggestions: data.suggestions || [],
          tutorial: data.tutorial || null,
          feedback: null,
          timestamp: new Date().toISOString(),
        },
      ]);
      setTimeout(() => setLumiState('idle'), 1400);
    } catch (err) {
      setLumiState('idle');
      setLumiExpression('sad');
      setLastFailedPrompt(question);
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          isError: true,
          content:
            err.response?.data?.message ||
            'Lumi had trouble connecting right now. Please try again in a moment.',
          timestamp: new Date().toISOString(),
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const handleStageFiles = async (fileList) => {
    const files = Array.from(fileList || []).slice(0, 3);
    if (files.length === 0) return;
    setUploadError('');
    setUploadingFile(true);
    setLumiState('thinking');
    setLumiExpression('curious');

    try {
      const uploaded = [];
      for (const f of files) {
        const fd = new FormData();
        fd.append('file', f);
        const { data } = await api.post('/ai/attachments', fd);
        if (data.attachment) uploaded.push(data.attachment);
      }
      const next = [...stagedAttachments, ...uploaded];
      setStagedAttachments(next);
      setLumiState('idle');
      setLumiExpression('happy');

      // Suggest smart default destination from first attachment type if not yet chosen
      if (!selectedDestination && uploaded[0]) {
        const t = uploaded[0].mediaType;
        setSelectedDestination(
          t === 'video' ? 'memory_video' : t === 'audio' ? 'voice_note' : 'memory_photo'
        );
      }
    } catch (err) {
      setUploadError(err.response?.data?.message || 'Could not upload file. Only safe photo, video, and audio files are accepted.');
      setLumiState('idle');
      setLumiExpression('sad');
    } finally {
      setUploadingFile(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleRemoveStagedAttachment = async (attId) => {
    setStagedAttachments((prev) => prev.filter((a) => a._id !== attId));
    try {
      await api.delete(`/ai/attachments/${attId}`);
    } catch {
      // ignore cleanup error if already deleted/expired
    }
  };

  const handlePrepareAction = async (destOverride) => {
    const dest = destOverride || selectedDestination || 'memory_photo';
    setSelectedDestination(dest);
    setLumiState('thinking');
    try {
      const { data } = await api.post('/ai/actions/prepare', {
        destination: dest,
        message: input.trim(),
        attachmentIds: stagedAttachments.map((a) => a._id),
      });
      setPendingAction({
        preview: data.preview,
        albums: data.albums || [],
        visionBoards: data.visionBoards || [],
        warnings: data.warnings || [],
        missingFields: data.missingFields || [],
        savedResult: null,
      });
      setLumiState('idle');
      setLumiExpression('curious');
    } catch (err) {
      setUploadError(err.response?.data?.message || 'Unable to prepare save preview.');
      setLumiState('idle');
    }
  };

  const handleCancelPendingAction = async () => {
    const toRemove = [...stagedAttachments];
    setPendingAction(null);
    setStagedAttachments([]);
    setSelectedDestination('');
    for (const att of toRemove) {
      await api.delete(`/ai/attachments/${att._id}`).catch(() => null);
    }
  };

  const handleConfirmPendingAction = async () => {
    if (!pendingAction?.preview || confirmingAction) return;
    setConfirmingAction(true);
    setLumiState('thinking');
    try {
      const { preview } = pendingAction;
      const { data } = await api.post('/ai/actions/confirm', {
        confirmed: true,
        destination: preview.destination,
        attachmentIds: stagedAttachments.map((a) => a._id),
        data: {
          title: preview.title,
          content: preview.content,
          tags: preview.tags,
          visibility: preview.visibility,
          albumId: preview.albumId,
          newAlbumTitle: preview.newAlbumTitle,
          visionBoardId: preview.visionBoardId,
          mood: preview.mood,
          jarCategory: preview.jarCategory,
        },
      });
      setStagedAttachments([]);
      setSelectedDestination('');
      setInput('');
      setPendingAction((prev) => (prev ? { ...prev, savedResult: data } : null));
      setLumiState('confirm');
      setLumiExpression('loving');
      playLumiChime(lumiSoundEnabled);
      setTimeout(() => setLumiState('idle'), 1800);
    } catch (err) {
      setUploadError(err.response?.data?.message || 'Could not save to Dearly. Please review fields and retry.');
      setLumiState('idle');
    } finally {
      setConfirmingAction(false);
    }
  };

  const handleStartNewChat = async () => {
    setMenuOpen(false);
    setMessages([]);
    setConversationId(null);
    setLastTopic('');
    setLastFailedPrompt('');
    setActiveTab('chat');
  };

  const handleClearHistory = async () => {
    setMenuOpen(false);
    try {
      await api.delete('/assistant/conversations');
      setHistoryList([]);
      setMessages([]);
      setConversationId(null);
      setLastTopic('');
    } catch {
      // ignore silently
    }
  };

  const handleOpenConversation = async (id) => {
    try {
      const { data } = await api.get(`/assistant/conversations/${id}`);
      const conv = data.conversation;
      if (!conv) return;
      setConversationId(conv._id);
      setLastTopic(conv.lastTopic || '');
      setMessages(
        (conv.messages || []).map((m) => ({
          id: m._id || `${m.role}-${m.timestamp}`,
          role: m.role,
          content: m.content,
          actions: m.actions || [],
          suggestions: m.suggestions || [],
          tutorial: m.tutorial || null,
          feedback: m.feedback || null,
          timestamp: m.timestamp,
        }))
      );
      setActiveTab('chat');
    } catch {
      // ignore
    }
  };

  const handleDeleteConversation = async (id, e) => {
    e.stopPropagation();
    try {
      await api.delete(`/assistant/conversations/${id}`);
      setHistoryList((prev) => prev.filter((c) => c._id !== id));
      if (conversationId === id) {
        setConversationId(null);
        setMessages([]);
      }
    } catch {
      // ignore
    }
  };

  const handleMessageFeedback = async (msgId, rating, promptCtx) => {
    setMessages((prev) =>
      prev.map((m) => (m.id === msgId ? { ...m, feedback: rating } : m))
    );
    try {
      await api.post('/assistant/feedback', {
        conversationId,
        messageId: msgId,
        rating,
        promptContext: String(promptCtx || '').slice(0, 120),
      });
    } catch {
      // keep optimistic UI
    }
  };

  const handleSubmitGeneralFeedback = async (e) => {
    e.preventDefault();
    if (!feedbackText.trim()) return;
    try {
      await api.post('/assistant/feedback', {
        conversationId,
        rating: 'suggestion',
        comment: feedbackText.trim(),
        promptContext: location.pathname,
      });
      setFeedbackSent(true);
      setFeedbackText('');
      setTimeout(() => {
        setFeedbackSent(false);
        setFeedbackOpen(false);
      }, 1500);
    } catch {
      // ignore
    }
  };

  const handleDismissTip = async (tipKey) => {
    if (!tipKey) return;
    setGuideMeta((prev) => ({
      ...prev,
      onboarding: prev.onboarding
        ? {
            ...prev.onboarding,
            dismissedTips: [...(prev.onboarding.dismissedTips || []), tipKey],
          }
        : prev.onboarding,
    }));
    try {
      await api.post('/assistant/onboarding/tip-dismiss', { tipKey });
    } catch {
      // ignore
    }
  };

  const contextual = guideMeta.contextual;
  const dismissedTips = guideMeta.onboarding?.dismissedTips || [];
  const showContextTip = contextual && !dismissedTips.includes(contextual.tipKey);
  const remainingOnboarding =
    guideMeta.onboarding && !guideMeta.onboarding.dismissedPermanent
      ? Math.max(0, (guideMeta.onboarding.totalCount || 7) - (guideMeta.onboarding.completedCount || 0))
      : 0;

  return (
    <div className="fixed bottom-4 right-4 sm:bottom-5 sm:right-5 z-40 flex flex-col items-end">
      <AnimatePresence>
        {open && (
          <motion.div
            initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.96 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.2 }}
            className="mb-3 w-[calc(100vw-2rem)] sm:w-[400px] rounded-3xl border border-roseSoft/70 bg-cream shadow-soft overflow-hidden flex flex-col"
            style={{ maxHeight: minimized ? 'auto' : 'min(82vh, 620px)' }}
          >
            {/* Header */}
            <div className="px-4 py-3 bg-gradient-to-r from-blush/85 via-lavender/65 to-ivory border-b border-roseSoft/40 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="relative w-10 h-10 rounded-full bg-cream/90 border border-roseSoft/55 flex items-center justify-center shadow-sm shrink-0">
                  <LumiMascot
                    size={36}
                    state={lumiState}
                    expression={lumiExpression}
                    personality={lumiPersonality}
                    reducedMotion={prefersReducedMotion}
                    idleAnimationsEnabled={lumiIdleEnabled}
                    randomExpressionsEnabled={lumiRandomExpr}
                  />
                  <span
                    className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-500 border-2 border-cream"
                    title="Online"
                  />
                </div>
                <div className="min-w-0">
                  <h4 className="font-serif text-base font-semibold text-cocoa leading-tight flex items-center gap-1.5">
                    Lumi
                    <span className="text-[10px] font-sans font-normal px-2 py-0.5 rounded-full bg-cream/80 text-dusty">
                      {lumiPersonality}
                    </span>
                  </h4>
                  <p className="text-[11px] text-muted truncate">Your Dearly sanctuary companion.</p>
                </div>
              </div>

              <div className="flex items-center gap-1 relative" ref={menuRef}>
                <button
                  type="button"
                  onClick={() => setMenuOpen((v) => !v)}
                  className="p-1.5 rounded-full text-muted hover:bg-cream/80 hover:text-cocoa transition"
                  aria-label="More options"
                  title="Options"
                >
                  <MoreVertical className="w-4 h-4" />
                </button>

                {menuOpen && (
                  <div className="absolute right-0 top-9 w-52 rounded-2xl border border-roseSoft/60 bg-cream shadow-soft py-1.5 z-50 text-xs text-cocoa">
                    <button
                      type="button"
                      onClick={handleStartNewChat}
                      className="w-full px-3.5 py-2 text-left hover:bg-blush/45 flex items-center gap-2"
                    >
                      <MessageSquarePlus className="w-3.5 h-3.5 text-dusty" />
                      Start a new conversation
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        setActiveTab('settings');
                      }}
                      className="w-full px-3.5 py-2 text-left hover:bg-blush/45 flex items-center gap-2"
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5 text-dusty" />
                      Lumi settings
                    </button>
                    <button
                      type="button"
                      onClick={handleClearHistory}
                      className="w-full px-3.5 py-2 text-left hover:bg-blush/45 flex items-center gap-2"
                    >
                      <Trash2 className="w-3.5 h-3.5 text-dusty" />
                      Clear chat history
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        navigate('/app/help');
                      }}
                      className="w-full px-3.5 py-2 text-left hover:bg-blush/45 flex items-center gap-2"
                    >
                      <BookOpen className="w-3.5 h-3.5 text-dusty" />
                      View help topics
                    </button>
                    {onOpenOnboarding && (
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          onOpenOnboarding();
                        }}
                        className="w-full px-3.5 py-2 text-left hover:bg-blush/45 flex items-center gap-2"
                      >
                        <Sparkles className="w-3.5 h-3.5 text-dusty" />
                        Getting started checklist
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        setFeedbackOpen(true);
                      }}
                      className="w-full px-3.5 py-2 text-left hover:bg-blush/45 flex items-center gap-2"
                    >
                      <ThumbsUp className="w-3.5 h-3.5 text-dusty" />
                      Give feedback
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setMinimized((v) => !v)}
                  className="p-1.5 rounded-full text-muted hover:bg-cream/80 hover:text-cocoa transition"
                  aria-label={minimized ? 'Expand Dearly Guide' : 'Minimise Dearly Guide'}
                  title={minimized ? 'Expand' : 'Minimise'}
                >
                  <Minimize2 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="p-1.5 rounded-full text-muted hover:bg-cream/80 hover:text-cocoa transition"
                  aria-label="Close Dearly Guide"
                  title="Close"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {!minimized && (
              <>
                {/* Navigation Tabs inside Dearly Guide */}
                <div className="px-3 pt-2 pb-1.5 bg-ivory/70 border-b border-roseSoft/30 flex items-center gap-1.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setActiveTab('chat')}
                    className={`flex-1 py-1.5 rounded-xl font-medium transition inline-flex items-center justify-center gap-1.5 ${
                      activeTab === 'chat'
                        ? 'bg-btnBg text-btnText shadow-sm'
                        : 'text-muted hover:bg-blush/45 hover:text-cocoa'
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5" /> Chat
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('explore');
                      setSelectedFeature(null);
                    }}
                    className={`flex-1 py-1.5 rounded-xl font-medium transition inline-flex items-center justify-center gap-1.5 ${
                      activeTab === 'explore'
                        ? 'bg-btnBg text-btnText shadow-sm'
                        : 'text-muted hover:bg-blush/45 hover:text-cocoa'
                    }`}
                  >
                    <Compass className="w-3.5 h-3.5" /> Explore
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('history')}
                    className={`flex-1 py-1.5 rounded-xl font-medium transition inline-flex items-center justify-center gap-1.5 ${
                      activeTab === 'history'
                        ? 'bg-btnBg text-btnText shadow-sm'
                        : 'text-muted hover:bg-blush/45 hover:text-cocoa'
                    }`}
                  >
                    <History className="w-3.5 h-3.5" /> History
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('settings')}
                    className={`px-2.5 py-1.5 rounded-xl font-medium transition inline-flex items-center justify-center gap-1 ${
                      activeTab === 'settings'
                        ? 'bg-btnBg text-btnText shadow-sm'
                        : 'text-muted hover:bg-blush/45 hover:text-cocoa'
                    }`}
                    title="Lumi Personality & Motion Settings"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Inline General Feedback Modal */}
                {feedbackOpen && (
                  <form
                    onSubmit={handleSubmitGeneralFeedback}
                    className="p-3 bg-blush/35 border-b border-roseSoft/40 space-y-2 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-cocoa">Share feedback on Dearly Guide</span>
                      <button
                        type="button"
                        onClick={() => setFeedbackOpen(false)}
                        className="text-muted hover:text-cocoa"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    {feedbackSent ? (
                      <p className="text-dusty font-medium">Thank you! Your suggestion was saved ♡</p>
                    ) : (
                      <>
                        <textarea
                          rows={2}
                          value={feedbackText}
                          onChange={(e) => setFeedbackText(e.target.value)}
                          placeholder="What felt helpful, or what could Dearly Guide explain better?"
                          className="w-full rounded-xl border border-roseSoft/60 bg-cream px-2.5 py-1.5 text-xs text-cocoa focus:outline-none focus:border-dusty"
                        />
                        <div className="flex justify-end">
                          <button
                            type="submit"
                            className="rounded-full bg-btnBg text-btnText px-3 py-1 font-medium text-[11px]"
                          >
                            Send Feedback
                          </button>
                        </div>
                      </>
                    )}
                  </form>
                )}

                {/* TAB 1: CHAT */}
                {activeTab === 'chat' && (
                  <>
                    {/* Contextual tip banner */}
                    {showContextTip && (
                      <div className="px-3.5 py-2 bg-ivory/90 border-b border-roseSoft/30 flex items-start justify-between gap-2 text-xs">
                        <div className="min-w-0">
                          <span className="font-semibold text-cocoa">{contextual.title}: </span>
                          <span className="text-muted">{contextual.text}</span>
                          {contextual.suggestedPrompt && (
                            <button
                              type="button"
                              onClick={() => sendQuestion(contextual.suggestedPrompt)}
                              className="ml-1.5 text-dusty font-medium hover:underline"
                            >
                              Show me →
                            </button>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDismissTip(contextual.tipKey)}
                          className="shrink-0 text-muted hover:text-cocoa p-0.5"
                          title="Dismiss tip"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}

                    {/* Onboarding mini progress strip */}
                    {remainingOnboarding > 0 && onOpenOnboarding && (
                      <div className="px-3.5 py-1.5 bg-blush/30 border-b border-roseSoft/25 flex items-center justify-between text-[11px] text-cocoa">
                        <span>
                          Your Dearly journey: <strong>{guideMeta.onboarding.completedCount}</strong> of{' '}
                          <strong>{guideMeta.onboarding.totalCount}</strong> steps
                        </span>
                        <button
                          type="button"
                          onClick={onOpenOnboarding}
                          className="text-dusty font-semibold hover:underline"
                        >
                          Open Checklist
                        </button>
                      </div>
                    )}

                    {/* Conversation body */}
                    <div ref={scrollRef} className="flex-1 overflow-y-auto px-3.5 py-3 space-y-3 min-h-[210px]">
                      {messages.length === 0 && (
                        <div className="space-y-3">
                          {!welcomeSkipped && (
                            <div className="rounded-2xl rounded-tl-sm bg-ivory border border-roseSoft/45 px-3.5 py-3 text-xs text-cocoa leading-relaxed space-y-2.5">
                              <p className="whitespace-pre-line">{WELCOME_INTRO}</p>
                              <div className="flex flex-wrap gap-1.5 pt-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    markIntroSeen();
                                    setActiveTab('explore');
                                  }}
                                  className="rounded-full bg-btnBg text-btnText px-3 py-1 text-[11px] font-medium hover:opacity-90"
                                >
                                  Explore Dearly Features
                                </button>
                                <button
                                  type="button"
                                  onClick={() => sendQuestion('Help me get started')}
                                  className="rounded-full bg-blush/75 text-cocoa px-3 py-1 text-[11px] font-medium hover:bg-roseSoft/60"
                                >
                                  Help Me Get Started
                                </button>
                                <button
                                  type="button"
                                  onClick={() => sendQuestion('Show me what I can do')}
                                  className="rounded-full border border-roseSoft/60 text-cocoa px-3 py-1 text-[11px] hover:bg-blush/45"
                                >
                                  Show Me What I Can Do
                                </button>
                                <button
                                  type="button"
                                  onClick={() => inputRef.current?.focus()}
                                  className="rounded-full border border-roseSoft/60 text-cocoa px-3 py-1 text-[11px] hover:bg-blush/45"
                                >
                                  Ask a Question
                                </button>
                                <button
                                  type="button"
                                  onClick={markIntroSeen}
                                  className="text-[11px] text-muted underline px-1.5 py-1"
                                >
                                  Skip intro
                                </button>
                              </div>
                            </div>
                          )}

                          {/* Suggested prompts when chat is empty */}
                          {guideMeta.starterPrompts.length > 0 && (
                            <div>
                              <p className="text-[11px] font-medium text-muted mb-1.5">Try asking:</p>
                              <div className="flex flex-wrap gap-1.5">
                                {guideMeta.starterPrompts.map((prompt) => (
                                  <button
                                    key={prompt}
                                    type="button"
                                    onClick={() => sendQuestion(prompt)}
                                    className="text-left rounded-full bg-blush/55 border border-roseSoft/45 px-2.5 py-1 text-[11px] text-cocoa hover:bg-blush transition"
                                  >
                                    {prompt}
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      )}

                      {messages.map((m) => (
                        <div
                          key={m.id}
                          className={`flex items-end gap-2 ${
                            m.role === 'user' ? 'justify-end' : 'justify-start'
                          }`}
                        >
                          {m.role !== 'user' && (
                            <div className="w-7 h-7 rounded-full bg-blush/55 border border-roseSoft/45 flex items-center justify-center shrink-0 mb-1">
                              <LumiMascot
                                size={24}
                                state="idle"
                                expression={lumiExpression}
                                personality={lumiPersonality}
                                reducedMotion={prefersReducedMotion}
                                idleAnimationsEnabled={false}
                                randomExpressionsEnabled={false}
                              />
                            </div>
                          )}

                          <div
                            className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                              m.role === 'user'
                                ? 'bg-btnBg text-btnText rounded-br-sm'
                                : 'bg-ivory border border-roseSoft/45 text-cocoa rounded-bl-sm'
                            }`}
                          >
                            <div className="whitespace-pre-line">{m.content}</div>

                            {/* Interactive Step-by-Step Tutorial */}
                            {m.tutorial && (
                              <TutorialCard tutorial={m.tutorial} onNavigate={handleNavigate} />
                            )}

                            {/* Smart Quick Actions */}
                            {Array.isArray(m.actions) && m.actions.length > 0 && (
                              <div className="mt-2.5 flex flex-wrap gap-1.5">
                                {m.actions.map((act, idx) => (
                                  <button
                                    key={`${act.label}-${idx}`}
                                    type="button"
                                    onClick={() =>
                                      act.type === 'prompt'
                                        ? sendQuestion(act.target)
                                        : handleNavigate(act.target)
                                    }
                                    className="inline-flex items-center gap-1 rounded-full bg-cream border border-roseSoft/60 px-2.5 py-1 text-[11px] font-medium text-cocoa hover:bg-blush/60 transition"
                                  >
                                    {act.label} <ArrowRight className="w-3 h-3" />
                                  </button>
                                ))}
                              </div>
                            )}

                            {/* Follow-up suggestions */}
                            {Array.isArray(m.suggestions) && m.suggestions.length > 0 && (
                              <div className="mt-2.5 pt-2 border-t border-roseSoft/30 flex flex-wrap gap-1">
                                {m.suggestions.slice(0, 3).map((sug) => (
                                  <button
                                    key={sug}
                                    type="button"
                                    onClick={() => sendQuestion(sug)}
                                    className="text-[11px] rounded-full bg-blush/45 px-2.5 py-0.5 text-cocoa hover:bg-blush/80 transition"
                                  >
                                    {sug}
                                  </button>
                                ))}
                              </div>
                            )}

                            {m.isError && lastFailedPrompt && (
                              <button
                                type="button"
                                onClick={() => sendQuestion(lastFailedPrompt)}
                                className="mt-2 inline-flex items-center gap-1 text-[11px] font-medium text-dusty hover:underline"
                              >
                                <RefreshCw className="w-3 h-3" /> Retry question
                              </button>
                            )}

                            {/* Footer: Timestamp + Helpful ratings for AI replies */}
                            <div className="mt-1.5 flex items-center justify-between gap-2 text-[10px] opacity-70">
                              <span>{formatTime(m.timestamp)}</span>
                              {m.role === 'assistant' && !m.isError && (
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => handleMessageFeedback(m.id, 'helpful', m.content)}
                                    title="Helpful"
                                    className={`p-0.5 rounded hover:text-dusty ${
                                      m.feedback === 'helpful' ? 'text-dusty font-semibold' : ''
                                    }`}
                                  >
                                    <ThumbsUp className="w-3 h-3" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleMessageFeedback(m.id, 'unhelpful', m.content)}
                                    title="Not helpful"
                                    className={`p-0.5 rounded hover:text-dusty ${
                                      m.feedback === 'unhelpful' ? 'text-dusty font-semibold' : ''
                                    }`}
                                  >
                                    <ThumbsDown className="w-3 h-3" />
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>

                          {m.role === 'user' && (
                            <div className="w-6 h-6 rounded-full overflow-hidden bg-blush text-cocoa flex items-center justify-center shrink-0 mb-1 text-[10px] font-semibold border border-roseSoft/60">
                              {user?.avatarUrl ? (
                                <img
                                  src={user.avatarUrl}
                                  alt={user.displayName || user.username}
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                (user?.displayName || user?.username || 'D')[0].toUpperCase()
                              )}
                            </div>
                          )}
                        </div>
                      ))}

                      {sending && (
                        <div className="flex items-center gap-2 text-xs text-muted px-1">
                          <div className="w-6 h-6 rounded-full bg-dusty text-cream flex items-center justify-center">
                            <Loader2 className="w-3 h-3 animate-spin" />
                          </div>
                          <div className="rounded-2xl bg-ivory border border-roseSoft/40 px-3 py-2 flex items-center gap-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-dusty animate-bounce" />
                            <span className="w-1.5 h-1.5 rounded-full bg-dusty animate-bounce [animation-delay:0.15s]" />
                            <span className="w-1.5 h-1.5 rounded-full bg-dusty animate-bounce [animation-delay:0.3s]" />
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Lumi Staged File & Save Preview Workflow */}
                    {(stagedAttachments.length > 0 || pendingAction || uploadError) && (
                      <div className="px-3 py-2.5 border-t border-roseSoft/40 bg-blush/20 space-y-2 text-xs max-h-60 overflow-y-auto">
                        {uploadError && (
                          <div className="rounded-xl bg-rose-50 border border-rose-200 px-2.5 py-1.5 text-[11px] text-rose-700 flex items-center justify-between gap-2">
                            <span>{uploadError}</span>
                            <button type="button" onClick={() => setUploadError('')} className="shrink-0">
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                        )}

                        {stagedAttachments.length > 0 && !pendingAction && (
                          <div className="space-y-2">
                            <div className="flex flex-wrap gap-1.5">
                              {stagedAttachments.map((att) => (
                                <div key={att._id} className="relative rounded-xl border border-roseSoft/50 bg-cream p-1 flex items-center gap-1.5 max-w-[165px]">
                                  {att.mediaType === 'image' ? (
                                    <img src={resolveMediaUrl(att.url)} alt={att.originalName} className="w-8 h-8 rounded-lg object-cover shrink-0" />
                                  ) : (
                                    <span className="w-8 h-8 rounded-lg bg-blush/60 flex items-center justify-center text-[10px] font-medium uppercase">
                                      {att.mediaType}
                                    </span>
                                  )}
                                  <span className="truncate text-[11px] text-cocoa">{att.originalName}</span>
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveStagedAttachment(att._id)}
                                    className="text-muted hover:text-rose-600 p-0.5"
                                    title="Remove attachment"
                                  >
                                    <X className="w-3 h-3" />
                                  </button>
                                </div>
                              ))}
                            </div>
                            <div className="space-y-1">
                              <p className="text-[11px] font-medium text-cocoa">Where should Lumi prepare this for you?</p>
                              <div className="flex flex-wrap gap-1">
                                {SAVE_DESTINATIONS.map((d) => (
                                  <button
                                    key={d.id}
                                    type="button"
                                    onClick={() => handlePrepareAction(d.id)}
                                    className={`px-2 py-1 rounded-full text-[11px] border transition ${
                                      selectedDestination === d.id
                                        ? 'bg-btnBg text-btnText border-transparent'
                                        : 'bg-cream border-roseSoft/55 text-cocoa hover:bg-blush/50'
                                    }`}
                                  >
                                    {d.label}
                                  </button>
                                ))}
                              </div>
                            </div>
                          </div>
                        )}

                        {pendingAction && (
                          <div className="rounded-2xl border border-roseSoft/60 bg-cream p-3 space-y-2">
                            {pendingAction.savedResult ? (
                              <div className="space-y-2">
                                <p className="font-semibold text-cocoa flex items-center gap-1.5">
                                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                                  {pendingAction.savedResult.message}
                                </p>
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const route = pendingAction.savedResult.destinationRoute;
                                      setPendingAction(null);
                                      handleNavigate(route);
                                    }}
                                    className="dearly-btn-primary py-1 px-3 text-[11px]"
                                  >
                                    Open Memory <ArrowRight className="w-3 h-3" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setPendingAction(null)}
                                    className="dearly-btn-soft py-1 px-3 text-[11px]"
                                  >
                                    Done
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <>
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-semibold text-cocoa">
                                    Preview before saving ({SAVE_DESTINATIONS.find((d) => d.id === pendingAction.preview.destination)?.label})
                                  </span>
                                  <span className="text-[10px] text-muted">Confirm required</span>
                                </div>
                                {pendingAction.warnings?.length > 0 && (
                                  <p className="text-[11px] text-amber-700 bg-amber-50 rounded-lg px-2 py-1">
                                    {pendingAction.warnings.join(' ')}
                                  </p>
                                )}
                                <input
                                  type="text"
                                  value={pendingAction.preview.title}
                                  onChange={(e) =>
                                    setPendingAction((prev) => ({
                                      ...prev,
                                      preview: { ...prev.preview, title: e.target.value },
                                    }))
                                  }
                                  placeholder="Title"
                                  className="dearly-input py-1.5 text-xs"
                                />
                                <textarea
                                  rows={2}
                                  value={pendingAction.preview.content}
                                  onChange={(e) =>
                                    setPendingAction((prev) => ({
                                      ...prev,
                                      preview: { ...prev.preview, content: e.target.value },
                                    }))
                                  }
                                  placeholder="Notes or caption (optional)"
                                  className="dearly-input py-1.5 text-xs"
                                />
                                {pendingAction.preview.destination === 'album_item' && (
                                  pendingAction.albums.length > 0 ? (
                                    <select
                                      value={pendingAction.preview.albumId}
                                      onChange={(e) =>
                                        setPendingAction((prev) => ({
                                          ...prev,
                                          preview: { ...prev.preview, albumId: e.target.value },
                                        }))
                                      }
                                      className="dearly-input py-1.5 text-xs"
                                    >
                                      {pendingAction.albums.map((a) => (
                                        <option key={a._id} value={a._id}>{a.title}</option>
                                      ))}
                                    </select>
                                  ) : (
                                    <input
                                      type="text"
                                      value={pendingAction.preview.newAlbumTitle}
                                      onChange={(e) =>
                                        setPendingAction((prev) => ({
                                          ...prev,
                                          preview: { ...prev.preview, newAlbumTitle: e.target.value },
                                        }))
                                      }
                                      placeholder="Name for new album"
                                      className="dearly-input py-1.5 text-xs"
                                    />
                                  )
                                )}
                                <div className="flex items-center justify-between gap-2">
                                  <select
                                    value={pendingAction.preview.visibility}
                                    onChange={(e) =>
                                      setPendingAction((prev) => ({
                                        ...prev,
                                        preview: { ...prev.preview, visibility: e.target.value },
                                      }))
                                    }
                                    className="dearly-input py-1 text-[11px] max-w-[130px]"
                                  >
                                    <option value="only_me">Only Me</option>
                                    <option value="followers">Followers</option>
                                    <option value="public">Public</option>
                                  </select>
                                  <div className="flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={handleCancelPendingAction}
                                      className="dearly-btn-soft py-1 px-2.5 text-[11px]"
                                    >
                                      Cancel
                                    </button>
                                    <button
                                      type="button"
                                      disabled={confirmingAction}
                                      onClick={handleConfirmPendingAction}
                                      className="dearly-btn-primary py-1 px-3 text-[11px]"
                                    >
                                      {confirmingAction ? <Loader2 className="w-3 h-3 animate-spin" /> : 'Confirm & Save'}
                                    </button>
                                  </div>
                                </div>
                              </>
                            )}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Input bar */}
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        sendQuestion();
                      }}
                      className="p-2.5 border-t border-roseSoft/35 bg-ivory/75 flex items-end gap-2"
                    >
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*,video/*,audio/*"
                        className="hidden"
                        onChange={(e) => handleStageFiles(e.target.files)}
                      />
                      <button
                        type="button"
                        disabled={uploadingFile}
                        onClick={() => fileInputRef.current?.click()}
                        className="w-9 h-9 rounded-full border border-roseSoft/60 bg-cream text-cocoa flex items-center justify-center hover:bg-blush/50 transition shrink-0"
                        title="Attach photo, video, or audio for Lumi"
                        aria-label="Attach media"
                      >
                        {uploadingFile ? <Loader2 className="w-4 h-4 animate-spin text-dusty" /> : <Paperclip className="w-4 h-4 text-dusty" />}
                      </button>
                      <textarea
                        ref={inputRef}
                        rows={1}
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && !e.shiftKey) {
                            e.preventDefault();
                            sendQuestion();
                          }
                        }}
                        placeholder="Ask Lumi or attach a memory..."
                        maxLength={600}
                        className="flex-1 resize-none rounded-2xl border border-roseSoft/60 bg-cream px-3.5 py-2 text-xs text-cocoa placeholder:text-muted focus:outline-none focus:border-dusty leading-relaxed"
                      />
                      <button
                        type="submit"
                        disabled={sending || !input.trim()}
                        className="w-9 h-9 rounded-full bg-btnBg text-btnText flex items-center justify-center disabled:opacity-45 hover:opacity-90 transition shrink-0"
                        aria-label="Send message"
                      >
                        <Send className="w-4 h-4" />
                      </button>
                    </form>
                  </>
                )}

                {/* TAB 2: INTERACTIVE FEATURE EXPLORER */}
                {activeTab === 'explore' && (
                  <div className="flex-1 overflow-y-auto p-3.5 space-y-3 min-h-[260px]">
                    {selectedFeature ? (
                      <div className="space-y-3 text-xs text-cocoa">
                        <button
                          type="button"
                          onClick={() => setSelectedFeature(null)}
                          className="inline-flex items-center gap-1 text-dusty font-medium hover:underline"
                        >
                          <ArrowLeft className="w-3.5 h-3.5" /> Back to all features
                        </button>
                        <div className="rounded-2xl border border-roseSoft/55 bg-ivory p-3.5 space-y-2.5">
                          <h5 className="font-serif text-base font-semibold text-cocoa">
                            {selectedFeature.name}
                          </h5>
                          <p className="text-cocoa/85 leading-relaxed">{selectedFeature.summary}</p>
                          <div className="rounded-xl bg-blush/35 px-3 py-2">
                            <span className="font-semibold">Why use it: </span>
                            <span>{selectedFeature.why}</span>
                          </div>
                          {Array.isArray(selectedFeature.steps) && selectedFeature.steps.length > 0 && (
                            <div>
                              <p className="font-semibold mb-1">Basic steps:</p>
                              <ol className="list-decimal list-inside space-y-1 text-cocoa/85">
                                {selectedFeature.steps.map((st, idx) => (
                                  <li key={idx}>{st}</li>
                                ))}
                              </ol>
                            </div>
                          )}
                          <div className="flex flex-wrap gap-2 pt-1.5">
                            <button
                              type="button"
                              onClick={() => handleNavigate(selectedFeature.route)}
                              className="inline-flex items-center gap-1 rounded-full bg-btnBg text-btnText px-3.5 py-1.5 text-xs font-medium hover:opacity-90"
                            >
                              Open {selectedFeature.name} <ArrowRight className="w-3.5 h-3.5" />
                            </button>
                            {selectedFeature.tutorialId && (
                              <button
                                type="button"
                                onClick={() => sendQuestion(`How do I use ${selectedFeature.name}?`)}
                                className="rounded-full border border-roseSoft/60 px-3 py-1.5 text-xs hover:bg-blush/50"
                              >
                                Step-by-step Tutorial
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    ) : (
                      guideMeta.explorerGroups.map((group) => (
                        <div key={group.category} className="space-y-1.5">
                          <p className="text-[11px] font-semibold uppercase tracking-wide text-dusty px-0.5">
                            {group.category}
                          </p>
                          <div className="grid grid-cols-2 gap-1.5">
                            {group.features.map((feat) => (
                              <button
                                key={feat.id}
                                type="button"
                                onClick={() => setSelectedFeature(feat)}
                                className="text-left rounded-2xl border border-roseSoft/45 bg-ivory/80 hover:bg-blush/45 hover:border-dusty/60 p-2.5 transition"
                              >
                                <p className="text-xs font-semibold text-cocoa truncate">{feat.name}</p>
                                <p className="text-[11px] text-muted line-clamp-2 mt-0.5">{feat.summary}</p>
                              </button>
                            ))}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}

                {/* TAB 3: CONVERSATION HISTORY */}
                {activeTab === 'history' && (
                  <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5 min-h-[260px] text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-cocoa">Recent Conversations</span>
                      <button
                        type="button"
                        onClick={handleStartNewChat}
                        className="inline-flex items-center gap-1 rounded-full bg-btnBg text-btnText px-2.5 py-1 text-[11px]"
                      >
                        <MessageSquarePlus className="w-3 h-3" /> New Chat
                      </button>
                    </div>

                    {user?.preferences?.saveGuideHistory === false && (
                      <div className="rounded-xl border border-roseSoft/55 bg-blush/35 p-2.5 text-[11px] text-cocoa">
                        Saving conversation history is turned off in your{' '}
                        <button
                          type="button"
                          onClick={() => handleNavigate('/app/settings')}
                          className="underline font-semibold"
                        >
                          Account Settings
                        </button>
                        .
                      </div>
                    )}

                    {loadingHistory ? (
                      <div className="flex items-center justify-center py-8 text-muted gap-2">
                        <Loader2 className="w-4 h-4 animate-spin" /> Loading chats...
                      </div>
                    ) : historyList.length === 0 ? (
                      <div className="text-center py-8 text-muted space-y-1">
                        <p>No saved chats yet ♡</p>
                        <p className="text-[11px]">Ask Dearly Guide anything to start your first chat.</p>
                      </div>
                    ) : (
                      historyList.map((conv) => (
                        <div
                          key={conv._id}
                          onClick={() => handleOpenConversation(conv._id)}
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') handleOpenConversation(conv._id);
                          }}
                          className={`rounded-2xl border p-2.5 cursor-pointer transition flex items-start justify-between gap-2 ${
                            conversationId === conv._id
                              ? 'border-dusty bg-blush/40'
                              : 'border-roseSoft/45 bg-ivory/80 hover:bg-blush/30'
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="font-semibold text-cocoa truncate">{conv.title}</p>
                            {conv.preview && (
                              <p className="text-[11px] text-muted truncate mt-0.5">{conv.preview}</p>
                            )}
                            <p className="text-[10px] text-muted mt-1">{conv.messageCount} messages</p>
                          </div>
                          <button
                            type="button"
                            onClick={(e) => handleDeleteConversation(conv._id, e)}
                            className="p-1 rounded-full text-muted hover:text-rose-700 hover:bg-blush/50 shrink-0"
                            title="Delete conversation"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                )}

                {/* TAB 4: LUMI SETTINGS */}
                {activeTab === 'settings' && (
                  <div className="flex-1 overflow-y-auto p-3 min-h-[260px]">
                    <LumiSettingsPanel compact />
                  </div>
                )}
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Hover greeting tooltip */}
      <AnimatePresence>
        {!open && hovered && (
          <motion.div
            initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="mb-2 max-w-[230px] rounded-2xl border border-roseSoft/60 bg-cream px-3 py-2 text-[11px] text-cocoa shadow-soft text-right pointer-events-none"
          >
            Hi! I&apos;m Lumi. Need help or want to save a memory?
          </motion.div>
        )}
      </AnimatePresence>

      {/* Floating button with Lumi Mascot + optional badge */}
      <button
        type="button"
        onMouseEnter={() => {
          setHovered(true);
          setLumiState('greeting');
        }}
        onMouseLeave={() => {
          setHovered(false);
          if (!sending) setLumiState('idle');
        }}
        onClick={() => {
          setOpen((v) => !v);
          setMinimized(false);
        }}
        className="relative inline-flex items-center gap-2 rounded-full bg-cream text-cocoa pl-2 pr-4 py-1.5 shadow-soft border border-roseSoft/75 hover:scale-[1.03] transition ring-2 ring-blush/60"
        aria-label="Open Lumi companion"
      >
        <LumiMascot
          size={32}
          state={hovered ? 'greeting' : lumiState}
          expression={lumiExpression}
          personality={lumiPersonality}
          reducedMotion={prefersReducedMotion}
          idleAnimationsEnabled={lumiIdleEnabled}
          randomExpressionsEnabled={lumiRandomExpr}
        />
        <span className="text-xs sm:text-sm font-medium">
          {open ? 'Lumi' : 'Ask Lumi'}
        </span>
        {(remainingOnboarding > 0 || showContextTip) && !open && (
          <span
            className="w-2.5 h-2.5 rounded-full bg-rose-400 border border-cream animate-pulse"
            title="New suggestion available"
          />
        )}
      </button>
    </div>
  );
}
