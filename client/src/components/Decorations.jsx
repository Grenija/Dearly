export function RibbonBow({ className = 'w-8 h-8 text-dusty' }) {
  return (
    <svg viewBox="0 0 64 44" fill="none" className={className} aria-hidden="true">
      <path
        d="M32 22C24 10 10 6 7 15C4 23 18 28 32 22Z"
        fill="currentColor"
        fillOpacity="0.28"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path
        d="M32 22C40 10 54 6 57 15C60 23 46 28 32 22Z"
        fill="currentColor"
        fillOpacity="0.28"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path
        d="M29 24L20 40M35 24L44 40"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <circle cx="32" cy="22" r="4.5" fill="#FFF9F5" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}

export function SparkleCluster({ className = 'w-10 h-10 text-dusty' }) {
  return (
    <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
      <path
        d="M24 4L27.2 16.8L40 20L27.2 23.2L24 36L20.8 23.2L8 20L20.8 16.8L24 4Z"
        fill="currentColor"
        fillOpacity="0.22"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M38 30L39.5 34.5L44 36L39.5 37.5L38 42L36.5 37.5L32 36L36.5 34.5L38 30Z"
        fill="currentColor"
        fillOpacity="0.5"
      />
      <circle cx="12" cy="36" r="2" fill="currentColor" fillOpacity="0.45" />
    </svg>
  );
}

export function BotanicalSprig({ className = 'w-14 h-14 text-dusty/70' }) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <path
        d="M14 52C20 38 32 24 50 12"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <path
        d="M24 38C17 35 14 28 19 23C25 24 27 31 24 38Z"
        fill="#DDE8DA"
        stroke="currentColor"
        strokeWidth="1.4"
      />
      <path
        d="M33 29C35 21 42 19 46 24C44 30 38 32 33 29Z"
        fill="#F6DCE5"
        stroke="currentColor"
        strokeWidth="1.4"
      />
      <path
        d="M28 34C34 36 39 41 36 47C30 46 27 40 28 34Z"
        fill="#E9E1F5"
        stroke="currentColor"
        strokeWidth="1.4"
      />
    </svg>
  );
}

export function WaxSeal({ className = 'w-14 h-14' }) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <path
        d="M32 6C38 6 42 10 47 11C52 12 56 17 55 23C54 28 58 33 55 39C52 44 50 50 44 52C38 54 35 58 29 56C23 54 17 55 13 50C9 45 6 40 9 34C11 29 8 23 12 18C16 13 20 8 26 8C28 7 30 6 32 6Z"
        fill="#E8B8C8"
        stroke="#C98FA5"
        strokeWidth="2"
      />
      <circle cx="32" cy="32" r="16" stroke="#FFF9F5" strokeWidth="1.5" strokeDasharray="3 2" />
      <path
        d="M32 40s-8-5-8-10.6C24 26.2 26.5 24 29.4 24c1.6 0 2.6.9 2.6.9s1-.9 2.6-.9c2.9 0 5.4 2.2 5.4 5.4C40 35 32 40 32 40Z"
        fill="#FFF9F5"
      />
    </svg>
  );
}

export function EmptyIllustration({ variant = 'diary' }) {
  return (
    <div className="relative mx-auto w-28 h-28 flex items-center justify-center rounded-full bg-gradient-to-br from-blush/70 via-cream to-lavender/70 border border-roseSoft/50 shadow-soft">
      {variant === 'capsule' ? (
        <WaxSeal className="w-16 h-16" />
      ) : variant === 'books' ? (
        <BotanicalSprig className="w-16 h-16 text-dusty" />
      ) : (
        <RibbonBow className="w-16 h-16 text-dusty" />
      )}
      <SparkleCluster className="w-7 h-7 text-dusty absolute -top-1 -right-1" />
    </div>
  );
}
