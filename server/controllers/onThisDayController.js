const JournalEntry = require('../models/JournalEntry');
const Memory = require('../models/Memory');
const Book = require('../models/Book');
const MediaItem = require('../models/MediaItem');
const Milestone = require('../models/Milestone');
const FutureLetter = require('../models/FutureLetter');
const { asyncHandler } = require('../utils/errors');

function sameMonthDay(dateVal, targetMonth, targetDay) {
  if (!dateVal) return false;
  const d = new Date(dateVal);
  return d.getMonth() + 1 === targetMonth && d.getDate() === targetDay;
}

exports.getOnThisDay = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const now = new Date();
  const targetMonth = Math.min(12, Math.max(1, Number(req.query.month) || now.getMonth() + 1));
  const targetDay = Math.min(31, Math.max(1, Number(req.query.day) || now.getDate()));
  const includeCurrentYear = req.query.includeCurrentYear !== 'false';
  const currentYear = now.getFullYear();

  const [entries, memories, books, media, milestones, letters] = await Promise.all([
    JournalEntry.find({ owner: userId, isDraft: false, deletedAt: null }).sort({ entryDate: -1 }).lean(),
    Memory.find({ owner: userId, deletedAt: null }).sort({ memoryDate: -1 }).lean(),
    Book.find({ owner: userId }).lean(),
    MediaItem.find({ owner: userId }).lean(),
    Milestone.find({ owner: userId, deletedAt: null }).lean(),
    FutureLetter.find({ owner: userId, deletedAt: null }),
  ]);

  const items = [];

  for (const e of entries) {
    if (sameMonthDay(e.entryDate, targetMonth, targetDay)) {
      const year = new Date(e.entryDate).getFullYear();
      if (!includeCurrentYear && year === currentYear) continue;
      items.push({
        type: 'journal',
        year,
        date: e.entryDate,
        id: e._id,
        title: e.title,
        subtitle: `${e.mood} · ${e.category}`,
        description: e.plainText || '',
        mediaUrl: e.photos?.[0]?.url || '',
        link: `/app/diary?id=${e._id}`,
      });
    }
  }

  for (const m of memories) {
    if (sameMonthDay(m.memoryDate, targetMonth, targetDay)) {
      const year = new Date(m.memoryDate).getFullYear();
      if (!includeCurrentYear && year === currentYear) continue;
      items.push({
        type: m.mediaType === 'video' ? 'video' : 'photo',
        year,
        date: m.memoryDate,
        id: m._id,
        title: m.title,
        subtitle: m.location || 'Memory Gallery',
        description: m.description || '',
        mediaUrl: m.mediaUrl,
        mediaType: m.mediaType,
        link: '/app/gallery',
      });
    }
  }

  for (const b of books) {
    const matchDate = b.completionDate && sameMonthDay(b.completionDate, targetMonth, targetDay)
      ? b.completionDate
      : b.startDate && sameMonthDay(b.startDate, targetMonth, targetDay)
      ? b.startDate
      : null;
    if (matchDate) {
      const year = new Date(matchDate).getFullYear();
      if (!includeCurrentYear && year === currentYear) continue;
      items.push({
        type: 'book',
        year,
        date: matchDate,
        id: b._id,
        title: b.title,
        subtitle: `${b.author} · ${b.status}`,
        description: b.review || b.favoriteQuotes?.[0] || '',
        mediaUrl: b.coverUrl || '',
        link: '/app/books',
      });
    }
  }

  for (const mv of media) {
    if (sameMonthDay(mv.dateWatched, targetMonth, targetDay)) {
      const year = new Date(mv.dateWatched).getFullYear();
      if (!includeCurrentYear && year === currentYear) continue;
      items.push({
        type: 'media',
        year,
        date: mv.dateWatched,
        id: mv._id,
        title: mv.title,
        subtitle: `${mv.category} · ${mv.genre}`,
        description: mv.review || '',
        mediaUrl: mv.posterUrl || '',
        link: '/app/media',
      });
    }
  }

  for (const ms of milestones) {
    if (sameMonthDay(ms.eventDate, targetMonth, targetDay)) {
      const year = new Date(ms.eventDate).getFullYear();
      if (!includeCurrentYear && year === currentYear) continue;
      items.push({
        type: 'milestone',
        year,
        date: ms.eventDate,
        id: ms._id,
        title: ms.title,
        subtitle: ms.category,
        description: ms.description || '',
        mediaUrl: ms.photoUrl || '',
        link: '/app/milestones',
      });
    }
  }

  for (const fl of letters) {
    const safe = fl.toSafeResponse(now);
    if (!safe.isUnlocked) continue;
    const matchDate =
      (safe.unlockDate && sameMonthDay(safe.unlockDate, targetMonth, targetDay) && safe.unlockDate) ||
      (sameMonthDay(safe.createdAt, targetMonth, targetDay) && safe.createdAt);
    if (matchDate) {
      const year = new Date(matchDate).getFullYear();
      if (!includeCurrentYear && year === currentYear) continue;
      items.push({
        type: 'letter',
        year,
        date: matchDate,
        id: safe._id,
        title: safe.title,
        subtitle: 'Unlocked Future Letter',
        description: safe.content || '',
        link: '/app/time-capsule',
      });
    }
  }

  items.sort((a, b) => new Date(b.date) - new Date(a.date));

  const yearMap = new Map();
  for (const item of items) {
    if (!yearMap.has(item.year)) {
      const diff = currentYear - item.year;
      const label =
        diff === 0
          ? 'This year'
          : diff === 1
          ? 'On this day, 1 year ago'
          : diff > 1
          ? `On this day, ${diff} years ago`
          : `Year ${item.year}`;
      yearMap.set(item.year, { year: item.year, label, items: [] });
    }
    yearMap.get(item.year).items.push(item);
  }

  const years = Array.from(yearMap.values()).sort((a, b) => b.year - a.year);

  res.json({
    success: true,
    month: targetMonth,
    day: targetDay,
    totalCount: items.length,
    years,
    items,
  });
});
