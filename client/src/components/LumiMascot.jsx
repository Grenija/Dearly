import { useEffect, useRef, useState } from 'react';

export const LUMI_EXPRESSIONS = [
  'happy',
  'excited',
  'curious',
  'thinking',
  'sleepy',
  'shy',
  'surprised',
  'calm',
  'sad',
  'loving',
  'playful',
  'focused',
];

export const LUMI_PERSONALITIES = [
  { id: 'Sweetheart', label: 'Sweetheart', summary: 'Warm, affectionate, gentle encouragement' },
  { id: 'Playful', label: 'Playful', summary: 'Lighthearted, bubbly, cheerful sparkle' },
  { id: 'Calm', label: 'Calm', summary: 'Soothing, cozy, mindful companion' },
  { id: 'Curious', label: 'Curious', summary: 'Thoughtful explorer who loves stories' },
  { id: 'Elegant', label: 'Elegant', summary: 'Poised, poetic, editorial grace' },
];

export function playLumiChime(soundEnabled) {
  if (!soundEnabled || typeof window === 'undefined') return;
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(587.33, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.14);
    gain.gain.setValueAtTime(0.035, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.24);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.25);
    osc.onended = () => ctx.close().catch(() => {});
  } catch {
    // ignore Web Audio blocks gracefully
  }
}

export default function LumiMascot({
  expression = 'happy',
  state = 'idle', // idle | greeting | thinking | talking | confirm
  personality = 'Sweetheart',
  size = 44,
  reducedMotion = false,
  idleAnimationsEnabled = true,
  randomExpressionsEnabled = true,
  className = '',
}) {
  const [blinking, setBlinking] = useState(false);
  const [randomExpr, setRandomExpr] = useState(null);
  const prefersSystemReduced =
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const isReduced = Boolean(reducedMotion || prefersSystemReduced);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // Natural eye blink timer when idle animations are active
  useEffect(() => {
    if (isReduced || !idleAnimationsEnabled) {
      setBlinking(false);
      return undefined;
    }
    let blinkTimeout;
    const interval = setInterval(() => {
      if (!mountedRef.current) return;
      setBlinking(true);
      blinkTimeout = setTimeout(() => {
        if (mountedRef.current) setBlinking(false);
      }, 150);
    }, 4200);
    return () => {
      clearInterval(interval);
      if (blinkTimeout) clearTimeout(blinkTimeout);
    };
  }, [isReduced, idleAnimationsEnabled]);

  // Subtle ambient expression shifts in idle state
  useEffect(() => {
    if (isReduced || !randomExpressionsEnabled || state !== 'idle') {
      setRandomExpr(null);
      return undefined;
    }
    const pool = ['happy', 'calm', 'curious', 'loving', 'playful'];
    const interval = setInterval(() => {
      if (!mountedRef.current) return;
      const next = pool[Math.floor(Math.random() * pool.length)];
      setRandomExpr(next);
    }, 9000);
    return () => clearInterval(interval);
  }, [isReduced, randomExpressionsEnabled, state]);

  const resolvedExpression =
    state === 'thinking'
      ? 'thinking'
      : state === 'confirm'
        ? 'loving'
        : state === 'greeting'
          ? 'excited'
          : LUMI_EXPRESSIONS.includes(randomExpr || expression)
            ? randomExpr || expression
            : 'happy';

  const bodyTint =
    personality === 'Calm'
      ? '#EFE6FA'
      : personality === 'Elegant'
        ? '#F9EFE6'
        : personality === 'Curious'
          ? '#E9F2EA'
          : '#FCE9F0';

  const cheekTint =
    personality === 'Calm'
      ? '#CBB7E8'
      : personality === 'Elegant'
        ? '#DFB8AD'
        : '#F0A7BD';

  const motionClass = isReduced
    ? ''
    : state === 'thinking'
      ? 'animate-pulse'
      : state === 'talking' || state === 'confirm' || state === 'greeting'
        ? 'animate-bounce'
        : idleAnimationsEnabled
          ? 'transition-transform duration-700 hover:-translate-y-0.5'
          : '';

  const renderEyes = () => {
    if (blinking || resolvedExpression === 'sleepy') {
      return (
        <g stroke="#5F4951" strokeWidth="2.4" strokeLinecap="round" fill="none">
          <path d="M35 50 Q40 53 45 50" />
          <path d="M55 50 Q60 53 65 50" />
        </g>
      );
    }
    if (resolvedExpression === 'happy' || resolvedExpression === 'excited' || resolvedExpression === 'loving') {
      return (
        <g stroke="#5F4951" strokeWidth="2.5" strokeLinecap="round" fill="none">
          <path d="M35 51 Q40 45 45 51" />
          <path d="M55 51 Q60 45 65 51" />
        </g>
      );
    }
    if (resolvedExpression === 'playful') {
      return (
        <g>
          <circle cx="40" cy="49" r="3.4" fill="#5F4951" />
          <circle cx="41.2" cy="47.8" r="1.1" fill="#FFF" />
          <path d="M55 50 Q60 45 65 50" stroke="#5F4951" strokeWidth="2.5" strokeLinecap="round" fill="none" />
        </g>
      );
    }
    if (resolvedExpression === 'surprised') {
      return (
        <g>
          <circle cx="40" cy="48.5" r="4.1" fill="#5F4951" />
          <circle cx="41.5" cy="47" r="1.4" fill="#FFF" />
          <circle cx="60" cy="48.5" r="4.1" fill="#5F4951" />
          <circle cx="61.5" cy="47" r="1.4" fill="#FFF" />
        </g>
      );
    }
    if (resolvedExpression === 'thinking') {
      return (
        <g>
          <circle cx="41" cy="47" r="3.1" fill="#5F4951" />
          <circle cx="61" cy="47" r="3.1" fill="#5F4951" />
          <circle cx="42" cy="45.8" r="1" fill="#FFF" />
          <circle cx="62" cy="45.8" r="1" fill="#FFF" />
        </g>
      );
    }
    if (resolvedExpression === 'focused') {
      return (
        <g>
          <path d="M35 43 L45 45" stroke="#5F4951" strokeWidth="2" strokeLinecap="round" />
          <path d="M65 43 L55 45" stroke="#5F4951" strokeWidth="2" strokeLinecap="round" />
          <circle cx="40" cy="49" r="3.1" fill="#5F4951" />
          <circle cx="60" cy="49" r="3.1" fill="#5F4951" />
        </g>
      );
    }
    if (resolvedExpression === 'sad') {
      return (
        <g>
          <path d="M35 45 L44 43" stroke="#5F4951" strokeWidth="1.9" strokeLinecap="round" />
          <path d="M65 45 L56 43" stroke="#5F4951" strokeWidth="1.9" strokeLinecap="round" />
          <circle cx="40" cy="50" r="3.2" fill="#5F4951" />
          <circle cx="60" cy="50" r="3.2" fill="#5F4951" />
        </g>
      );
    }
    // calm / curious / shy default bright sprite eyes
    return (
      <g>
        <circle cx="40" cy="49" r="3.3" fill="#5F4951" />
        <circle cx="41.2" cy="47.7" r="1.1" fill="#FFF" />
        <circle cx="60" cy="49" r="3.3" fill="#5F4951" />
        <circle cx="61.2" cy="47.7" r="1.1" fill="#FFF" />
      </g>
    );
  };

  const renderMouth = () => {
    if (resolvedExpression === 'excited' || resolvedExpression === 'playful') {
      return <path d="M44 57 Q50 64 56 57 Z" fill="#C9738B" />;
    }
    if (resolvedExpression === 'surprised') {
      return <ellipse cx="50" cy="59" rx="3" ry="3.8" fill="#C9738B" />;
    }
    if (resolvedExpression === 'sad') {
      return <path d="M45 60 Q50 56 55 60" stroke="#5F4951" strokeWidth="2.1" strokeLinecap="round" fill="none" />;
    }
    if (resolvedExpression === 'thinking') {
      return <path d="M47 58 L54 57" stroke="#5F4951" strokeWidth="2.1" strokeLinecap="round" fill="none" />;
    }
    if (resolvedExpression === 'shy') {
      return <path d="M47 58 Q50 60 53 58" stroke="#5F4951" strokeWidth="2" strokeLinecap="round" fill="none" />;
    }
    return <path d="M45 57 Q50 61.5 55 57" stroke="#5F4951" strokeWidth="2.2" strokeLinecap="round" fill="none" />;
  };

  return (
    <div
      className={`inline-flex items-center justify-center select-none ${motionClass} ${className}`}
      style={{ width: size, height: size }}
      aria-label={`Lumi mascot (${resolvedExpression})`}
    >
      <svg viewBox="0 0 100 100" className="w-full h-full drop-shadow-sm overflow-visible">
        <defs>
          <radialGradient id="lumiAura" cx="50%" cy="45%" r="52%">
            <stop offset="0%" stopColor={bodyTint} stopOpacity="1" />
            <stop offset="100%" stopColor="#FFF9F5" stopOpacity="0.96" />
          </radialGradient>
        </defs>

        {/* Soft Pastel Cloud-Blossom Silhouette */}
        <path
          d="M50 18 C61 18 69 24 73 33 C82 36 86 46 84 56 C82 67 74 75 63 77 C59 82 54 84 50 84 C46 84 41 82 37 77 C26 75 18 67 16 56 C14 46 18 36 27 33 C31 24 39 18 50 18 Z"
          fill="url(#lumiAura)"
          stroke="#E5B7C7"
          strokeWidth="2.4"
        />

        {/* Delicate Bow / Petal Crest */}
        <path d="M42 20 Q46 12 50 19 Q54 12 58 20 Q50 23 42 20 Z" fill="#E8A5BC" />
        <circle cx="50" cy="19.5" r="2.6" fill="#C9738B" />

        {/* Greeting Little Wave Petal */}
        {(state === 'greeting' || resolvedExpression === 'excited') && (
          <circle cx="85" cy="42" r="5" fill={bodyTint} stroke="#E5B7C7" strokeWidth="2" />
        )}

        {/* Rosy Cheeks */}
        <ellipse
          cx="33"
          cy="55.5"
          rx={resolvedExpression === 'shy' ? 6.5 : 5}
          ry={resolvedExpression === 'shy' ? 3.5 : 2.8}
          fill={cheekTint}
          opacity={resolvedExpression === 'shy' ? 0.78 : 0.55}
        />
        <ellipse
          cx="67"
          cy="55.5"
          rx={resolvedExpression === 'shy' ? 6.5 : 5}
          ry={resolvedExpression === 'shy' ? 3.5 : 2.8}
          fill={cheekTint}
          opacity={resolvedExpression === 'shy' ? 0.78 : 0.55}
        />

        {renderEyes()}
        {renderMouth()}

        {/* Expression Accent Charm */}
        {resolvedExpression === 'loving' && (
          <path d="M77 25 C77 22 81 21 82 24 C83 21 87 22 87 25 C87 28 82 31 82 31 C82 31 77 28 77 25 Z" fill="#C9738B" />
        )}
        {resolvedExpression === 'curious' && (
          <text x="77" y="29" fontSize="13" fontWeight="bold" fill="#C9738B">?</text>
        )}
        {resolvedExpression === 'sleepy' && (
          <text x="75" y="29" fontSize="11" fontWeight="bold" fill="#9D858E">z</text>
        )}
        {(resolvedExpression === 'happy' || resolvedExpression === 'excited') && (
          <path d="M81 22 L82.5 25.5 L86 27 L82.5 28.5 L81 32 L79.5 28.5 L76 27 L79.5 25.5 Z" fill="#D994AC" />
        )}
      </svg>
    </div>
  );
}
