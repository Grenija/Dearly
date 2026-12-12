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
  {
    id: 'Sweetheart',
    label: 'Sweetheart',
    tagline: 'Warm, caring, gentle & affectionate',
    summary: 'Warm, caring, gentle, affectionate, and supportive.',
    exampleMessage: "Of course! I'd love to help you save this little memory. Where would you like it to live?",
    samplePreview:
      "Aww, you're taking such gentle care of your moments ♡ Tell me what you'd like to keep or explore today.",
    defaultExpression: 'loving',
  },
  {
    id: 'Playful',
    label: 'Playful',
    tagline: 'Bright, cheerful, witty & light-hearted',
    summary: 'Funny, energetic, cheerful, and slightly mischievous without becoming annoying.',
    exampleMessage: 'Ooh, look at these! We definitely need to give these memories a lovely little home. Where should we put them?',
    samplePreview:
      'Ooh, hello again! ✨ Ready to tuck away a favourite moment, tidy an album, or discover something lovely?',
    defaultExpression: 'playful',
  },
  {
    id: 'Calm',
    label: 'Calm',
    tagline: 'Peaceful, patient, soothing & thoughtful',
    summary: 'Peaceful, patient, reassuring, and thoughtful.',
    exampleMessage: 'Take your time. We can organise these memories together. Where would you like to save them?',
    samplePreview:
      'Take a quiet breath whenever you need one. We can organise any memory together at your own unhurried pace.',
    defaultExpression: 'calm',
  },
  {
    id: 'Curious',
    label: 'Curious',
    tagline: 'Observant, thoughtful & story-minded',
    summary: 'Inquisitive, observant, and interested without asking unnecessary questions.',
    exampleMessage: 'These look like special moments. Would you like to tell me a little about them before we save them?',
    samplePreview:
      'These feel like special keepers — would you like to tell me a little of the story behind them before we place them?',
    defaultExpression: 'curious',
  },
  {
    id: 'Elegant',
    label: 'Elegant',
    tagline: 'Graceful, composed, poised & concise',
    summary: 'Sophisticated, graceful, composed, and concise.',
    exampleMessage: 'Certainly. Let us find the perfect place for these memories.',
    samplePreview:
      'Certainly. Everything in your sanctuary is quietly ready — tell me which memory or collection we are curating next.',
    defaultExpression: 'happy',
  },
];

export const SAVE_DESTINATIONS = [
  { id: 'memory_photo', label: 'Photo Memory', accepts: ['image'] },
  { id: 'memory_video', label: 'Video Memory', accepts: ['video'] },
  { id: 'album_create', label: 'Create New Album', accepts: ['image', 'video'] },
  { id: 'album_item', label: 'Add to Album', accepts: ['image', 'video'] },
  { id: 'journal', label: 'Journal Entry', accepts: ['image', 'video', 'audio', 'document'] },
  { id: 'voice_note', label: 'Voice Memory', accepts: ['audio'] },
  { id: 'vision_board', label: 'Vision Board', accepts: ['image'] },
  { id: 'memory_jar', label: 'Memory Jar', accepts: ['image'] },
  { id: 'collection', label: 'My Collections', accepts: ['image'] },
];

export const ACCEPTED_UPLOAD_EXTENSIONS = [
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.mp4',
  '.mov',
  '.mp3',
  '.wav',
  '.m4a',
  '.pdf',
  '.doc',
  '.docx',
  '.txt',
];

export const BLOCKED_UPLOAD_EXTENSIONS = [
  '.exe',
  '.bat',
  '.cmd',
  '.sh',
  '.msi',
  '.dll',
  '.js',
  '.html',
  '.htm',
  '.svg',
  '.ps1',
  '.php',
  '.vbs',
];

export function validateClientAttachment(file) {
  const name = String(file?.name || '').toLowerCase();
  const dotIdx = name.lastIndexOf('.');
  const ext = dotIdx >= 0 ? name.slice(dotIdx) : '';
  if (BLOCKED_UPLOAD_EXTENSIONS.includes(ext) || !ACCEPTED_UPLOAD_EXTENSIONS.includes(ext)) {
    return `Unsupported file "${file?.name || 'file'}". Supported formats: JPG, JPEG, PNG, WEBP, MP4, MOV, MP3, WAV, M4A, PDF, DOC, DOCX, TXT.`;
  }
  if ((file?.size || 0) > 25 * 1024 * 1024) {
    return `"${file.name}" exceeds the 25MB per-file size limit.`;
  }
  return '';
}

export function formatBytes(bytes = 0) {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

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
    gain.gain.setValueAtTime(0.03, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.24);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.25);
    osc.onended = () => ctx.close().catch(() => {});
  } catch {
    // Web Audio blocked silently
  }
}
