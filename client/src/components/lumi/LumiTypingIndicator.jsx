import LumiAvatar from './LumiAvatar';

export default function LumiTypingIndicator({ personality = 'Sweetheart', reducedMotion = false }) {
  return (
    <div className="flex items-end gap-2 text-xs text-muted px-1">
      <div className="w-7 h-7 rounded-full bg-blush/55 border border-roseSoft/45 flex items-center justify-center shrink-0">
        <LumiAvatar
          size={24}
          personality={personality}
          interactionState="thinking"
          reducedMotion={reducedMotion}
          idleAnimationsEnabled={false}
          randomExpressionsEnabled={false}
        />
      </div>
      <div className="rounded-2xl bg-ivory border border-roseSoft/40 px-3 py-2 flex items-center gap-1">
        <span className="w-1.5 h-1.5 rounded-full bg-dusty animate-bounce" />
        <span className="w-1.5 h-1.5 rounded-full bg-dusty animate-bounce [animation-delay:0.15s]" />
        <span className="w-1.5 h-1.5 rounded-full bg-dusty animate-bounce [animation-delay:0.3s]" />
      </div>
    </div>
  );
}
