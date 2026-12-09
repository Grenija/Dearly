export const MOODS = [
  { name: 'Happy', emoji: '🌸', color: 'bg-blush/80 text-cocoa border-roseSoft' },
  { name: 'Grateful', emoji: '🤍', color: 'bg-ivory text-cocoa border-roseSoft/70' },
  { name: 'Peaceful', emoji: '🌿', color: 'bg-sage/80 text-cocoa border-sage' },
  { name: 'Loved', emoji: '💌', color: 'bg-blush text-cocoa border-dusty/40' },
  { name: 'Excited', emoji: '✨', color: 'bg-lavender/90 text-cocoa border-lavender' },
  { name: 'Nostalgic', emoji: '🎞️', color: 'bg-ivory text-cocoa border-dusty/30' },
  { name: 'Motivated', emoji: '🌷', color: 'bg-sage/70 text-cocoa border-sage' },
  { name: 'Tired', emoji: '🌙', color: 'bg-lavender/60 text-cocoa border-lavender' },
  { name: 'Anxious', emoji: '🫧', color: 'bg-ivory text-muted border-muted/30' },
  { name: 'Sad', emoji: '🌧️', color: 'bg-lavender/50 text-cocoa border-muted/30' },
];

export const JOURNAL_CATEGORIES = [
  'Daily Diary',
  'Gratitude Journal',
  'Travel Journal',
  'Random Thoughts',
  'Dreams',
  'Life Updates',
  'Special Moments',
  'Personal Growth',
];

export const WEATHER_OPTIONS = ['Sunny', 'Golden Hour', 'Breezy', 'Rainy', 'Cloudy', 'Snowy', 'Starry Night'];

export const BOOK_STATUSES = ['Want to Read', 'Currently Reading', 'Completed', 'On Hold', 'Abandoned'];

export const MEDIA_CATEGORIES = ['Movie', 'TV Show', 'Anime', 'Documentary'];
export const MEDIA_STATUSES = ['Want to Watch', 'Watching', 'Completed', 'On Hold', 'Dropped'];

export const MILESTONE_CATEGORIES = [
  'Birthday',
  'Anniversary',
  'Graduation',
  'First Day at Work',
  'Travel',
  'Personal Achievement',
  'Friendship',
  'Special Memory',
  'Custom',
];

export const FUTURE_LETTER_PROMPTS = [
  'Open this letter on my next birthday',
  'Open this message one year from today',
  'Open this video in five years',
  'A letter to my 30-year-old self',
  'Read this when I feel sad',
  "A message for New Year's Eve",
];

export const YEARBOOK_THEMES = [
  { id: 'blush-editorial', name: 'Blush Editorial', preview: 'from-blush via-cream to-lavender' },
  { id: 'ivory-classic', name: 'Ivory Classic', preview: 'from-ivory via-cream to-blush/50' },
  { id: 'lavender-dream', name: 'Lavender Dream', preview: 'from-lavender via-cream to-blush/40' },
  { id: 'sage-botanical', name: 'Sage Botanical', preview: 'from-sage via-cream to-ivory' },
];

export function getGreeting(name = 'Lovely') {
  const hour = new Date().getHours();
  if (hour < 12) return `Good morning, ${name} ♡`;
  if (hour < 17) return `Good afternoon, ${name} ♡`;
  return `Good evening, ${name} ♡`;
}
