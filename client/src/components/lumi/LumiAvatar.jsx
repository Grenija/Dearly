import { useEffect, useId, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import LumiExpression from './LumiExpression';
import { LUMI_EXPRESSIONS } from './lumiConstants';

/**
 * Consistent soft pastel cloud-starlight sprite mascot for Lumi.
 * Active interaction states always override ambient idle animation/random expression changes.
 */
export default function LumiAvatar({
  expression = 'happy',
  interactionState = 'idle', // idle | opening | greeting | listening | thinking | responding | receiving_attachment | uploading | success | error
  personality = 'Sweetheart',
  size = 44,
  reducedMotion = false,
  idleAnimationsEnabled = true,
  randomExpressionsEnabled = true,
  className = '',
}) {
  const gradId = useId();
  const [blinking, setBlinking] = useState(false);
  const [ambientExpr, setAmbientExpr] = useState(null);
  const [lookOffset, setLookOffset] = useState({ x: 0, y: 0 });
  const [sparkleShow, setSparkleShow] = useState(false);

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

  // Natural blinking timer (only while animations allowed)
  useEffect(() => {
    if (isReduced || !idleAnimationsEnabled) {
      setBlinking(false);
      return undefined;
    }
    let blinkTimeout;
    const blinkInterval = setInterval(() => {
      if (!mountedRef.current) return;
      setBlinking(true);
      blinkTimeout = setTimeout(() => {
        if (mountedRef.current) setBlinking(false);
      }, 150);
    }, 4600);
    return () => {
      clearInterval(blinkInterval);
      if (blinkTimeout) clearTimeout(blinkTimeout);
    };
  }, [isReduced, idleAnimationsEnabled]);

  // Subtle looking around & occasional sparkle while genuinely idle
  useEffect(() => {
    if (isReduced || !idleAnimationsEnabled || interactionState !== 'idle') {
      setLookOffset({ x: 0, y: 0 });
      setSparkleShow(false);
      return undefined;
    }
    const lookCycle = [
      { x: 1.4, y: -0.4 },
      { x: 0, y: 0 },
      { x: -1.4, y: 0.2 },
      { x: 0, y: 0 },
    ];
    let idx = 0;
    const lookTimer = setInterval(() => {
      if (!mountedRef.current) return;
      idx = (idx + 1) % lookCycle.length;
      setLookOffset(lookCycle[idx]);
      if (idx % 2 === 1) {
        setSparkleShow((s) => !s);
      }
    }, 3800);
    return () => clearInterval(lookTimer);
  }, [isReduced, idleAnimationsEnabled, interactionState]);

  // Random non-repetitive idle expression variation (varied interval, never interrupts active states)
  useEffect(() => {
    if (isReduced || !randomExpressionsEnabled || interactionState !== 'idle') {
      setAmbientExpr(null);
      return undefined;
    }
    const idlePool = ['happy', 'calm', 'curious', 'loving', 'playful', 'sleepy', 'shy'];
    let timeoutId;
    const scheduleNext = () => {
      const delayMs = 7500 + Math.floor(Math.random() * 6500);
      timeoutId = setTimeout(() => {
        if (!mountedRef.current || interactionState !== 'idle') return;
        const pick = idlePool[Math.floor(Math.random() * idlePool.length)];
        setAmbientExpr(pick);
        scheduleNext();
      }, delayMs);
    };
    scheduleNext();
    return () => clearTimeout(timeoutId);
  }, [isReduced, randomExpressionsEnabled, interactionState]);

  const STATE_TO_EXPRESSION = {
    opening: 'excited',
    greeting: 'excited',
    listening: 'focused',
    thinking: 'thinking',
    responding: expression || 'happy',
    receiving_attachment: 'curious',
    uploading: 'focused',
    success: 'loving',
    error: 'sad',
  };

  const activeExpression =
    interactionState !== 'idle' && STATE_TO_EXPRESSION[interactionState]
      ? STATE_TO_EXPRESSION[interactionState]
      : LUMI_EXPRESSIONS.includes(ambientExpr || expression)
        ? ambientExpr || expression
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

  // Head tilt & breathing transform
  const headTilt =
    activeExpression === 'curious'
      ? -6
      : activeExpression === 'thinking'
        ? 5
        : 0;

  const animateProps = isReduced
    ? {}
    : interactionState === 'uploading' || interactionState === 'thinking'
      ? { y: [0, -2, 0], rotate: [headTilt, headTilt + 2, headTilt] }
      : interactionState === 'greeting' || interactionState === 'success' || interactionState === 'opening'
        ? { y: [0, -4, 0], scale: [1, 1.05, 1] }
        : interactionState === 'responding' || interactionState === 'receiving_attachment'
          ? { scale: [1, 1.03, 1], rotate: [headTilt, headTilt - 2, headTilt] }
          : idleAnimationsEnabled
            ? { y: [0, -2.5, 0], scale: [1, 1.018, 1], rotate: [headTilt, headTilt + 1.5, headTilt] }
            : { rotate: headTilt };

  const transitionProps = isReduced
    ? { duration: 0 }
    : interactionState !== 'idle'
      ? { duration: 1.2, repeat: Infinity, ease: 'easeInOut' }
      : { duration: 4.5, repeat: Infinity, ease: 'easeInOut' };

  return (
    <motion.div
      className={`inline-flex items-center justify-center select-none ${className}`}
      style={{ width: size, height: size }}
      animate={animateProps}
      transition={transitionProps}
      aria-label={`Lumi mascot (${activeExpression})`}
    >
      <svg viewBox="0 0 100 100" className="w-full h-full drop-shadow-sm overflow-visible">
        <defs>
          <radialGradient id={gradId} cx="50%" cy="44%" r="54%">
            <stop offset="0%" stopColor={bodyTint} stopOpacity="1" />
            <stop offset="100%" stopColor="#FFF9F5" stopOpacity="0.97" />
          </radialGradient>
        </defs>

        {/* Gentle ambient glow halo */}
        <circle cx="50" cy="52" r="40" fill={bodyTint} opacity="0.28" />

        {/* Pastel Cloud-Blossom Body Silhouette (Consistent across all personalities) */}
        <path
          d="M50 18 C61 18 69 24 73 33 C82 36 86 46 84 56 C82 67 74 75 63 77 C59 82 54 84 50 84 C46 84 41 82 37 77 C26 75 18 67 16 56 C14 46 18 36 27 33 C31 24 39 18 50 18 Z"
          fill={`url(#${gradId})`}
          stroke="#E5B7C7"
          strokeWidth="2.4"
        />

        {/* Delicate Signature Pastel Bow */}
        <path d="M42 20 Q46 12 50 19 Q54 12 58 20 Q50 23 42 20 Z" fill="#E8A5BC" />
        <circle cx="50" cy="19.5" r="2.6" fill="#C9738B" />

        {/* Greeting wave petal */}
        {(interactionState === 'greeting' || interactionState === 'opening' || activeExpression === 'excited') && (
          <circle cx="86" cy="41" r="4.8" fill={bodyTint} stroke="#E5B7C7" strokeWidth="2" />
        )}

        {/* Ambient occasional sparkle */}
        {(sparkleShow || interactionState === 'success') && !isReduced && (
          <path d="M14 25 L15.3 28 L18.3 29.3 L15.3 30.6 L14 33.5 L12.7 30.6 L9.7 29.3 L12.7 28 Z" fill="#DF9BB2" />
        )}

        <LumiExpression
          expression={activeExpression}
          blinking={blinking}
          lookOffset={lookOffset}
          cheekTint={cheekTint}
        />
      </svg>
    </motion.div>
  );
}
