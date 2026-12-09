require('dotenv').config();
const connectDB = require('../config/db');
const User = require('../models/User');
const JournalEntry = require('../models/JournalEntry');
const Album = require('../models/Album');
const Memory = require('../models/Memory');
const Book = require('../models/Book');
const MediaItem = require('../models/MediaItem');
const Milestone = require('../models/Milestone');
const FutureLetter = require('../models/FutureLetter');
const Timeline = require('../models/Timeline');
const TimelineItem = require('../models/TimelineItem');
const VoiceNote = require('../models/VoiceNote');
const Notification = require('../models/Notification');
const MemoryJar = require('../models/MemoryJar');
const LifeChapter = require('../models/LifeChapter');
const VisionBoard = require('../models/VisionBoard');
const Habit = require('../models/Habit');
const BucketList = require('../models/BucketList');
const PersonalCollection = require('../models/PersonalCollection');
const Soundtrack = require('../models/Soundtrack');

async function seedDatabase({ skipConnect = false } = {}) {
  if (!skipConnect) {
    await connectDB();
  }

  let user = await User.findOne({ email: 'clara@dearly.app' });
  if (user) {
    console.log('Demo user clara@dearly.app already exists. Clearing and re-seeding demo records...');
    const owner = user._id;
    await Promise.all([
      JournalEntry.deleteMany({ owner }),
      Album.deleteMany({ owner }),
      Memory.deleteMany({ owner }),
      Book.deleteMany({ owner }),
      MediaItem.deleteMany({ owner }),
      Milestone.deleteMany({ owner }),
      FutureLetter.deleteMany({ owner }),
      Timeline.deleteMany({ owner }),
      TimelineItem.deleteMany({ owner }),
      VoiceNote.deleteMany({ owner }),
      Notification.deleteMany({ owner }),
      MemoryJar.deleteMany({ owner }),
      LifeChapter.deleteMany({ owner }),
      VisionBoard.deleteMany({ owner }),
      Habit.deleteMany({ owner }),
      BucketList.deleteMany({ owner }),
      PersonalCollection.deleteMany({ owner }),
      Soundtrack.deleteMany({ owner }),
    ]);
  } else {
    user = await User.create({
      name: 'Clara Rose',
      username: 'clara_rose',
      email: 'clara@dearly.app',
      password: 'Dearly2026!',
      bio: 'Documenting soft mornings, favorite novels, film photos, and notes to my future self.',
      isEmailVerified: true,
      hasSeenOnboarding: true,
      preferences: {
        yearlyReadingGoal: 15,
        theme: 'blush',
      },
    });
  }

  const now = new Date();
  const daysAgo = (n) => new Date(now.getTime() - n * 24 * 60 * 60 * 1000);
  const daysAhead = (n) => new Date(now.getTime() + n * 24 * 60 * 60 * 1000);

  await JournalEntry.create([
    {
      owner: user._id,
      title: 'Peonies, Sunlight & Slow Coffee',
      content:
        '<p>Woke up early to soft pink light across the kitchen table. Picked up fresh peonies from the corner florist and spent an hour reading with warm vanilla matcha.</p>',
      plainText:
        'Woke up early to soft pink light across the kitchen table. Picked up fresh peonies from the corner florist and spent an hour reading with warm vanilla matcha.',
      entryDate: daysAgo(1),
      mood: 'Grateful',
      emotionTags: ['slow morning', 'peonies', 'cozy'],
      category: 'Gratitude Journal',
      weather: 'Golden Hour',
      location: 'Neighborhood Flower Market',
      isFavorite: true,
    },
    {
      owner: user._id,
      title: 'Rainy Afternoon Bookshop Visit',
      content:
        '<p>Spent two quiet hours browsing poetry and second-hand classics while rain tapped on the skylight. Left with a linen-bound notebook.</p>',
      plainText:
        'Spent two quiet hours browsing poetry and second-hand classics while rain tapped on the skylight. Left with a linen-bound notebook.',
      entryDate: daysAgo(4),
      mood: 'Peaceful',
      emotionTags: ['rainy day', 'bookshop'],
      category: 'Daily Diary',
      weather: 'Rainy',
      location: 'Willow & Page Books',
      isFavorite: false,
    },
    {
      owner: user._id,
      title: 'Late Night Creative Sparks',
      content: '<p>Sketched out goals for the new season and felt deeply hopeful about what comes next.</p>',
      plainText: 'Sketched out goals for the new season and felt deeply hopeful about what comes next.',
      entryDate: daysAgo(8),
      mood: 'Motivated',
      emotionTags: ['dreams', 'creative'],
      category: 'Personal Growth',
      weather: 'Starry Night',
      isFavorite: true,
    },
  ]);

  const springAlbum = await Album.create({
    owner: user._id,
    title: 'Golden Hour Days',
    description: 'Soft afternoon light, flowers, and iced tea.',
    tags: ['spring', 'aesthetic'],
  });

  await Memory.create([
    {
      owner: user._id,
      title: 'Morning Florals',
      description: 'Pale blush blooms by the window.',
      mediaType: 'photo',
      mediaUrl: 'https://images.unsplash.com/photo-1490750967868-88aa4486c946?auto=format&fit=crop&w=900&q=80',
      album: springAlbum._id,
      memoryDate: daysAgo(2),
      location: 'Home Studio',
      tags: ['flowers', 'morning'],
      isFavorite: true,
    },
    {
      owner: user._id,
      title: 'Reading in the Garden',
      description: 'Afternoon breeze and warm sunlight.',
      mediaType: 'photo',
      mediaUrl: 'https://images.unsplash.com/photo-1512820790803-83ca734da794?auto=format&fit=crop&w=900&q=80',
      album: springAlbum._id,
      memoryDate: daysAgo(6),
      location: 'Botanical Park',
      tags: ['books', 'picnic'],
      isFavorite: true,
    },
    {
      owner: user._id,
      title: 'Matcha & Pastries',
      description: 'Weekend café date.',
      mediaType: 'photo',
      mediaUrl: 'https://images.unsplash.com/photo-1511920170033-f8396924c348?auto=format&fit=crop&w=900&q=80',
      memoryDate: daysAgo(10),
      location: 'Café Madeleine',
      tags: ['cafe', 'weekend'],
      isFavorite: false,
    },
  ]);

  await Book.create([
    {
      owner: user._id,
      title: 'Little Women',
      author: 'Louisa May Alcott',
      genre: 'Classic',
      status: 'Completed',
      currentPage: 449,
      totalPages: 449,
      rating: 5,
      completionDate: daysAgo(12),
      favoriteQuotes: ['I am not afraid of storms, for I am learning how to sail my ship.'],
      review: 'Warm, timeless, and deeply comforting every time I revisit it.',
    },
    {
      owner: user._id,
      title: 'The Secret Garden',
      author: 'Frances Hodgson Burnett',
      genre: 'Classic Fiction',
      status: 'Currently Reading',
      currentPage: 148,
      totalPages: 288,
      rating: 4,
      startDate: daysAgo(5),
      favoriteQuotes: ['Where you tend a rose, my lad, a thistle cannot grow.'],
    },
    {
      owner: user._id,
      title: 'Before the Coffee Gets Cold',
      author: 'Toshikazu Kawaguchi',
      genre: 'Magical Realism',
      status: 'Want to Read',
      totalPages: 224,
    },
  ]);

  await MediaItem.create([
    {
      owner: user._id,
      title: 'Pride & Prejudice (2005)',
      category: 'Movie',
      genre: 'Romance',
      releaseYear: 2005,
      status: 'Completed',
      rating: 5,
      dateWatched: daysAgo(7),
      rewatchCount: 6,
      favoriteScenes: ['The rain proposal scene', 'Morning walk through the mist'],
      review: 'Unmatched score and cinematography.',
    },
    {
      owner: user._id,
      title: 'Anne with an E',
      category: 'TV Show',
      genre: 'Drama',
      releaseYear: 2017,
      status: 'Watching',
      rating: 5,
      review: 'Pure poetic comfort.',
    },
  ]);

  await Milestone.create([
    {
      owner: user._id,
      title: 'Best Friend Birthday Picnic',
      description: 'Bringing strawberry cake and Polaroid film to the park.',
      category: 'Birthday',
      eventDate: daysAhead(18),
      isRecurring: true,
      reminderEnabled: true,
    },
    {
      owner: user._id,
      title: 'Completed First Solo Art Exhibition',
      description: 'Framed twelve watercolor studies and celebrated with friends.',
      category: 'Personal Achievement',
      eventDate: daysAgo(20),
      isCompleted: true,
    },
  ]);

  await FutureLetter.create([
    {
      owner: user._id,
      title: 'Open this letter on my next birthday',
      promptPreset: 'Open this letter on my next birthday',
      content: 'Happy birthday, dear Clara! Remember how proud you felt this year when you chose peace and creativity.',
      unlockDate: daysAhead(90),
      isUnlocked: false,
    },
    {
      owner: user._id,
      title: 'A reminder for brighter mornings',
      promptPreset: 'Read this when I feel sad',
      content:
        'You have weathered every quiet storm before this one. Brew some chamomile tea, open a window, and be gentle with yourself today.',
      unlockDate: daysAgo(1),
      isUnlocked: true,
      notifiedAt: daysAgo(1),
    },
  ]);

  const timeline = await Timeline.create({
    owner: user._id,
    title: 'Little Moments of Happiness',
    description: 'A gentle collection of sunlit memories from this year.',
    visibility: 'public',
  });

  await TimelineItem.create([
    {
      owner: user._id,
      timeline: timeline._id,
      title: 'Cherry Blossoms by the Lake',
      caption: 'The petals drifted like pink snow all afternoon.',
      eventDate: daysAgo(30),
      dateLabel: 'Early Spring',
      location: 'Lakeside Walk',
      orderIndex: 0,
    },
    {
      owner: user._id,
      timeline: timeline._id,
      title: 'Homemade Strawberry Tart',
      caption: 'First attempt at flaky pastry — turned out golden and sweet.',
      eventDate: daysAgo(14),
      dateLabel: 'Weekend Baking',
      location: 'Home Kitchen',
      orderIndex: 1,
    },
  ]);

  await VoiceNote.create({
    owner: user._id,
    title: 'A Note on Slowing Down',
    description: 'Written on blush stationery after a quiet evening walk.',
    category: 'Handwritten Letter',
    noteType: 'letter',
    letterContent:
      'Dear self,\n\nThere is no rush to bloom all at once. Keep savoring small joys, reading by lamplight, and noticing the sky at dusk.\n\nWith love,\nClara',
    paperStyle: 'blush',
    recordedAt: daysAgo(3),
  });

  await Notification.create({
    owner: user._id,
    type: 'future_letter',
    title: 'A Time Capsule Has Unlocked ♡',
    message: 'Your letter "A reminder for brighter mornings" is ready to read.',
    link: '/app/time-capsule',
  });

  await MemoryJar.create([
    {
      owner: user._id,
      note: 'Saw a cotton-candy pink sunset from the balcony while listening to acoustic guitar.',
      category: 'Sunset',
      tags: ['sunset', 'peace'],
      paperColor: 'blush',
      memoryDate: daysAgo(2),
    },
    {
      owner: user._id,
      note: 'A barista drew a tiny heart in my oat matcha foam and wished me a lovely morning.',
      category: 'Smile',
      tags: ['matcha', 'kindness'],
      paperColor: 'lavender',
      memoryDate: daysAgo(5),
    },
  ]);

  await FutureLetter.create({
    owner: user._id,
    title: "Open when you're sad",
    promptPreset: "Open when you're sad",
    unlockMode: 'manual',
    content: 'Remember how many gentle mornings are still waiting for you. Put on your favorite song and breathe slowly ♡',
    isUnlocked: false,
  });

  await LifeChapter.create({
    owner: user._id,
    title: 'Learning to Love Myself',
    description: 'Slow mornings, creative projects, and choosing gentleness.',
    startDate: daysAgo(120),
    achievements: ['Started consistent morning journaling', 'Finished my first watercolor sketchbook'],
    favoriteQuotes: ['Grow softly in your own time.'],
    closingReflection: 'Still unfolding beautifully.',
  });

  await Habit.create([
    { owner: user._id, title: 'Drink water', icon: '💧', category: 'Hydration', targetDaysPerWeek: 7 },
    { owner: user._id, title: 'Read 15 pages', icon: '📖', category: 'Mind', targetDaysPerWeek: 5 },
    { owner: user._id, title: 'Evening skincare', icon: '🌸', category: 'Care', targetDaysPerWeek: 6 },
  ]);

  await BucketList.create({
    owner: user._id,
    title: 'Watch cherry blossoms in Kyoto',
    description: 'Walk along the Philosopher’s Path with a film camera.',
    category: 'Travel & Adventure',
    priority: 'Dreamy',
    progress: 35,
  });

  await PersonalCollection.create({
    owner: user._id,
    title: 'Rosewood & Vanilla Matcha',
    category: 'Cafés',
    notes: 'Sunlit corner window seats with soft jazz.',
    location: 'Café Madeleine',
    tags: ['cozy', 'weekend'],
  });

  await Soundtrack.create({
    owner: user._id,
    title: 'La Vie En Rose',
    artist: 'Édith Piaf',
    playlistName: 'Golden Hour',
    associatedMemoryTitle: 'Neighborhood Flower Market Walk',
    notes: 'Always reminds me of spring mornings.',
  });

  console.log('Seed completed successfully! Demo login: clara@dearly.app / Dearly2026!');
}

if (require.main === module) {
  seedDatabase()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('Seed failed:', err);
      process.exit(1);
    });
}

module.exports = { seedDatabase };
