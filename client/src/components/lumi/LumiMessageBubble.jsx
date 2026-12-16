import { useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, FileText, RefreshCw, ThumbsDown, ThumbsUp } from 'lucide-react';
import { resolveMediaUrl } from '../../services/api';
import LumiAvatar from './LumiAvatar';
import LumiSafeText from './LumiSafeText';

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
            <span>You&apos;re ready to try {tutorial.title}!</span>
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
                  Finish ♡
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

export default function LumiMessageBubble({
  message,
  user,
  personality = 'Sweetheart',
  reducedMotion = false,
  lastFailedPayload = null,
  onNavigate,
  onSendQuestion,
  onPrepareDestination,
  onFeedback,
  onRetry,
}) {
  const isUser = message.role === 'user';

  return (
    <div className={`flex items-end gap-2 ${isUser ? 'justify-end' : 'justify-start'}`}>
      {!isUser && (
        <div className="w-7 h-7 rounded-full bg-blush/55 border border-roseSoft/45 flex items-center justify-center shrink-0 mb-1">
          <LumiAvatar
            size={24}
            expression={message.expression || 'happy'}
            personality={message.personality || personality}
            interactionState="idle"
            reducedMotion={reducedMotion}
            idleAnimationsEnabled={false}
            randomExpressionsEnabled={false}
          />
        </div>
      )}

      <div
        className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
          isUser
            ? 'bg-btnBg text-btnText rounded-br-sm'
            : 'bg-ivory border border-roseSoft/45 text-cocoa rounded-bl-sm'
        }`}
      >
        {/* User message attached file badges */}
        {Array.isArray(message.attachments) && message.attachments.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mb-2">
            {message.attachments.map((att, idx) => (
              <span
                key={`${att.stagingId || att.originalName}-${idx}`}
                className="inline-flex items-center gap-1 rounded-xl bg-cream/25 border border-white/30 px-2 py-0.5 text-[10px]"
              >
                {att.mediaType === 'image' && att.url ? (
                  <img
                    src={resolveMediaUrl(att.url)}
                    alt={att.originalName}
                    className="w-4 h-4 rounded object-cover"
                  />
                ) : (
                  <FileText className="w-3 h-3" />
                )}
                <span className="max-w-[110px] truncate">{att.originalName}</span>
              </span>
            ))}
          </div>
        )}

        <LumiSafeText text={message.content} />

        {message.tutorial && (
          <TutorialCard tutorial={message.tutorial} onNavigate={onNavigate} />
        )}

        {Array.isArray(message.actions) && message.actions.length > 0 && (
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {message.actions.map((act, idx) => (
              <button
                key={`${act.label}-${idx}`}
                type="button"
                onClick={() => {
                  if (act.type === 'prepare_destination') {
                    onPrepareDestination(act.target);
                  } else if (act.type === 'prompt') {
                    onSendQuestion(act.target);
                  } else {
                    onNavigate(act.target);
                  }
                }}
                className="inline-flex items-center gap-1 rounded-full bg-cream border border-roseSoft/60 px-2.5 py-1 text-[11px] font-medium text-cocoa hover:bg-blush/60 transition"
              >
                {act.label} <ArrowRight className="w-3 h-3" />
              </button>
            ))}
          </div>
        )}

        {Array.isArray(message.suggestions) && message.suggestions.length > 0 && (
          <div className="mt-2.5 pt-2 border-t border-roseSoft/30 flex flex-wrap gap-1">
            {message.suggestions.slice(0, 3).map((sug) => (
              <button
                key={sug}
                type="button"
                onClick={() => onSendQuestion(sug)}
                className="text-[11px] rounded-full bg-blush/45 px-2.5 py-0.5 text-cocoa hover:bg-blush/80 transition"
              >
                {sug}
              </button>
            ))}
          </div>
        )}

        {message.isError && lastFailedPayload && (
          <button
            type="button"
            onClick={onRetry}
            className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-dusty hover:underline"
          >
            <RefreshCw className="w-3 h-3" /> Retry message
          </button>
        )}

        <div className="mt-1.5 flex items-center justify-between gap-2 text-[10px] opacity-70">
          <span>{formatTime(message.timestamp)}</span>
          {!isUser && !message.isError && (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => onFeedback(message.id, 'helpful', message.content)}
                title="Helpful"
                className={`p-0.5 rounded hover:text-dusty ${
                  message.feedback === 'helpful' ? 'text-dusty font-semibold' : ''
                }`}
              >
                <ThumbsUp className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => onFeedback(message.id, 'unhelpful', message.content)}
                title="Not helpful"
                className={`p-0.5 rounded hover:text-dusty ${
                  message.feedback === 'unhelpful' ? 'text-dusty font-semibold' : ''
                }`}
              >
                <ThumbsDown className="w-3 h-3" />
              </button>
            </div>
          )}
        </div>
      </div>

      {isUser && (
        <div className="w-6 h-6 rounded-full overflow-hidden bg-blush text-cocoa flex items-center justify-center shrink-0 mb-1 text-[10px] font-semibold border border-roseSoft/60">
          {user?.avatarUrl ? (
            <img src={user.avatarUrl} alt={user.name || user.username} className="w-full h-full object-cover" />
          ) : (
            (user?.name || user?.username || 'D')[0].toUpperCase()
          )}
        </div>
      )}
    </div>
  );
}
