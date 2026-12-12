import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import LumiAvatar from './LumiAvatar';
import LumiChatWindow from './LumiChatWindow';
import { playLumiChime, validateClientAttachment } from './lumiConstants';

export default function LumiCompanion({ onOpenOnboarding, openSignal = 0 }) {
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [open, setOpen] = useState(false);
  const [minimized, setMinimized] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [activeTab, setActiveTab] = useState('chat');
  const [menuOpen, setMenuOpen] = useState(false);

  const [lumiConfig, setLumiConfig] = useState({
    personality: user?.preferences?.lumi?.personality || 'Sweetheart',
    randomExpressionsEnabled: user?.preferences?.lumi?.randomExpressionsEnabled ?? true,
    idleAnimationsEnabled: user?.preferences?.lumi?.idleAnimationsEnabled ?? true,
    reducedMotion: user?.preferences?.lumi?.reducedMotion ?? false,
    soundEnabled: user?.preferences?.lumi?.soundEnabled ?? false,
    externalAttachmentAnalysisConsent: false,
  });

  const [guideMeta, setGuideMeta] = useState({
    explorerGroups: [],
    starterPrompts: [],
    contextual: null,
    onboarding: null,
    aiProviderConfigured: false,
  });

  const [messages, setMessages] = useState([]);
  const [conversationId, setConversationId] = useState(null);
  const [lastTopic, setLastTopic] = useState('');
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [lastFailedPayload, setLastFailedPayload] = useState(null);
  const [welcomeSkipped, setWelcomeSkipped] = useState(false);

  const [interactionState, setInteractionState] = useState('idle');
  const [expression, setExpression] = useState('happy');

  const [stagedAttachments, setStagedAttachments] = useState([]);
  const [uploadingFiles, setUploadingFiles] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadError, setUploadError] = useState('');
  const [selectedDestination, setSelectedDestination] = useState('');
  const [pendingAction, setPendingAction] = useState(null);
  const [confirmingAction, setConfirmingAction] = useState(false);

  const [selectedFeature, setSelectedFeature] = useState(null);
  const [historyList, setHistoryList] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [feedbackText, setFeedbackText] = useState('');
  const [feedbackSent, setFeedbackSent] = useState(false);

  const scrollRef = useRef(null);
  const inputRef = useRef(null);
  const menuRef = useRef(null);
  const stateTimerRef = useRef(null);

  const prefersReducedMotion =
    Boolean(lumiConfig.reducedMotion || user?.preferences?.reducedMotionGuide) ||
    (typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  const setTransientState = useCallback((state, expr = null, durationMs = 1500) => {
    if (stateTimerRef.current) clearTimeout(stateTimerRef.current);
    setInteractionState(state);
    if (expr) setExpression(expr);
    if (durationMs > 0) {
      stateTimerRef.current = setTimeout(() => {
        setInteractionState('idle');
      }, durationMs);
    }
  }, []);

  useEffect(() => {
    return () => {
      if (stateTimerRef.current) clearTimeout(stateTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (openSignal > 0) {
      setOpen(true);
      setMinimized(false);
      setActiveTab('chat');
      setTransientState('opening', 'excited', 1400);
    }
  }, [openSignal, setTransientState]);

  useEffect(() => {
    const handler = () => {
      setOpen(true);
      setMinimized(false);
      setActiveTab('chat');
      setTransientState('opening', 'excited', 1400);
    };
    window.addEventListener('dearly:open-guide', handler);
    return () => window.removeEventListener('dearly:open-guide', handler);
  }, [setTransientState]);

  useEffect(() => {
    if (user?.preferences?.lumi) {
      setLumiConfig((prev) => ({ ...prev, ...user.preferences.lumi }));
    }
  }, [user]);

  useEffect(() => {
    const introKey = `dearly_lumi_intro_${user?._id || 'user'}`;
    if (localStorage.getItem(introKey) === '1') {
      setWelcomeSkipped(true);
    }
  }, [user?._id]);

  // Fetch FAQ context, companion config & provider availability
  useEffect(() => {
    if (!user) return;
    let active = true;
    api
      .get('/ai/faqs', { params: { page: location.pathname } })
      .then((res) => {
        if (!active) return;
        setGuideMeta({
          explorerGroups: res.data.explorerGroups || [],
          starterPrompts: res.data.starterPrompts || [],
          contextual: res.data.contextual || null,
          onboarding: res.data.onboarding || null,
          aiProviderConfigured: Boolean(res.data.aiProviderConfigured),
        });
        if (res.data.lumi) {
          setLumiConfig(res.data.lumi);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [location.pathname, user]);

  // Close menu on outside click
  useEffect(() => {
    if (!menuOpen) return;
    const onDocClick = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [menuOpen]);

  // Auto-scroll message feed
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, sending, pendingAction, open]);

  const loadConversations = useCallback(async () => {
    setLoadingHistory(true);
    try {
      const { data } = await api.get('/ai/conversations');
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
    const key = `dearly_lumi_intro_${user?._id || 'user'}`;
    localStorage.setItem(key, '1');
    setWelcomeSkipped(true);
  };

  const handlePrepareDestination = useCallback(
    async (destOverride, draftOverrides = {}) => {
      const dest = destOverride || selectedDestination || 'memory_photo';
      setSelectedDestination(dest);
      setInteractionState('thinking');
      setExpression('thinking');
      try {
        const { data } = await api.post('/ai/actions/prepare', {
          destination: dest,
          message: input.trim(),
          attachmentIds: stagedAttachments.map((a) => a._id),
          draft: draftOverrides,
          conversationId,
        });
        setPendingAction({
          preview: data.preview,
          albums: data.albums || [],
          visionBoards: data.visionBoards || [],
          warnings: data.warnings || [],
          savedResult: null,
        });
        setTransientState('idle', 'curious', 0);
      } catch (err) {
        setUploadError(err.response?.data?.message || 'Unable to prepare save preview.');
        setTransientState('error', 'sad', 1600);
      }
    },
    [selectedDestination, input, stagedAttachments, conversationId, setTransientState]
  );

  const sendQuestion = async (textOverride, payloadAttachments = null) => {
    const question = String(textOverride !== undefined ? textOverride : input).trim();
    const activeAttachments = payloadAttachments || stagedAttachments;
    if ((!question && activeAttachments.length === 0) || sending) return;

    markIntroSeen();
    setActiveTab('chat');
    setLastFailedPayload(null);

    const displayQuestion =
      question || `I attached ${activeAttachments.length} file(s) and would like to save them.`;

    const userMsg = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: displayQuestion,
      attachments: activeAttachments.map((a) => ({
        stagingId: a._id,
        originalName: a.originalName,
        mediaType: a.mediaType,
        url: a.url,
      })),
      timestamp: new Date().toISOString(),
    };

    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    if (textOverride === undefined) setInput('');
    setSending(true);
    setInteractionState('thinking');
    setExpression('thinking');

    try {
      const { data } = await api.post('/ai/chat', {
        message: displayQuestion,
        currentPage: location.pathname,
        conversationId,
        lastTopic,
        attachmentIds: activeAttachments.map((a) => a._id),
        analyzeAttachments: Boolean(lumiConfig.externalAttachmentAnalysisConsent),
        history: nextMessages.slice(-8).map((m) => ({ role: m.role, content: m.content })),
      });

      if (data.conversationId) setConversationId(data.conversationId);
      if (data.contextTopic) setLastTopic(data.contextTopic);

      setMessages((prev) => [
        ...prev,
        {
          id: data.messageId || `assistant-${Date.now()}`,
          role: 'assistant',
          content: data.answer,
          expression: data.expression || 'happy',
          personality: lumiConfig.personality,
          actions: data.actions || [],
          suggestions: data.suggestions || [],
          tutorial: data.tutorial || null,
          feedback: null,
          timestamp: new Date().toISOString(),
        },
      ]);

      if (data.preparedAction?.preview) {
        setPendingAction({
          preview: data.preparedAction.preview,
          albums: data.preparedAction.albums || [],
          visionBoards: data.preparedAction.visionBoards || [],
          warnings: data.preparedAction.warnings || [],
          savedResult: null,
        });
      }

      playLumiChime(lumiConfig.soundEnabled);
      setTransientState('responding', data.expression || 'happy', 1500);
    } catch (err) {
      setLastFailedPayload({ text: displayQuestion, attachments: activeAttachments });
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          isError: true,
          expression: 'sad',
          content:
            err.response?.data?.message ||
            'Connection paused briefly — your message and files are preserved so you can retry.',
          timestamp: new Date().toISOString(),
        },
      ]);
      setTransientState('error', 'sad', 1800);
    } finally {
      setSending(false);
    }
  };

  const handleFilesSelected = async (files) => {
    setUploadError('');
    for (const f of files) {
      const errMsg = validateClientAttachment(f);
      if (errMsg) {
        setUploadError(errMsg);
        setTransientState('error', 'sad', 1600);
        return;
      }
    }

    setUploadingFiles(true);
    setUploadProgress(12);
    setInteractionState('uploading');
    setExpression('focused');

    try {
      const fd = new FormData();
      files.slice(0, 6).forEach((f) => fd.append('files', f));
      const { data } = await api.post('/ai/attachments', fd, {
        onUploadProgress: (evt) => {
          if (evt.total) {
            setUploadProgress(Math.round((evt.loaded / evt.total) * 100));
          }
        },
      });
      const uploaded = data.attachments || (data.attachment ? [data.attachment] : []);
      setStagedAttachments((prev) => [...prev, ...uploaded]);
      if (!selectedDestination && uploaded[0]) {
        const mt = uploaded[0].mediaType;
        setSelectedDestination(
          mt === 'video' ? 'memory_video' : mt === 'audio' ? 'voice_note' : mt === 'document' ? 'journal' : 'memory_photo'
        );
      }
      setTransientState('receiving_attachment', 'curious', 1300);
    } catch (err) {
      setUploadError(
        err.response?.data?.message || 'Upload failed. Please verify format and try again.'
      );
      setTransientState('error', 'sad', 1600);
    } finally {
      setUploadingFiles(false);
      setUploadProgress(0);
    }
  };

  const handleRemoveAttachment = async (attId) => {
    setStagedAttachments((prev) => prev.filter((a) => a._id !== attId));
    try {
      await api.delete(`/ai/attachments/${attId}`);
    } catch {
      // ignore if already removed
    }
  };

  const handleConfirmAction = async () => {
    if (!pendingAction?.preview || confirmingAction) return;
    setConfirmingAction(true);
    setInteractionState('thinking');
    setExpression('focused');
    try {
      const { preview } = pendingAction;
      const { data } = await api.post('/ai/actions/confirm', {
        confirmed: true,
        destination: preview.destination,
        attachmentIds: stagedAttachments.map((a) => a._id),
        conversationId,
        data: {
          title: preview.title,
          content: preview.content,
          tags: preview.tags,
          memoryDate: preview.memoryDate,
          visibility: preview.visibility,
          allowedUsernames: preview.allowedUsernames,
          albumId: preview.albumId,
          newAlbumTitle: preview.newAlbumTitle,
          visionBoardId: preview.visionBoardId,
          mood: preview.mood,
          jarCategory: preview.jarCategory,
          collectionCategory: preview.collectionCategory,
        },
      });
      setStagedAttachments([]);
      setSelectedDestination('');
      setPendingAction((prev) => (prev ? { ...prev, savedResult: data } : null));
      playLumiChime(lumiConfig.soundEnabled);
      setTransientState('success', 'loving', 2000);
    } catch (err) {
      setUploadError(err.response?.data?.message || 'Could not save memory. You can edit details and retry.');
      setTransientState('error', 'sad', 1800);
    } finally {
      setConfirmingAction(false);
    }
  };

  const handleCancelAction = async () => {
    const ids = stagedAttachments.map((a) => a._id);
    setPendingAction(null);
    setStagedAttachments([]);
    setSelectedDestination('');
    try {
      await api.post('/ai/actions/cancel', { conversationId, attachmentIds: ids });
    } catch {
      // ignore cleanup error
    }
    setTransientState('idle', 'calm', 0);
  };

  const handleStartNewChat = () => {
    setMenuOpen(false);
    setMessages([]);
    setConversationId(null);
    setLastTopic('');
    setLastFailedPayload(null);
    setPendingAction(null);
    setStagedAttachments([]);
    setActiveTab('chat');
    setTransientState('greeting', 'happy', 1200);
  };

  const handleClearHistory = async () => {
    setMenuOpen(false);
    try {
      await api.delete('/ai/conversations');
      setHistoryList([]);
      setMessages([]);
      setConversationId(null);
      setLastTopic('');
      setPendingAction(null);
    } catch {
      // ignore
    }
  };

  const handleOpenConversation = async (id) => {
    try {
      const { data } = await api.get(`/ai/conversations/${id}`);
      const conv = data.conversation;
      if (!conv) return;
      setConversationId(conv._id);
      setLastTopic(conv.lastTopic || '');
      setMessages(
        (conv.messages || []).map((m) => ({
          id: m._id || `${m.role}-${m.timestamp}`,
          role: m.role,
          content: m.content,
          attachments: m.attachments || [],
          expression: m.expression || 'happy',
          personality: m.personality || lumiConfig.personality,
          actions: m.actions || [],
          suggestions: m.suggestions || [],
          tutorial: m.tutorial || null,
          feedback: m.feedback || null,
          timestamp: m.timestamp,
        }))
      );
      if (conv.pendingAction?.status === 'awaiting_confirmation' && conv.pendingAction?.draft) {
        setPendingAction({ preview: conv.pendingAction.draft, albums: [], visionBoards: [], warnings: [], savedResult: null });
      } else {
        setPendingAction(null);
      }
      setActiveTab('chat');
    } catch {
      // ignore
    }
  };

  const handleDeleteConversation = async (id, e) => {
    e.stopPropagation();
    try {
      await api.delete(`/ai/conversations/${id}`);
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
    setMessages((prev) => prev.map((m) => (m.id === msgId ? { ...m, feedback: rating } : m)));
    try {
      await api.post('/ai/feedback', {
        conversationId,
        messageId: msgId,
        rating,
        promptContext: String(promptCtx || '').slice(0, 120),
      });
    } catch {
      // optimistic UI
    }
  };

  const handleSubmitGeneralFeedback = async (e) => {
    e.preventDefault();
    if (!feedbackText.trim()) return;
    try {
      await api.post('/ai/feedback', {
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
      }, 1400);
    } catch {
      // ignore
    }
  };

  const handleDismissTip = async (tipKey) => {
    if (!tipKey) return;
    setGuideMeta((prev) => ({
      ...prev,
      onboarding: prev.onboarding
        ? { ...prev.onboarding, dismissedTips: [...(prev.onboarding.dismissedTips || []), tipKey] }
        : prev.onboarding,
    }));
    try {
      await api.post('/ai/onboarding/tip-dismiss', { tipKey });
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
    <div className="fixed bottom-16 sm:bottom-5 right-3 sm:right-5 z-40 flex flex-col items-end">
      <AnimatePresence>
        {open && (
          <LumiChatWindow
            minimized={minimized}
            setMinimized={setMinimized}
            onClose={() => setOpen(false)}
            activeTab={activeTab}
            setActiveTab={setActiveTab}
            menuOpen={menuOpen}
            setMenuOpen={setMenuOpen}
            menuRef={menuRef}
            lumiConfig={lumiConfig}
            aiProviderConfigured={guideMeta.aiProviderConfigured}
            interactionState={interactionState}
            expression={expression}
            reducedMotion={prefersReducedMotion}
            guideMeta={guideMeta}
            user={user}
            messages={messages}
            conversationId={conversationId}
            input={input}
            setInput={setInput}
            sending={sending}
            welcomeSkipped={welcomeSkipped}
            onSkipWelcome={markIntroSeen}
            onOpenOnboarding={onOpenOnboarding}
            onDismissTip={handleDismissTip}
            stagedAttachments={stagedAttachments}
            uploadingFiles={uploadingFiles}
            uploadProgress={uploadProgress}
            uploadError={uploadError}
            setUploadError={setUploadError}
            selectedDestination={selectedDestination}
            pendingAction={pendingAction}
            confirmingAction={confirmingAction}
            lastFailedPayload={lastFailedPayload}
            onRetryLastFailed={() =>
              lastFailedPayload && sendQuestion(lastFailedPayload.text, lastFailedPayload.attachments)
            }
            selectedFeature={selectedFeature}
            setSelectedFeature={setSelectedFeature}
            historyList={historyList}
            loadingHistory={loadingHistory}
            feedbackOpen={feedbackOpen}
            setFeedbackOpen={setFeedbackOpen}
            feedbackText={feedbackText}
            setFeedbackText={setFeedbackText}
            feedbackSent={feedbackSent}
            onSubmitFeedback={handleSubmitGeneralFeedback}
            scrollRef={scrollRef}
            inputRef={inputRef}
            onSendQuestion={(q) => sendQuestion(q)}
            onStartNewChat={handleStartNewChat}
            onClearHistory={handleClearHistory}
            onOpenConversation={handleOpenConversation}
            onDeleteConversation={handleDeleteConversation}
            onMessageFeedback={handleMessageFeedback}
            onFilesSelected={handleFilesSelected}
            onRemoveAttachment={handleRemoveAttachment}
            onPrepareDestination={handlePrepareDestination}
            onChangePendingPreview={(patch) =>
              setPendingAction((prev) => (prev ? { ...prev, preview: { ...prev.preview, ...patch } } : prev))
            }
            onConfirmAction={handleConfirmAction}
            onCancelAction={handleCancelAction}
            onDoneAction={() => setPendingAction(null)}
            onListeningChange={(active) =>
              setInteractionState((prev) =>
                prev === 'thinking' || prev === 'uploading' ? prev : active ? 'listening' : 'idle'
              )
            }
            onSettingsUpdated={(updated) => setLumiConfig((prev) => ({ ...prev, ...updated }))}
            onNavigate={(route) => route && navigate(route)}
          />
        )}
      </AnimatePresence>

      {/* Hover greeting */}
      <AnimatePresence>
        {!open && hovered && (
          <motion.div
            initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="mb-2 max-w-[235px] rounded-2xl border border-roseSoft/60 bg-cream px-3 py-2 text-[11px] text-cocoa shadow-soft text-right pointer-events-none"
          >
            Hi! I&apos;m Lumi ({lumiConfig.personality}). Ready to explore or save memories?
          </motion.div>
        )}
      </AnimatePresence>

      {/* Floating Lumi Launcher */}
      <button
        type="button"
        onMouseEnter={() => {
          setHovered(true);
          setTransientState('greeting', 'excited', 1600);
        }}
        onMouseLeave={() => {
          setHovered(false);
          if (!sending) setInteractionState('idle');
        }}
        onClick={() => {
          setOpen((v) => !v);
          setMinimized(false);
          if (!open) setTransientState('opening', 'excited', 1400);
        }}
        className="relative inline-flex items-center gap-2 rounded-full bg-cream text-cocoa pl-2 pr-4 py-1.5 shadow-soft border border-roseSoft/75 hover:scale-[1.03] transition ring-2 ring-blush/60 min-h-[44px]"
        aria-label="Open Lumi companion"
      >
        <LumiAvatar
          size={32}
          interactionState={hovered ? 'greeting' : interactionState}
          expression={expression}
          personality={lumiConfig.personality}
          reducedMotion={prefersReducedMotion}
          idleAnimationsEnabled={lumiConfig.idleAnimationsEnabled}
          randomExpressionsEnabled={lumiConfig.randomExpressionsEnabled}
        />
        <span className="text-xs sm:text-sm font-medium">{open ? 'Lumi' : 'Ask Lumi'}</span>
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
