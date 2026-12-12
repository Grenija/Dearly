import LumiMessageBubble from './LumiMessageBubble';
import LumiTypingIndicator from './LumiTypingIndicator';
import { LUMI_PERSONALITIES } from './lumiConstants';

export default function LumiMessageList({
  scrollRef,
  messages,
  user,
  personality = 'Sweetheart',
  reducedMotion = false,
  sending = false,
  welcomeSkipped = false,
  starterPrompts = [],
  lastFailedPayload = null,
  onSkipWelcome,
  onOpenExplore,
  onFocusInput,
  onNavigate,
  onSendQuestion,
  onPrepareDestination,
  onFeedback,
  onRetry,
}) {
  const personaMeta = LUMI_PERSONALITIES.find((p) => p.id === personality) || LUMI_PERSONALITIES[0];

  return (
    <div ref={scrollRef} className="flex-1 overflow-y-auto px-3.5 py-3 space-y-3 min-h-[210px]">
      {messages.length === 0 && (
        <div className="space-y-3">
          {!welcomeSkipped && (
            <div className="rounded-2xl rounded-tl-sm bg-ivory border border-roseSoft/45 px-3.5 py-3 text-xs text-cocoa leading-relaxed space-y-2.5">
              <p className="font-semibold text-cocoa">
                Hello! ♡ I&apos;m Lumi ({personaMeta.label})
              </p>
              <p className="whitespace-pre-line text-cocoa/90">{personaMeta.samplePreview}</p>
              <div className="flex flex-wrap gap-1.5 pt-1">
                <button
                  type="button"
                  onClick={onOpenExplore}
                  className="rounded-full bg-btnBg text-btnText px-3 py-1 text-[11px] font-medium hover:opacity-90"
                >
                  Explore Dearly
                </button>
                <button
                  type="button"
                  onClick={() => onSendQuestion('Help me get started')}
                  className="rounded-full bg-blush/75 text-cocoa px-3 py-1 text-[11px] font-medium hover:bg-roseSoft/60"
                >
                  Help Me Get Started
                </button>
                <button
                  type="button"
                  onClick={onFocusInput}
                  className="rounded-full border border-roseSoft/60 text-cocoa px-3 py-1 text-[11px] hover:bg-blush/45"
                >
                  Ask a Question
                </button>
                <button
                  type="button"
                  onClick={onSkipWelcome}
                  className="text-[11px] text-muted underline px-1.5 py-1"
                >
                  Skip intro
                </button>
              </div>
            </div>
          )}

          {starterPrompts.length > 0 && (
            <div>
              <p className="text-[11px] font-medium text-muted mb-1.5">Try asking Lumi:</p>
              <div className="flex flex-wrap gap-1.5">
                {starterPrompts.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => onSendQuestion(prompt)}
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
        <LumiMessageBubble
          key={m.id}
          message={m}
          user={user}
          personality={personality}
          reducedMotion={reducedMotion}
          lastFailedPayload={lastFailedPayload}
          onNavigate={onNavigate}
          onSendQuestion={onSendQuestion}
          onPrepareDestination={onPrepareDestination}
          onFeedback={onFeedback}
          onRetry={onRetry}
        />
      ))}

      {sending && <LumiTypingIndicator personality={personality} reducedMotion={reducedMotion} />}
    </div>
  );
}
