const JournalEntry = require('../models/JournalEntry');
const Memory = require('../models/Memory');
const Book = require('../models/Book');
const MediaItem = require('../models/MediaItem');
const Milestone = require('../models/Milestone');
const FutureLetter = require('../models/FutureLetter');
const Timeline = require('../models/Timeline');
const VoiceNote = require('../models/VoiceNote');
const MemoryJar = require('../models/MemoryJar');
const BucketList = require('../models/BucketList');
const Habit = require('../models/Habit');
const { asyncHandler } = require('../utils/errors');

const DAILY_QUOTES = [
  { text: 'Collect moments, not things — and keep the little ones closest to your heart.', author: 'Dearly' },
  { text: 'The ordinary days are the ones you will miss the most in ten years.', author: 'Dearly' },
  { text: 'Write it down before the feeling softens; your future self will thank you.', author: 'Dearly' },
  { text: 'Every small joy is worth a ribbon and a quiet page.', author: 'Dearly' },
  { text: 'Grow gently, celebrate softly, and remember how far you have come.', author: 'Dearly' },
  { text: 'Some days are made of sunlight, warm tea, and pages turning slowly.', author: 'Dearly' },
  { text: 'Leave love letters for the person you are still becoming.', author: 'Dearly' },
];

exports.getDashboardSummary = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const todayEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 1);

  const [
    todaysEntries,
    recentEntries,
    recentMemories,
    currentlyReading,
    currentlyWatching,
    upcomingMilestones,
    futureLetters,
    monthEntriesCount,
    monthMemoriesCount,
    monthBooksCount,
    monthMediaCount,
    monthEntriesForMood,
    memoryJarCount,
    bucketTotal,
    bucketCompleted,
    habitsCount,
  ] = await Promise.all([
    JournalEntry.find({
      owner: userId,
      isDraft: false,
      deletedAt: null,
      entryDate: { $gte: todayStart, $lt: todayEnd },
    }).sort({ entryDate: -1 }),
    JournalEntry.find({ owner: userId, isDraft: false, deletedAt: null }).sort({ entryDate: -1 }).limit(4),
    Memory.find({ owner: userId, deletedAt: null, mediaType: 'photo' }).sort({ memoryDate: -1 }).limit(6),
    Book.find({ owner: userId, status: 'Currently Reading' }).sort({ updatedAt: -1 }).limit(4),
    MediaItem.find({ owner: userId, status: 'Watching' }).sort({ updatedAt: -1 }).limit(4),
    Milestone.find({ owner: userId, deletedAt: null, isCompleted: false }).sort({ eventDate: 1 }).limit(8),
    FutureLetter.find({ owner: userId, deletedAt: null }).sort({ unlockDate: 1 }).limit(5),
    JournalEntry.countDocuments({
      owner: userId,
      isDraft: false,
      deletedAt: null,
      entryDate: { $gte: monthStart, $lt: monthEnd },
    }),
    Memory.countDocuments({ owner: userId, deletedAt: null, memoryDate: { $gte: monthStart, $lt: monthEnd } }),
    Book.countDocuments({ owner: userId, status: 'Completed', completionDate: { $gte: monthStart, $lt: monthEnd } }),
    MediaItem.countDocuments({ owner: userId, status: 'Completed', dateWatched: { $gte: monthStart, $lt: monthEnd } }),
    JournalEntry.find({
      owner: userId,
      isDraft: false,
      deletedAt: null,
      entryDate: { $gte: monthStart, $lt: monthEnd },
    }).select('mood'),
    MemoryJar.countDocuments({ owner: userId, deletedAt: null }),
    BucketList.countDocuments({ owner: userId, deletedAt: null }),
    BucketList.countDocuments({ owner: userId, deletedAt: null, isCompleted: true }),
    Habit.countDocuments({ owner: userId, isArchived: false }),
  ]);

  const moodDistributionMap = {};
  for (const e of monthEntriesForMood) {
    if (e.mood) moodDistributionMap[e.mood] = (moodDistributionMap[e.mood] || 0) + 1;
  }
  const moodBreakdown = Object.entries(moodDistributionMap).map(([mood, count]) => ({ mood, count }));

  // Safely strip locked future-letter content
  const safeLetters = futureLetters.map((l) => l.toSafeResponse(now));

  // Deterministic daily quote based on day of year
  const dayIndex = Math.floor((now - new Date(now.getFullYear(), 0, 0)) / (1000 * 60 * 60 * 24));
  const dailyQuote = DAILY_QUOTES[dayIndex % DAILY_QUOTES.length];

  res.json({
    success: true,
    dailyQuote,
    todaysEntries,
    recentEntries,
    recentMemories,
    currentlyReading,
    currentlyWatching,
    upcomingMilestones,
    futureLetters: safeLetters,
    memoryJarCount,
    bucketStats: { total: bucketTotal, completed: bucketCompleted },
    habitsCount,
    monthlyStats: {
      entriesCount: monthEntriesCount,
      memoriesCount: monthMemoriesCount,
      booksCompleted: monthBooksCount,
      mediaCompleted: monthMediaCount,
      moodBreakdown,
    },
  });
});

exports.getCalendarData = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const now = new Date();
  const year = Number(req.query.year) || now.getFullYear();
  const month = Math.min(12, Math.max(1, Number(req.query.month) || now.getMonth() + 1));

  const start = new Date(year, month - 1, 1);
  const end = new Date(year, month, 1);

  const [entries, memories, milestones, letters, books, media] = await Promise.all([
    JournalEntry.find({ owner: userId, entryDate: { $gte: start, $lt: end } }).select(
      'title mood category entryDate isDraft'
    ),
    Memory.find({ owner: userId, memoryDate: { $gte: start, $lt: end } }).select(
      'title mediaType mediaUrl memoryDate'
    ),
    Milestone.find({ owner: userId }).select('title category eventDate isRecurring isCompleted'),
    FutureLetter.find({ owner: userId, unlockDate: { $gte: start, $lt: end } }),
    Book.find({
      owner: userId,
      $or: [
        { startDate: { $gte: start, $lt: end } },
        { completionDate: { $gte: start, $lt: end } },
      ],
    }).select('title author status startDate completionDate'),
    MediaItem.find({ owner: userId, dateWatched: { $gte: start, $lt: end } }).select(
      'title category status dateWatched'
    ),
  ]);

  const eventsByDay = {};
  const addToDay = (dateVal, item) => {
    if (!dateVal) return;
    const d = new Date(dateVal);
    if (d < start || d >= end) return;
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate()
    ).padStart(2, '0')}`;
    if (!eventsByDay[key]) eventsByDay[key] = [];
    eventsByDay[key].push(item);
  };

  entries.forEach((e) =>
    addToDay(e.entryDate, { type: 'journal', id: e._id, title: e.title, meta: e.mood })
  );
  memories.forEach((m) =>
    addToDay(m.memoryDate, { type: 'memory', id: m._id, title: m.title, meta: m.mediaType, thumb: m.mediaUrl })
  );
  milestones.forEach((ms) => {
    const d = new Date(ms.eventDate);
    const effective = ms.isRecurring ? new Date(year, d.getMonth(), d.getDate()) : d;
    addToDay(effective, { type: 'milestone', id: ms._id, title: ms.title, meta: ms.category });
  });
  letters.forEach((l) => {
    const safe = l.toSafeResponse(now);
    addToDay(safe.unlockDate, {
      type: 'letter',
      id: safe._id,
      title: safe.title,
      meta: safe.isLocked ? 'Locked Capsule' : 'Unlocked Capsule',
    });
  });
  books.forEach((b) => {
    if (b.completionDate) {
      addToDay(b.completionDate, { type: 'book', id: b._id, title: `Finished: ${b.title}`, meta: b.author });
    } else if (b.startDate) {
      addToDay(b.startDate, { type: 'book', id: b._id, title: `Started: ${b.title}`, meta: b.author });
    }
  });
  media.forEach((m) =>
    addToDay(m.dateWatched, { type: 'media', id: m._id, title: `Watched: ${m.title}`, meta: m.category })
  );

  res.json({ success: true, year, month, eventsByDay });
});

exports.globalSearch = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const { q = '', type = 'all', category = '', tag = '', startDate, endDate } = req.query;
  const now = new Date();

  const trimmed = q.trim();
  const regex = trimmed ? new RegExp(trimmed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') : null;

  const dateRange = {};
  if (startDate) dateRange.$gte = new Date(startDate);
  if (endDate) dateRange.$lte = new Date(endDate);
  const hasDateFilter = Boolean(startDate || endDate);

  const shouldQuery = (target) => type === 'all' || type === target;

  const [journal, memories, books, media, milestones, letters, timelines, voiceNotes] = await Promise.all([
    shouldQuery('journal')
      ? JournalEntry.find({
          owner: userId,
          ...(regex ? { $or: [{ title: regex }, { plainText: regex }, { emotionTags: regex }] } : {}),
          ...(category ? { category } : {}),
          ...(tag ? { emotionTags: tag } : {}),
          ...(hasDateFilter ? { entryDate: dateRange } : {}),
        })
          .sort({ entryDate: -1 })
          .limit(20)
      : [],
    shouldQuery('memory')
      ? Memory.find({
          owner: userId,
          ...(regex ? { $or: [{ title: regex }, { description: regex }, { location: regex }, { tags: regex }] } : {}),
          ...(tag ? { tags: tag } : {}),
          ...(hasDateFilter ? { memoryDate: dateRange } : {}),
        })
          .sort({ memoryDate: -1 })
          .limit(20)
      : [],
    shouldQuery('book')
      ? Book.find({
          owner: userId,
          ...(regex ? { $or: [{ title: regex }, { author: regex }, { genre: regex }, { review: regex }] } : {}),
          ...(category ? { genre: category } : {}),
        })
          .sort({ updatedAt: -1 })
          .limit(20)
      : [],
    shouldQuery('media')
      ? MediaItem.find({
          owner: userId,
          ...(regex ? { $or: [{ title: regex }, { genre: regex }, { review: regex }] } : {}),
          ...(category ? { category } : {}),
        })
          .sort({ updatedAt: -1 })
          .limit(20)
      : [],
    shouldQuery('milestone')
      ? Milestone.find({
          owner: userId,
          ...(regex ? { $or: [{ title: regex }, { description: regex }] } : {}),
          ...(category ? { category } : {}),
          ...(hasDateFilter ? { eventDate: dateRange } : {}),
        })
          .sort({ eventDate: -1 })
          .limit(20)
      : [],
    shouldQuery('letter')
      ? FutureLetter.find({
          owner: userId,
          ...(regex ? { title: regex } : {}),
        })
          .sort({ unlockDate: 1 })
          .limit(20)
      : [],
    shouldQuery('timeline')
      ? Timeline.find({
          owner: userId,
          ...(regex ? { $or: [{ title: regex }, { description: regex }] } : {}),
        })
          .sort({ updatedAt: -1 })
          .limit(20)
      : [],
    shouldQuery('voice')
      ? VoiceNote.find({
          owner: userId,
          ...(regex ? { $or: [{ title: regex }, { description: regex }, { letterContent: regex }] } : {}),
          ...(category ? { category } : {}),
        })
          .sort({ recordedAt: -1 })
          .limit(20)
      : [],
  ]);

  // Strictly protect locked future letters in search results
  const safeLetters = letters.map((l) => l.toSafeResponse(now));

  res.json({
    success: true,
    results: {
      journal,
      memories,
      books,
      media,
      milestones,
      letters: safeLetters,
      timelines,
      voiceNotes,
    },
  });
});
