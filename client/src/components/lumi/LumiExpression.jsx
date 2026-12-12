export default function LumiExpression({
  expression = 'happy',
  blinking = false,
  lookOffset = { x: 0, y: 0 },
  cheekTint = '#F0A7BD',
}) {
  const ox = lookOffset?.x || 0;
  const oy = lookOffset?.y || 0;

  const renderEyes = () => {
    if (blinking || expression === 'sleepy') {
      return (
        <g stroke="#5F4951" strokeWidth="2.4" strokeLinecap="round" fill="none">
          <path d="M35 50 Q40 53.5 45 50" />
          <path d="M55 50 Q60 53.5 65 50" />
        </g>
      );
    }
    if (expression === 'happy' || expression === 'excited' || expression === 'loving') {
      return (
        <g stroke="#5F4951" strokeWidth="2.5" strokeLinecap="round" fill="none">
          <path d="M34.5 51 Q40 44.5 45.5 51" />
          <path d="M54.5 51 Q60 44.5 65.5 51" />
        </g>
      );
    }
    if (expression === 'playful') {
      return (
        <g>
          <circle cx={40 + ox} cy={49 + oy} r="3.4" fill="#5F4951" />
          <circle cx={41.2 + ox} cy={47.8 + oy} r="1.15" fill="#FFF" />
          <path d="M55 50 Q60 44.5 65 50" stroke="#5F4951" strokeWidth="2.5" strokeLinecap="round" fill="none" />
        </g>
      );
    }
    if (expression === 'surprised') {
      return (
        <g>
          <path d="M35 42.5 Q40 40 45 42.5" stroke="#5F4951" strokeWidth="1.8" strokeLinecap="round" fill="none" />
          <path d="M55 42.5 Q60 40 65 42.5" stroke="#5F4951" strokeWidth="1.8" strokeLinecap="round" fill="none" />
          <circle cx="40" cy="49" r="4.2" fill="#5F4951" />
          <circle cx="41.4" cy="47.4" r="1.45" fill="#FFF" />
          <circle cx="60" cy="49" r="4.2" fill="#5F4951" />
          <circle cx="61.4" cy="47.4" r="1.45" fill="#FFF" />
        </g>
      );
    }
    if (expression === 'thinking') {
      return (
        <g>
          <path d="M35 43.5 Q40 42 45 44" stroke="#5F4951" strokeWidth="1.8" strokeLinecap="round" fill="none" />
          <path d="M55 42 Q60 40.5 65 42" stroke="#5F4951" strokeWidth="1.8" strokeLinecap="round" fill="none" />
          <circle cx="41.5" cy="47.2" r="3.1" fill="#5F4951" />
          <circle cx="42.5" cy="46" r="1.05" fill="#FFF" />
          <circle cx="61.5" cy="47.2" r="3.1" fill="#5F4951" />
          <circle cx="62.5" cy="46" r="1.05" fill="#FFF" />
        </g>
      );
    }
    if (expression === 'curious') {
      return (
        <g>
          <path d="M55 42 Q60 39.5 65 42" stroke="#5F4951" strokeWidth="1.8" strokeLinecap="round" fill="none" />
          <circle cx={40 + ox} cy={49 + oy} r="3.2" fill="#5F4951" />
          <circle cx={41.2 + ox} cy={47.7 + oy} r="1.1" fill="#FFF" />
          <circle cx={60 + ox} cy={48.3 + oy} r="3.8" fill="#5F4951" />
          <circle cx={61.4 + ox} cy={46.9 + oy} r="1.3" fill="#FFF" />
        </g>
      );
    }
    if (expression === 'focused') {
      return (
        <g>
          <path d="M35 43.5 L45 45.2" stroke="#5F4951" strokeWidth="2" strokeLinecap="round" />
          <path d="M65 43.5 L55 45.2" stroke="#5F4951" strokeWidth="2" strokeLinecap="round" />
          <circle cx="40" cy="49.2" r="3.1" fill="#5F4951" />
          <circle cx="41" cy="48" r="1" fill="#FFF" />
          <circle cx="60" cy="49.2" r="3.1" fill="#5F4951" />
          <circle cx="61" cy="48" r="1" fill="#FFF" />
        </g>
      );
    }
    if (expression === 'sad') {
      return (
        <g>
          <path d="M35 45.5 L44 43.5" stroke="#5F4951" strokeWidth="1.9" strokeLinecap="round" />
          <path d="M65 45.5 L56 43.5" stroke="#5F4951" strokeWidth="1.9" strokeLinecap="round" />
          <circle cx="40" cy="50.2" r="3.2" fill="#5F4951" />
          <circle cx="41" cy="49" r="1.05" fill="#FFF" />
          <circle cx="60" cy="50.2" r="3.2" fill="#5F4951" />
          <circle cx="61" cy="49" r="1.05" fill="#FFF" />
        </g>
      );
    }
    if (expression === 'shy') {
      return (
        <g>
          <circle cx="40" cy="50" r="3.1" fill="#5F4951" />
          <circle cx="41.1" cy="48.8" r="1.05" fill="#FFF" />
          <circle cx="60" cy="50" r="3.1" fill="#5F4951" />
          <circle cx="61.1" cy="48.8" r="1.05" fill="#FFF" />
          <path d="M32 54 L36 52.5" stroke="#D17F98" strokeWidth="1.3" strokeLinecap="round" />
          <path d="M64 52.5 L68 54" stroke="#D17F98" strokeWidth="1.3" strokeLinecap="round" />
        </g>
      );
    }
    // calm default eyes
    return (
      <g>
        <circle cx={40 + ox} cy={49 + oy} r="3.2" fill="#5F4951" />
        <circle cx={41.2 + ox} cy={47.7 + oy} r="1.1" fill="#FFF" />
        <circle cx={60 + ox} cy={49 + oy} r="3.2" fill="#5F4951" />
        <circle cx={61.2 + ox} cy={47.7 + oy} r="1.1" fill="#FFF" />
      </g>
    );
  };

  const renderMouth = () => {
    if (expression === 'excited' || expression === 'playful') {
      return <path d="M44 57 Q50 64.5 56 57 Z" fill="#C9738B" />;
    }
    if (expression === 'surprised') {
      return <ellipse cx="50" cy="59.2" rx="3" ry="3.8" fill="#C9738B" />;
    }
    if (expression === 'sad') {
      return <path d="M45 60.5 Q50 56.5 55 60.5" stroke="#5F4951" strokeWidth="2.1" strokeLinecap="round" fill="none" />;
    }
    if (expression === 'thinking') {
      return <path d="M47 58.2 L54.5 57.2" stroke="#5F4951" strokeWidth="2.1" strokeLinecap="round" fill="none" />;
    }
    if (expression === 'shy') {
      return <path d="M47 58 Q50 60 53 58" stroke="#5F4951" strokeWidth="2" strokeLinecap="round" fill="none" />;
    }
    if (expression === 'focused') {
      return <path d="M46.5 58 L53.5 58" stroke="#5F4951" strokeWidth="2" strokeLinecap="round" fill="none" />;
    }
    return <path d="M44.5 57 Q50 62 55.5 57" stroke="#5F4951" strokeWidth="2.2" strokeLinecap="round" fill="none" />;
  };

  return (
    <g>
      {/* Rosy Cheeks */}
      <ellipse
        cx="32.5"
        cy="55.5"
        rx={expression === 'shy' || expression === 'loving' ? 6.5 : 5}
        ry={expression === 'shy' ? 3.5 : 2.8}
        fill={cheekTint}
        opacity={expression === 'shy' || expression === 'loving' ? 0.78 : 0.55}
      />
      <ellipse
        cx="67.5"
        cy="55.5"
        rx={expression === 'shy' || expression === 'loving' ? 6.5 : 5}
        ry={expression === 'shy' ? 3.5 : 2.8}
        fill={cheekTint}
        opacity={expression === 'shy' || expression === 'loving' ? 0.78 : 0.55}
      />

      {renderEyes()}
      {renderMouth()}

      {/* Context expression accents */}
      {expression === 'loving' && (
        <path
          d="M77 25 C77 22 81 21 82 24 C83 21 87 22 87 25 C87 28 82 31 82 31 C82 31 77 28 77 25 Z"
          fill="#C9738B"
        />
      )}
      {expression === 'curious' && (
        <text x="77" y="29" fontSize="13" fontWeight="bold" fill="#C9738B">
          ?
        </text>
      )}
      {expression === 'thinking' && (
        <g fill="#D89FB3">
          <circle cx="77" cy="28" r="1.8" />
          <circle cx="82" cy="23" r="2.6" />
        </g>
      )}
      {expression === 'sleepy' && (
        <text x="75" y="29" fontSize="11" fontWeight="bold" fill="#9D858E">
          z
        </text>
      )}
      {(expression === 'happy' || expression === 'excited') && (
        <path d="M81 21.5 L82.6 25.3 L86.5 26.8 L82.6 28.3 L81 32 L79.4 28.3 L75.5 26.8 L79.4 25.3 Z" fill="#D994AC" />
      )}
    </g>
  );
}
