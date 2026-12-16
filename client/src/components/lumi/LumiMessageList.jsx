import LumiMessageBubble from './LumiMessageBubble';
import LumiTypingIndicator from './LumiTypingIndicator';

export default function LumiMessageList({
  scrollRef,
  messages,
  user,
  personality = 'Sweetheart',
  reducedMotion = false,
  sending = false,
  proactiveGreeting = '',
  lastFailedPayload = null,
  onNavigate,
  onSendQuestion,
  onPrepareDestination,
  onFeedback,
  onRetry,
}) {
  const openingText =
    proactiveGreeting || "Hey! ♡ How are you today? What's on your mind?";

  return (
    <div ref={scrollRef} className="flex-1 overflow-y-auto px-3.5 py-3 space-y-3 min-h-[210px]">
      {messages.length === 0 && (
        <LumiMessageBubble
          message={{
            id: 'lumi-opening',
            role: 'assistant',
            content: openingText,
            expression: 'happy',
            personality,
            timestamp: null,
          }}
          user={user}
          personality={personality}
          reducedMotion={reducedMotion}
          onNavigate={onNavigate}
          onSendQuestion={onSendQuestion}
          onPrepareDestination={onPrepareDestination}
          onFeedback={() => {}}
        />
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
