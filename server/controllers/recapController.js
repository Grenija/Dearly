const JournalEntry = require('../models/JournalEntry');
const Memory = require('../models/Memory');
const Book = require('../models/Book');
const MediaItem = require('../models/MediaItem');
const Milestone = require('../models/Milestone');
const MonthlyRecap = require('../models/MonthlyRecap');
const YearlyRecap = require('../models/YearlyRecap');
const { AppError, asyncHandler } = require('../utils/errors');
const { generateRecapPdf } = require('../services/pdfService');

async function computeMonthlyRecapData(userId, year, month) {
  const start = new Date(year, month - 1, 1);
  const end = new Date(year, month, 1);

  const [entries, memories, booksCompleted, mediaWatched, milestones] = await Promise.all([
    JournalEntry.find({ owner: userId, isDraft: false, entryDate: { $gte: start, $lt: end } }).sort({
      isFavorite: -1,
      entryDate: -1,
    }),
    Memory.find({ owner: userId, memoryDate: { $gte: start, $lt: end } }).sort({ isFavorite: -1, memoryDate: -1 }),
    Book.find({
      owner: userId,
      status: 'Completed',
      $or: [
        { completionDate: { $gte: start, $lt: end } },
        { completionDate: null, updatedAt: { $gte: start, $lt: end } },
      ],
    }),
    MediaItem.find({
      owner: userId,
      status: 'Completed',
      $or: [
        { dateWatched: { $gte: start, $lt: end } },
        { dateWatched: null, updatedAt: { $gte: start, $lt: end } },
      ],
    }),
    Milestone.find({ owner: userId, eventDate: { $gte: start, $lt: end } }),
  ]);

  const moodCounts = {};
  for (const e of entries) {
    if (e.mood) moodCounts[e.mood] = (moodCounts[e.mood] || 0) + 1;
  }
  const favoriteMood =
    Object.entries(moodCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || 'Peaceful';

  const photoMemories = memories.filter((m) => m.mediaType === 'photo');
  const videoMemories = memories.filter((m) => m.mediaType === 'video');

  const stats = {
    diaryCount: entries.length,
    photoCount: photoMemories.length,
    videoCount: videoMemories.length,
    booksCompleted: booksCompleted.length,
    moviesWatched: mediaWatched.length,
    milestonesCount: milestones.length,
    favoriteMood,
  };

  const recap = await MonthlyRecap.findOneAndUpdate(
    { owner: userId, year, month },
    {
      $set: {
        stats,
        highlightEntry: entries[0]?._id || null,
        favoritePhotos: photoMemories.slice(0, 6).map((m) => m._id),
      },
      $setOnInsert: {
        achievements: milestones.map((m) => m.title),
        customSummary: '',
      },
    },
    { upsert: true, new: true }
  )
    .populate('highlightEntry', 'title plainText mood entryDate category')
    .populate('favoritePhotos', 'title mediaUrl memoryDate location');

  return recap;
}

async function computeYearlyRecapData(userId, year) {
  const start = new Date(year, 0, 1);
  const end = new Date(year + 1, 0, 1);

  const [entries, memories, books, media, milestones] = await Promise.all([
    JournalEntry.find({ owner: userId, isDraft: false, entryDate: { $gte: start, $lt: end } }),
    Memory.find({ owner: userId, memoryDate: { $gte: start, $lt: end } }).sort({ isFavorite: -1, memoryDate: -1 }),
    Book.find({
      owner: userId,
      status: 'Completed',
      $or: [
        { completionDate: { $gte: start, $lt: end } },
        { completionDate: null, updatedAt: { $gte: start, $lt: end } },
      ],
    }),
    MediaItem.find({
      owner: userId,
      status: 'Completed',
      $or: [
        { dateWatched: { $gte: start, $lt: end } },
        { dateWatched: null, updatedAt: { $gte: start, $lt: end } },
      ],
    }),
    Milestone.find({ owner: userId, eventDate: { $gte: start, $lt: end } }),
  ]);

  const moodMap = {};
  for (const e of entries) {
    if (e.mood) moodMap[e.mood] = (moodMap[e.mood] || 0) + 1;
  }
  const topMoods = Object.entries(moodMap)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([mood, count]) => ({ mood, count }));

  const photoCount = memories.filter((m) => m.mediaType === 'photo').length;
  const videoCount = memories.filter((m) => m.mediaType === 'video').length;

  const stats = {
    totalMemories: entries.length + memories.length + milestones.length,
    diaryCount: entries.length,
    photoCount,
    videoCount,
    booksRead: books.length,
    mediaWatched: media.length,
    milestonesCount: milestones.length,
    topMoods,
  };

  const recap = await YearlyRecap.findOneAndUpdate(
    { owner: userId, year },
    {
      $set: {
        stats,
        favoriteMemories: memories.slice(0, 8).map((m) => m._id),
      },
      $setOnInsert: {
        growthHighlights: milestones.map((m) => m.title),
        summaryText: `A year of ${entries.length} heartfelt diary entries, ${books.length} books finished, and ${memories.length} captured moments.`,
      },
    },
    { upsert: true, new: true }
  ).populate('favoriteMemories', 'title mediaUrl mediaType memoryDate location');

  return recap;
}

exports.getMonthlyRecap = asyncHandler(async (req, res) => {
  const now = new Date();
  const year = Number(req.query.year) || now.getFullYear();
  const month = Math.min(12, Math.max(1, Number(req.query.month) || now.getMonth() + 1));

  const recap = await computeMonthlyRecapData(req.user._id, year, month);
  res.json({ success: true, recap });
});

exports.getYearlyRecap = asyncHandler(async (req, res) => {
  const year = Number(req.query.year) || new Date().getFullYear();
  const recap = await computeYearlyRecapData(req.user._id, year);
  res.json({ success: true, recap });
});

exports.generateRecap = asyncHandler(async (req, res) => {
  const { type = 'monthly', year, month } = req.body;
  const targetYear = Number(year) || new Date().getFullYear();

  if (type === 'yearly') {
    const recap = await computeYearlyRecapData(req.user._id, targetYear);
    return res.json({ success: true, recap });
  }

  const targetMonth = Math.min(12, Math.max(1, Number(month) || new Date().getMonth() + 1));
  const recap = await computeMonthlyRecapData(req.user._id, targetYear, targetMonth);
  return res.json({ success: true, recap });
});

exports.updateMonthlyRecap = asyncHandler(async (req, res) => {
  const recap = await MonthlyRecap.findOne({ _id: req.params.id, owner: req.user._id });
  if (!recap) throw new AppError('Monthly recap not found.', 404);

  if (req.body.customSummary !== undefined) recap.customSummary = req.body.customSummary;
  if (Array.isArray(req.body.achievements)) recap.achievements = req.body.achievements;

  await recap.save();
  const populated = await MonthlyRecap.findById(recap._id)
    .populate('highlightEntry', 'title plainText mood entryDate category')
    .populate('favoritePhotos', 'title mediaUrl memoryDate location');

  res.json({ success: true, recap: populated });
});

exports.updateYearlyRecap = asyncHandler(async (req, res) => {
  const recap = await YearlyRecap.findOne({ _id: req.params.id, owner: req.user._id });
  if (!recap) throw new AppError('Yearly recap not found.', 404);

  if (req.body.summaryText !== undefined) recap.summaryText = req.body.summaryText;
  if (Array.isArray(req.body.growthHighlights)) recap.growthHighlights = req.body.growthHighlights;

  await recap.save();
  const populated = await YearlyRecap.findById(recap._id).populate(
    'favoriteMemories',
    'title mediaUrl mediaType memoryDate location'
  );
  res.json({ success: true, recap: populated });
});

exports.exportRecapPdf = asyncHandler(async (req, res) => {
  const { type = 'monthly', year, month } = req.query;
  const targetYear = Number(year) || new Date().getFullYear();

  if (type === 'yearly') {
    const recap = await computeYearlyRecapData(req.user._id, targetYear);
    const pdfBuffer = await generateRecapPdf({
      title: `${targetYear} Yearly Recap`,
      subtitle: 'Your year in memories, moods, books, and stories',
      statsEntries: [
        ['Total Memories Recorded', recap.stats.totalMemories],
        ['Diary Entries Written', recap.stats.diaryCount],
        ['Photographs Saved', recap.stats.photoCount],
        ['Videos Saved', recap.stats.videoCount],
        ['Books Read', recap.stats.booksRead],
        ['Movies & Shows Watched', recap.stats.mediaWatched],
        ['Milestones Celebrated', recap.stats.milestonesCount],
      ],
      highlights: recap.growthHighlights || [],
      summary: recap.summaryText || '',
      user: req.user,
    });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="dearly-recap-${targetYear}.pdf"`);
    return res.send(pdfBuffer);
  }

  const targetMonth = Math.min(12, Math.max(1, Number(month) || new Date().getMonth() + 1));
  const recap = await computeMonthlyRecapData(req.user._id, targetYear, targetMonth);
  const monthName = new Date(targetYear, targetMonth - 1, 1).toLocaleString('en-US', { month: 'long' });

  const pdfBuffer = await generateRecapPdf({
    title: `${monthName} ${targetYear} Recap`,
    subtitle: 'A quiet look back at your month',
    statsEntries: [
      ['Diary Entries', recap.stats.diaryCount],
      ['Photographs Uploaded', recap.stats.photoCount],
      ['Videos Uploaded', recap.stats.videoCount],
      ['Books Completed', recap.stats.booksCompleted],
      ['Movies & Series Watched', recap.stats.moviesWatched],
      ['Milestones Celebrated', recap.stats.milestonesCount],
      ['Most Frequent Mood', recap.stats.favoriteMood],
    ],
    highlights: recap.achievements || [],
    summary: recap.customSummary || '',
    user: req.user,
  });

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="dearly-recap-${targetYear}-${targetMonth}.pdf"`);
  return res.send(pdfBuffer);
});
