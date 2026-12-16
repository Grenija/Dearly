const JournalEntry = require('../models/JournalEntry');
const Memory = require('../models/Memory');
const Book = require('../models/Book');
const MediaItem = require('../models/MediaItem');
const Milestone = require('../models/Milestone');
const { asyncHandler } = require('../utils/errors');
const { generateRecapPdf } = require('../services/pdfService');

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

async function buildWrappedSummary(userId, { year, month = null, excludePrivate = false }) {
  const start = month ? new Date(year, month - 1, 1) : new Date(year, 0, 1);
  const end = month ? new Date(year, month, 1) : new Date(year + 1, 0, 1);

  const entryQuery = {
    owner: userId,
    isDraft: false,
    deletedAt: null,
    entryDate: { $gte: start, $lt: end },
  };
  const memoryQuery = {
    owner: userId,
    deletedAt: null,
    memoryDate: { $gte: start, $lt: end },
  };

  if (excludePrivate) {
    entryQuery.visibility = { $nin: ['private', 'only_me', 'selected_people'] };
    memoryQuery.visibility = { $nin: ['private', 'only_me', 'selected_people'] };
  }

  const [entries, memories, books, media, milestones, allEntryDates] = await Promise.all([
    JournalEntry.find(entryQuery).sort({ isFavorite: -1, entryDate: -1 }).lean(),
    Memory.find(memoryQuery).sort({ isFavorite: -1, memoryDate: -1 }).lean(),
    Book.find({
      owner: userId,
      status: 'Completed',
      $or: [
        { completionDate: { $gte: start, $lt: end } },
        { completionDate: null, updatedAt: { $gte: start, $lt: end } },
      ],
    }).lean(),
    MediaItem.find({
      owner: userId,
      status: 'Completed',
      $or: [
        { dateWatched: { $gte: start, $lt: end } },
        { dateWatched: null, updatedAt: { $gte: start, $lt: end } },
      ],
    }).lean(),
    Milestone.find({
      owner: userId,
      deletedAt: null,
      eventDate: { $gte: start, $lt: end },
    }).lean(),
    JournalEntry.find({ owner: userId, isDraft: false, deletedAt: null }).select('entryDate').lean(),
  ]);

  const photoMemories = memories.filter((m) => m.mediaType === 'photo');
  const videoMemories = memories.filter((m) => m.mediaType === 'video');

  const pagesRead = books.reduce((sum, b) => sum + (b.totalPages || b.currentPage || 0), 0);
  const moviesWatched = media.filter((m) => m.category === 'Movie').length;
  const seriesCompleted = media.filter((m) => m.category === 'TV Show' || m.category === 'Anime').length;

  const moodCounts = {};
  const monthCounts = {};
  const weekdayCounts = {};
  const tagCounts = {};

  for (const e of entries) {
    if (e.mood) moodCounts[e.mood] = (moodCounts[e.mood] || 0) + 1;
    const d = new Date(e.entryDate);
    const mName = MONTH_NAMES[d.getMonth()];
    const wName = WEEKDAYS[d.getDay()];
    monthCounts[mName] = (monthCounts[mName] || 0) + 1;
    weekdayCounts[wName] = (weekdayCounts[wName] || 0) + 1;
    for (const t of e.emotionTags || []) {
      tagCounts[t] = (tagCounts[t] || 0) + 1;
    }
  }
  for (const m of memories) {
    for (const t of m.tags || []) {
      tagCounts[t] = (tagCounts[t] || 0) + 1;
    }
  }

  const favoriteMood = Object.entries(moodCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || null;
  const mostActiveMonth = Object.entries(monthCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || null;
  const mostActiveDay = Object.entries(weekdayCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || null;
  const topTags = Object.entries(tagCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([tag, count]) => ({ tag, count }));

  const availableYears = Array.from(
    new Set([new Date().getFullYear(), ...allEntryDates.map((e) => new Date(e.entryDate).getFullYear())])
  ).sort((a, b) => b - a);

  const periodLabel = month ? `${MONTH_NAMES[month - 1]} ${year}` : `${year}`;

  const stats = {
    journalCount: entries.length,
    photoCount: photoMemories.length,
    videoCount: videoMemories.length,
    booksCompleted: books.length,
    pagesRead,
    moviesWatched,
    seriesCompleted,
    favoriteMood,
    mostActiveMonth,
    mostActiveDay,
    milestonesAchieved: milestones.length,
    topTags,
    favoriteMemories: photoMemories.slice(0, 6).map((p) => ({
      _id: p._id,
      title: p.title,
      mediaUrl: p.mediaUrl,
      memoryDate: p.memoryDate,
    })),
    personalHighlights: [
      ...entries.slice(0, 3).map((e) => ({ type: 'journal', title: e.title, subtitle: e.mood })),
      ...milestones.slice(0, 3).map((ms) => ({ type: 'milestone', title: ms.title, subtitle: ms.category })),
    ],
  };

  const slides = [
    {
      id: 'intro',
      theme: 'blush',
      eyebrow: 'DEARLY WRAPPED',
      title: `Your ${periodLabel} in Review`,
      stat: `${entries.length + memories.length + books.length + media.length}`,
      statLabel: 'Real memories preserved in your sanctuary',
    },
    {
      id: 'words',
      theme: 'lavender',
      eyebrow: 'YOUR VOICE & PAGES',
      title: entries.length > 0 ? `You wrote ${entries.length} diary entries` : 'Your quiet pages await',
      stat: favoriteMood || 'No moods logged yet',
      statLabel: mostActiveDay ? `Most reflective on ${mostActiveDay}s` : 'Write more entries to reveal patterns',
    },
    {
      id: 'visuals',
      theme: 'ivory',
      eyebrow: 'CAPTURED MOMENTS',
      title: `${photoMemories.length} photos & ${videoMemories.length} videos`,
      stat: mostActiveMonth || periodLabel,
      statLabel: 'Most active journaling chapter',
      photos: stats.favoriteMemories,
    },
    {
      id: 'stories',
      theme: 'sage',
      eyebrow: 'BOOKS & CINEMA',
      title: `${books.length} books · ${moviesWatched} movies · ${seriesCompleted} series`,
      stat: `${pagesRead.toLocaleString()} pages read`,
      statLabel: topTags.length ? `Top tags: ${topTags.map((t) => `#${t.tag}`).join(' ')}` : 'Stories that stayed with you',
    },
    {
      id: 'milestones',
      theme: 'blush',
      eyebrow: 'CELEBRATIONS',
      title: `${milestones.length} milestones celebrated`,
      highlights: stats.personalHighlights,
    },
  ];

  return { periodLabel, stats, slides, availableYears };
}

exports.getWrapped = asyncHandler(async (req, res) => {
  const year = Number(req.query.year) || new Date().getFullYear();
  const month = req.query.month ? Math.min(12, Math.max(1, Number(req.query.month))) : null;
  const excludePrivate = req.query.excludePrivate === 'true';

  const wrapped = await buildWrappedSummary(req.user._id, { year, month, excludePrivate });
  res.json({ success: true, year, month, excludePrivate, ...wrapped });
});

exports.exportWrappedPdf = asyncHandler(async (req, res) => {
  const year = Number(req.query.year) || new Date().getFullYear();
  const month = req.query.month ? Math.min(12, Math.max(1, Number(req.query.month))) : null;
  const excludePrivate = req.query.excludePrivate === 'true';

  const { periodLabel, stats } = await buildWrappedSummary(req.user._id, {
    year,
    month,
    excludePrivate,
  });

  const pdfBuffer = await generateRecapPdf({
    title: `Dearly Wrapped · ${periodLabel}`,
    subtitle: 'Your life, beautifully remembered.',
    statsEntries: [
      ['Journal Entries', stats.journalCount],
      ['Photographs', stats.photoCount],
      ['Videos', stats.videoCount],
      ['Books Completed', stats.booksCompleted],
      ['Pages Read', stats.pagesRead],
      ['Movies Watched', stats.moviesWatched],
      ['Series Completed', stats.seriesCompleted],
      ['Favorite Mood', stats.favoriteMood || 'None logged'],
      ['Most Active Month', stats.mostActiveMonth || 'N/A'],
      ['Most Active Day', stats.mostActiveDay || 'N/A'],
      ['Milestones Achieved', stats.milestonesAchieved],
    ],
    highlights: stats.personalHighlights.map((h) => `${h.title} (${h.subtitle})`),
    user: req.user,
  });

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="dearly-wrapped-${year}.pdf"`);
  res.send(pdfBuffer);
});
