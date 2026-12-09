const JournalEntry = require('../models/JournalEntry');
const Memory = require('../models/Memory');
const Book = require('../models/Book');
const MediaItem = require('../models/MediaItem');
const Milestone = require('../models/Milestone');
const FutureLetter = require('../models/FutureLetter');
const LifeChapter = require('../models/LifeChapter');
const { asyncHandler } = require('../utils/errors');

exports.getMemoryMap = asyncHandler(async (req, res) => {
  const userId = req.user._id;

  const [memories, entries, milestones] = await Promise.all([
    Memory.find({
      owner: userId,
      deletedAt: null,
      $or: [{ location: { $ne: '' } }, { locationLat: { $ne: null } }],
    })
      .sort({ memoryDate: -1 })
      .lean(),
    JournalEntry.find({
      owner: userId,
      deletedAt: null,
      isDraft: false,
      $or: [{ location: { $ne: '' } }, { locationLat: { $ne: null } }],
    })
      .select('title plainText entryDate mood location locationLat locationLng photos isPinLocked')
      .sort({ entryDate: -1 })
      .lean(),
    Milestone.find({
      owner: userId,
      deletedAt: null,
      $or: [{ location: { $ne: '' } }, { locationLat: { $ne: null } }],
    })
      .sort({ eventDate: -1 })
      .lean(),
  ]);

  const pins = [
    ...memories.map((m) => ({
      type: 'memory',
      id: m._id,
      title: m.title,
      subtitle: m.description,
      date: m.memoryDate,
      location: m.location,
      lat: m.locationLat,
      lng: m.locationLng,
      mediaUrl: m.mediaUrl,
    })),
    ...entries.map((e) => ({
      type: 'journal',
      id: e._id,
      title: e.title,
      subtitle: e.isPinLocked ? 'PIN-protected entry' : (e.plainText || '').slice(0, 140),
      date: e.entryDate,
      location: e.location,
      lat: e.locationLat,
      lng: e.locationLng,
      mediaUrl: e.photos?.[0]?.url || '',
    })),
    ...milestones.map((ms) => ({
      type: 'milestone',
      id: ms._id,
      title: ms.title,
      subtitle: ms.description,
      date: ms.eventDate,
      location: ms.location,
      lat: ms.locationLat,
      lng: ms.locationLng,
      mediaUrl: ms.photoUrl || '',
    })),
  ];

  res.json({ success: true, pins });
});

exports.getTimeMachine = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const now = new Date();
  const year = Number(req.query.year) || now.getFullYear();
  const month = req.query.month ? Math.min(12, Math.max(1, Number(req.query.month))) : null;

  const start = month ? new Date(year, month - 1, 1) : new Date(year, 0, 1);
  const end = month ? new Date(year, month, 1) : new Date(year + 1, 0, 1);

  const [entries, memories, books, media, milestones, letters, chapters] = await Promise.all([
    JournalEntry.find({
      owner: userId,
      deletedAt: null,
      isDraft: false,
      entryDate: { $gte: start, $lt: end },
    })
      .sort({ entryDate: -1 })
      .lean(),
    Memory.find({
      owner: userId,
      deletedAt: null,
      memoryDate: { $gte: start, $lt: end },
    })
      .sort({ memoryDate: -1 })
      .lean(),
    Book.find({
      owner: userId,
      $or: [
        { completionDate: { $gte: start, $lt: end } },
        { startDate: { $gte: start, $lt: end } },
      ],
    }).lean(),
    MediaItem.find({
      owner: userId,
      dateWatched: { $gte: start, $lt: end },
    }).lean(),
    Milestone.find({
      owner: userId,
      deletedAt: null,
      eventDate: { $gte: start, $lt: end },
    }).lean(),
    FutureLetter.find({
      owner: userId,
      deletedAt: null,
      createdAt: { $gte: start, $lt: end },
    }),
    LifeChapter.find({
      owner: userId,
      deletedAt: null,
      $or: [
        { startDate: { $lte: end }, endDate: { $gte: start } },
        { startDate: { $gte: start, $lt: end } },
      ],
    }).lean(),
  ]);

  const moodCounts = {};
  entries.forEach((e) => {
    if (e.mood) moodCounts[e.mood] = (moodCounts[e.mood] || 0) + 1;
  });

  res.json({
    success: true,
    year,
    month,
    entries: entries.map((e) => ({
      ...e,
      plainText: e.isPinLocked ? 'PIN-protected entry' : e.plainText,
      content: e.isPinLocked ? '' : e.content,
    })),
    memories,
    books,
    media,
    milestones,
    letters: letters.map((l) => l.toSafeResponse(now)),
    chapters,
    moodHistory: Object.entries(moodCounts).map(([mood, count]) => ({ mood, count })),
  });
});

exports.getBirthdayCountdown = asyncHandler(async (req, res) => {
  const user = req.user;
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  let nextBirthday = null;
  let daysRemaining = null;
  let pastBirthdayMemories = [];
  let birthdayPhotos = [];

  if (user.birthday) {
    const b = new Date(user.birthday);
    let candidate = new Date(now.getFullYear(), b.getMonth(), b.getDate());
    if (candidate < todayStart) {
      candidate = new Date(now.getFullYear() + 1, b.getMonth(), b.getDate());
    }
    nextBirthday = candidate;
    daysRemaining = Math.ceil((candidate.getTime() - todayStart.getTime()) / (1000 * 60 * 60 * 24));

    const [allEntries, allPhotos] = await Promise.all([
      JournalEntry.find({ owner: user._id, deletedAt: null, isDraft: false }).lean(),
      Memory.find({ owner: user._id, deletedAt: null, mediaType: 'photo' }).lean(),
    ]);

    pastBirthdayMemories = allEntries.filter((e) => {
      const d = new Date(e.entryDate);
      return d.getMonth() === b.getMonth() && d.getDate() === b.getDate();
    });
    birthdayPhotos = allPhotos.filter((m) => {
      const d = new Date(m.memoryDate);
      return d.getMonth() === b.getMonth() && d.getDate() === b.getDate();
    });
  }

  const birthdayLetters = await FutureLetter.find({
    owner: user._id,
    deletedAt: null,
    $or: [{ promptPreset: /birthday/i }, { title: /birthday/i }],
  });

  res.json({
    success: true,
    birthday: user.birthday,
    nextBirthday,
    daysRemaining,
    birthdayWish: user.birthdayWish || '',
    birthdayReflection: user.birthdayReflection || '',
    birthdayTheme: user.birthdayTheme || 'blush',
    pastBirthdayMemories,
    birthdayPhotos,
    birthdayLetters: birthdayLetters.map((l) => l.toSafeResponse(now)),
  });
});
