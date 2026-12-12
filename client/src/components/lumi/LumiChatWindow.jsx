import { motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Compass,
  History,
  Loader2,
  MessageSquarePlus,
  Minimize2,
  MoreVertical,
  SlidersHorizontal,
  Sparkles,
  ThumbsUp,
  Trash2,
  X,
} from 'lucide-react';
import LumiAvatar from './LumiAvatar';
import LumiMessageList from './LumiMessageList';
import LumiInput from './LumiInput';
import LumiAttachmentPreview from './LumiAttachmentPreview';
import LumiUploadProgress from './LumiUploadProgress';
import LumiActionConfirmation from './LumiActionConfirmation';
import LumiErrorMessage from './LumiErrorMessage';
import LumiCompanionSettings from './LumiCompanionSettings';

export default function LumiChatWindow({
  minimized,
  setMinimized,
  onClose,
  activeTab,
  setActiveTab,
  menuOpen,
  setMenuOpen,
  menuRef,
  lumiConfig,
  aiProviderConfigured,
  interactionState,
  expression,
  reducedMotion,
  guideMeta,
  user,
  messages,
  conversationId,
  input,
  setInput,
  sending,
  welcomeSkipped,
  onSkipWelcome,
  onOpenOnboarding,
  onDismissTip,
  stagedAttachments,
  uploadingFiles,
  uploadProgress,
  uploadError,
  setUploadError,
  selectedDestination,
  pendingAction,
  confirmingAction,
  lastFailedPayload,
  onRetryLastFailed,
  selectedFeature,
  setSelectedFeature,
  historyList,
  loadingHistory,
  feedbackOpen,
  setFeedbackOpen,
  feedbackText,
  setFeedbackText,
  feedbackSent,
  onSubmitFeedback,
  scrollRef,
  inputRef,
  onSendQuestion,
  onStartNewChat,
  onClearHistory,
  onOpenConversation,
  onDeleteConversation,
  onMessageFeedback,
  onFilesSelected,
  onRemoveAttachment,
  onPrepareDestination,
  onChangePendingPreview,
  onConfirmAction,
  onCancelAction,
  onDoneAction,
  onListeningChange,
  onSettingsUpdated,
  onNavigate,
}) {
  const contextual = guideMeta.contextual;
  const dismissedTips = guideMeta.onboarding?.dismissedTips || [];
  const showContextTip = contextual && !dismissedTips.includes(contextual.tipKey);
  const remainingOnboarding =
    guideMeta.onboarding && !guideMeta.onboarding.dismissedPermanent
      ? Math.max(0, (guideMeta.onboarding.totalCount || 7) - (guideMeta.onboarding.completedCount || 0))
      : 0;

  return (
    <motion.div
      initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 18, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.96 }}
      transition={{ duration: reducedMotion ? 0 : 0.2 }}
      className="mb-3 w-[calc(100vw-1.5rem)] sm:w-[415px] rounded-3xl border border-roseSoft/70 bg-cream shadow-soft overflow-hidden flex flex-col"
      style={{ maxHeight: minimized ? 'auto' : 'min(84vh, 650px)' }}
    >
      {/* Header */}
      <div className="px-4 py-3 bg-gradient-to-r from-blush/85 via-lavender/65 to-ivory border-b border-roseSoft/40 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="relative w-10 h-10 rounded-full bg-cream/95 border border-roseSoft/60 flex items-center justify-center shadow-sm shrink-0">
            <LumiAvatar
              size={36}
              interactionState={interactionState}
              expression={expression}
              personality={lumiConfig.personality}
              reducedMotion={reducedMotion}
              idleAnimationsEnabled={lumiConfig.idleAnimationsEnabled}
              randomExpressionsEnabled={lumiConfig.randomExpressionsEnabled}
            />
            <span
              className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-500 border-2 border-cream"
              title="Ready"
            />
          </div>
          <div className="min-w-0">
            <h4 className="font-serif text-base font-semibold text-cocoa leading-tight flex items-center gap-1.5">
              Lumi
              <span className="text-[10px] font-sans font-normal px-2 py-0.5 rounded-full bg-cream/85 text-dusty">
                {lumiConfig.personality}
              </span>
            </h4>
            <p className="text-[11px] text-muted truncate">Your personal Dearly companion</p>
          </div>
        </div>

        <div className="flex items-center gap-1 relative" ref={menuRef}>
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            className="p-1.5 rounded-full text-muted hover:bg-cream/80 hover:text-cocoa transition"
            aria-label="Lumi options"
            title="Options"
          >
            <MoreVertical className="w-4 h-4" />
          </button>

          {menuOpen && (
            <div className="absolute right-0 top-9 w-52 rounded-2xl border border-roseSoft/60 bg-cream shadow-soft py-1.5 z-50 text-xs text-cocoa">
              <button
                type="button"
                onClick={onStartNewChat}
                className="w-full px-3.5 py-2 text-left hover:bg-blush/45 flex items-center gap-2"
              >
                <MessageSquarePlus className="w-3.5 h-3.5 text-dusty" /> Start new conversation
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  setActiveTab('settings');
                }}
                className="w-full px-3.5 py-2 text-left hover:bg-blush/45 flex items-center gap-2"
              >
                <SlidersHorizontal className="w-3.5 h-3.5 text-dusty" /> Lumi personality &amp; settings
              </button>
              <button
                type="button"
                onClick={onClearHistory}
                className="w-full px-3.5 py-2 text-left hover:bg-blush/45 flex items-center gap-2"
              >
                <Trash2 className="w-3.5 h-3.5 text-dusty" /> Clear conversation history
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onNavigate('/app/help');
                }}
                className="w-full px-3.5 py-2 text-left hover:bg-blush/45 flex items-center gap-2"
              >
                <BookOpen className="w-3.5 h-3.5 text-dusty" /> Open Help Centre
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
                  <Sparkles className="w-3.5 h-3.5 text-dusty" /> Getting started checklist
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
                <ThumbsUp className="w-3.5 h-3.5 text-dusty" /> Give feedback
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setMinimized((v) => !v)}
            className="p-1.5 rounded-full text-muted hover:bg-cream/80 hover:text-cocoa transition"
            aria-label={minimized ? 'Expand Lumi' : 'Minimise Lumi'}
          >
            <Minimize2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full text-muted hover:bg-cream/80 hover:text-cocoa transition"
            aria-label="Close Lumi"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {!minimized && (
        <>
          {/* Compact 4-Tab Bar */}
          <div className="px-3 pt-2 pb-1.5 bg-ivory/75 border-b border-roseSoft/30 flex items-center gap-1.5 text-xs">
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
              className={`px-2.5 py-1.5 rounded-xl font-medium transition inline-flex items-center justify-center ${
                activeTab === 'settings'
                  ? 'bg-btnBg text-btnText shadow-sm'
                  : 'text-muted hover:bg-blush/45 hover:text-cocoa'
              }`}
              title="Lumi Settings"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
            </button>
          </div>

          {feedbackOpen && (
            <form onSubmit={onSubmitFeedback} className="p-3 bg-blush/35 border-b border-roseSoft/40 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-cocoa">Share feedback with Lumi</span>
                <button type="button" onClick={() => setFeedbackOpen(false)} className="text-muted hover:text-cocoa">
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              {feedbackSent ? (
                <p className="text-dusty font-medium">Thank you! Your note was saved ♡</p>
              ) : (
                <>
                  <textarea
                    rows={2}
                    value={feedbackText}
                    onChange={(e) => setFeedbackText(e.target.value)}
                    placeholder="What worked well or could feel smoother?"
                    className="w-full rounded-xl border border-roseSoft/60 bg-cream px-2.5 py-1.5 text-xs text-cocoa focus:outline-none focus:border-dusty"
                  />
                  <div className="flex justify-end">
                    <button type="submit" className="rounded-full bg-btnBg text-btnText px-3 py-1 font-medium text-[11px]">
                      Send Feedback
                    </button>
                  </div>
                </>
              )}
            </form>
          )}

          {activeTab === 'chat' && (
            <>
              {!aiProviderConfigured && (
                <div className="px-3.5 py-1.5 bg-blush/30 border-b border-roseSoft/25 text-[11px] text-cocoa/85">
                  Dearly Guided Mode active — set `OPENAI_API_KEY` or `GEMINI_API_KEY` on the server for open-ended LLM conversation. Saving memories & feature guides work live.
                </div>
              )}

              {showContextTip && (
                <div className="px-3.5 py-2 bg-ivory/90 border-b border-roseSoft/30 flex items-start justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <span className="font-semibold text-cocoa">{contextual.title}: </span>
                    <span className="text-muted">{contextual.text}</span>
                    {contextual.suggestedPrompt && (
                      <button
                        type="button"
                        onClick={() => onSendQuestion(contextual.suggestedPrompt)}
                        className="ml-1.5 text-dusty font-medium hover:underline"
                      >
                        Ask Lumi →
                      </button>
                    )}
                  </div>
                  <button type="button" onClick={() => onDismissTip(contextual.tipKey)} className="shrink-0 text-muted p-0.5">
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {remainingOnboarding > 0 && onOpenOnboarding && (
                <div className="px-3.5 py-1.5 bg-blush/25 border-b border-roseSoft/25 flex items-center justify-between text-[11px] text-cocoa">
                  <span>
                    Journey progress: <strong>{guideMeta.onboarding.completedCount}</strong> of{' '}
                    <strong>{guideMeta.onboarding.totalCount}</strong>
                  </span>
                  <button type="button" onClick={onOpenOnboarding} className="text-dusty font-semibold hover:underline">
                    Checklist
                  </button>
                </div>
              )}

              <LumiMessageList
                scrollRef={scrollRef}
                messages={messages}
                user={user}
                personality={lumiConfig.personality}
                reducedMotion={reducedMotion}
                sending={sending}
                welcomeSkipped={welcomeSkipped}
                starterPrompts={guideMeta.starterPrompts}
                lastFailedPayload={lastFailedPayload}
                onSkipWelcome={onSkipWelcome}
                onOpenExplore={() => setActiveTab('explore')}
                onFocusInput={() => inputRef.current?.focus()}
                onNavigate={onNavigate}
                onSendQuestion={onSendQuestion}
                onPrepareDestination={onPrepareDestination}
                onFeedback={onMessageFeedback}
                onRetry={onRetryLastFailed}
              />

              {/* Staging Attachments + Upload Progress + Confirmation Tray */}
              {(stagedAttachments.length > 0 || uploadingFiles || pendingAction || uploadError) && (
                <div className="px-3 py-2.5 border-t border-roseSoft/40 bg-blush/20 space-y-2 max-h-64 overflow-y-auto">
                  {uploadError && (
                    <LumiErrorMessage message={uploadError} onDismiss={() => setUploadError('')} />
                  )}

                  {uploadingFiles && (
                    <LumiUploadProgress progress={uploadProgress} label="Staging attachment securely..." />
                  )}

                  {!pendingAction && (
                    <LumiAttachmentPreview
                      attachments={stagedAttachments}
                      selectedDestination={selectedDestination}
                      onRemove={onRemoveAttachment}
                      onSelectDestination={onPrepareDestination}
                    />
                  )}

                  {pendingAction && (
                    <LumiActionConfirmation
                      pendingAction={pendingAction}
                      confirming={confirmingAction}
                      onChangePreview={onChangePendingPreview}
                      onSwitchDestination={onPrepareDestination}
                      onConfirm={onConfirmAction}
                      onCancel={onCancelAction}
                      onNavigate={onNavigate}
                      onDone={onDoneAction}
                    />
                  )}
                </div>
              )}

              <LumiInput
                inputRef={inputRef}
                value={input}
                onChange={setInput}
                onSubmit={() => onSendQuestion()}
                onFilesSelected={onFilesSelected}
                onListeningChange={onListeningChange}
                uploading={uploadingFiles}
                sending={sending}
                hasAttachments={stagedAttachments.length > 0}
              />
            </>
          )}

          {activeTab === 'explore' && (
            <div className="flex-1 overflow-y-auto p-3.5 space-y-3 min-h-[260px]">
              {selectedFeature ? (
                <div className="space-y-3 text-xs text-cocoa">
                  <button
                    type="button"
                    onClick={() => setSelectedFeature(null)}
                    className="inline-flex items-center gap-1 text-dusty font-medium hover:underline"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" /> Back to features
                  </button>
                  <div className="rounded-2xl border border-roseSoft/55 bg-ivory p-3.5 space-y-2.5">
                    <h5 className="font-serif text-base font-semibold text-cocoa">{selectedFeature.name}</h5>
                    <p className="text-cocoa/85 leading-relaxed">{selectedFeature.summary}</p>
                    <div className="rounded-xl bg-blush/35 px-3 py-2">
                      <span className="font-semibold">Why use it: </span>
                      <span>{selectedFeature.why}</span>
                    </div>
                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => onNavigate(selectedFeature.route)}
                        className="dearly-btn-primary py-1.5 px-3.5 text-xs"
                      >
                        Open {selectedFeature.name} <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                      {selectedFeature.tutorialId && (
                        <button
                          type="button"
                          onClick={() => onSendQuestion(`How do I use ${selectedFeature.name}?`)}
                          className="dearly-btn-soft py-1.5 px-3 text-xs"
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
                          className="text-left rounded-2xl border border-roseSoft/45 bg-ivory/80 hover:bg-blush/45 p-2.5 transition"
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

          {activeTab === 'history' && (
            <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5 min-h-[260px] text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-cocoa">Recent Lumi Conversations</span>
                <button type="button" onClick={onStartNewChat} className="dearly-btn-primary py-1 px-2.5 text-[11px]">
                  <MessageSquarePlus className="w-3 h-3" /> New Chat
                </button>
              </div>

              {loadingHistory ? (
                <div className="flex items-center justify-center py-8 text-muted gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" /> Loading conversations...
                </div>
              ) : historyList.length === 0 ? (
                <div className="text-center py-8 text-muted space-y-1">
                  <p>No saved conversations yet ♡</p>
                  <p className="text-[11px]">Start chatting with Lumi to see history here.</p>
                </div>
              ) : (
                historyList.map((conv) => (
                  <div
                    key={conv._id}
                    onClick={() => onOpenConversation(conv._id)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') onOpenConversation(conv._id);
                    }}
                    className={`rounded-2xl border p-2.5 cursor-pointer transition flex items-start justify-between gap-2 ${
                      conversationId === conv._id
                        ? 'border-dusty bg-blush/40'
                        : 'border-roseSoft/45 bg-ivory/80 hover:bg-blush/30'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-cocoa truncate">{conv.title}</p>
                      {conv.preview && <p className="text-[11px] text-muted truncate mt-0.5">{conv.preview}</p>}
                      <p className="text-[10px] text-muted mt-1">{conv.messageCount} messages</p>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => onDeleteConversation(conv._id, e)}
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

          {activeTab === 'settings' && (
            <div className="flex-1 overflow-y-auto p-3 min-h-[260px]">
              <LumiCompanionSettings compact onSettingsUpdated={onSettingsUpdated} />
            </div>
          )}
        </>
      )}
    </motion.div>
  );
}
