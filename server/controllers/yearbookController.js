const JournalEntry = require('../models/JournalEntry');
const Memory = require('../models/Memory');
const Book = require('../models/Book');
const MediaItem = require('../models/MediaItem');
const Milestone = require('../models/Milestone');
const FutureLetter = require('../models/FutureLetter');
const Yearbook = require('../models/Yearbook');
const Notification = require('../models/Notification');
const { AppError, asyncHandler } = require('../utils/errors');
const { generateYearbookPdf } = require('../services/pdfService');
const { uploadBuffer, deleteMedia } = require('../services/storageService');
const { resolveDefaultVisibility } = require('../utils/privacy');

exports.getYearbooks = asyncHandler(async (req, res) => {
  const yearbooks = await Yearbook.find({ owner: req.user._id }).sort({ year: -1, createdAt: -1 });
  res.json({ success: true, yearbooks });
});

exports.getYearbookById = asyncHandler(async (req, res) => {
  const yearbook = await Yearbook.findOne({ _id: req.params.id, owner: req.user._id });
  if (!yearbook) throw new AppError('Yearbook not found.', 404);
  res.json({ success: true, yearbook });
});

exports.generateYearbook = asyncHandler(async (req, res) => {
  const year = Number(req.body.year) || new Date().getFullYear();
  const theme = req.body.theme || 'blush-editorial';
  const title = req.body.title || `My ${year} Dearly Yearbook`;
  const start = new Date(year, 0, 1);
  const end = new Date(year + 1, 0, 1);
  const now = new Date();

  const [entries, memories, books, media, milestones, futureLetters] = await Promise.all([
    JournalEntry.find({ owner: req.user._id, isDraft: false, entryDate: { $gte: start, $lt: end } }).sort({
      isFavorite: -1,
      entryDate: 1,
    }),
    Memory.find({ owner: req.user._id, memoryDate: { $gte: start, $lt: end } }).sort({
      isFavorite: -1,
      memoryDate: 1,
    }),
    Book.find({ owner: req.user._id, status: 'Completed' }).sort({ completionDate: -1 }),
    MediaItem.find({ owner: req.user._id, status: 'Completed' }).sort({ dateWatched: -1 }),
    Milestone.find({ owner: req.user._id, eventDate: { $gte: start, $lt: end } }).sort({ eventDate: 1 }),
    FutureLetter.find({ owner: req.user._id, createdAt: { $gte: start, $lt: end } }),
  ]);

  // Build monthly highlights
  const monthlyMap = new Map();
  for (let m = 0; m < 12; m += 1) {
    const monthName = new Date(year, m, 1).toLocaleString('en-US', { month: 'long' });
    monthlyMap.set(m, { monthName, entries: 0, photos: 0, highlight: '' });
  }
  for (const e of entries) {
    const m = new Date(e.entryDate).getMonth();
    const bucket = monthlyMap.get(m);
    if (bucket) {
      bucket.entries += 1;
      if (!bucket.highlight) bucket.highlight = e.title;
    }
  }
  for (const mem of memories) {
    const m = new Date(mem.memoryDate).getMonth();
    const bucket = monthlyMap.get(m);
    if (bucket) bucket.photos += 1;
  }

  const monthlyItems = Array.from(monthlyMap.values())
    .filter((m) => m.entries > 0 || m.photos > 0)
    .map((m) => ({
      title: m.monthName,
      subtitle: `${m.entries} journal entries · ${m.photos} gallery memories`,
      description: m.highlight ? `Featured entry: "${m.highlight}"` : 'Quiet moments captured.',
    }));

  const favoritePhotos = memories
    .filter((m) => m.mediaType === 'photo')
    .slice(0, 12)
    .map((m) => ({
      title: m.title,
      subtitle: new Date(m.memoryDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      description: m.description || m.location || '',
      mediaUrl: m.mediaUrl,
    }));

  const quotes = books.flatMap((b) =>
    (b.favoriteQuotes || []).map((q) => ({
      title: `"${q}"`,
      subtitle: `— ${b.title} by ${b.author}`,
    }))
  );

  // Never include locked future letter content in yearbook!
  const safeLetters = futureLetters.map((l) => {
    const safe = l.toSafeResponse(now);
    return {
      title: safe.title,
      subtitle: `Unlocks ${new Date(safe.unlockDate).toLocaleDateString()}`,
      description: safe.isUnlocked ? (safe.content || '').slice(0, 220) : 'Sealed in your time capsule until its unlock date.',
    };
  });

  const sections = [
    {
      id: 'monthly_highlights',
      type: 'monthly_highlights',
      title: 'Monthly Memory Highlights',
      enabled: true,
      customNote: 'Each month held its own gentle rhythm.',
      items: monthlyItems,
    },
    {
      id: 'favorite_photos',
      type: 'favorite_photos',
      title: 'Favorite Photographs',
      enabled: true,
      customNote: 'Snapshots worth keeping forever.',
      items: favoritePhotos,
    },
    {
      id: 'life_events',
      type: 'life_events',
      title: 'Milestones & Life Events',
      enabled: true,
      customNote: '',
      items: milestones.map((ms) => ({
        title: ms.title,
        subtitle: new Date(ms.eventDate).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }),
        description: ms.description,
      })),
    },
    {
      id: 'books_read',
      type: 'books_read',
      title: 'Books That Kept Me Company',
      enabled: true,
      customNote: '',
      items: books.slice(0, 12).map((b) => ({
        title: b.title,
        subtitle: `${b.author} · ${'★'.repeat(Math.round(b.rating || 0))}`,
        description: b.review || b.genre,
      })),
    },
    {
      id: 'movies_watched',
      type: 'movies_watched',
      title: 'Films & Series Watched',
      enabled: true,
      customNote: '',
      items: media.slice(0, 12).map((m) => ({
        title: m.title,
        subtitle: `${m.category} · ${m.genre}`,
        description: m.review || '',
      })),
    },
    {
      id: 'favorite_quotes',
      type: 'favorite_quotes',
      title: 'Favorite Quotes',
      enabled: true,
      customNote: '',
      items: quotes.slice(0, 10),
    },
    {
      id: 'journal_highlights',
      type: 'journal_highlights',
      title: 'Journal Highlights',
      enabled: true,
      customNote: '',
      items: entries.slice(0, 8).map((e) => ({
        title: e.title,
        subtitle: `${new Date(e.entryDate).toLocaleDateString()} · ${e.mood}`,
        excerpt: (e.plainText || '').slice(0, 220),
      })),
    },
    {
      id: 'achievements',
      type: 'achievements',
      title: 'Personal Achievements',
      enabled: true,
      customNote: '',
      items: milestones
        .filter((m) => m.category === 'Personal Achievement' || m.isCompleted)
        .map((m) => ({ title: m.title, description: m.description })),
    },
    {
      id: 'future_letters',
      type: 'future_letters',
      title: 'Letters to My Future Self',
      enabled: true,
      customNote: '',
      items: safeLetters,
    },
  ];

  const yearbook = await Yearbook.create({
    owner: req.user._id,
    year,
    title,
    theme,
    coverUrl: favoritePhotos[0]?.mediaUrl || '',
    introduction:
      req.body.introduction ||
      `Welcome to the pages of ${year}. Inside are the small mornings, favorite stories, quiet growth, and moments I never want to forget.`,
    closingReflection:
      req.body.closingReflection ||
      `Thank you, ${year}, for everything you taught me. Here is to carrying this warmth forward.`,
    sections,
    generatedAt: now,
    visibility: resolveDefaultVisibility(req.user, req.body.visibility),
  });

  await Notification.create({
    owner: req.user._id,
    type: 'yearbook',
    title: `Your ${year} Digital Yearbook Is Ready 📖`,
    message: `"${yearbook.title}" has been compiled and is ready to customize or export as a PDF.`,
    link: `/app/yearbooks?id=${yearbook._id}`,
    metadata: { yearbookId: yearbook._id },
  });

  res.status(201).json({ success: true, yearbook });
});

exports.updateYearbook = asyncHandler(async (req, res) => {
  const yearbook = await Yearbook.findOne({ _id: req.params.id, owner: req.user._id });
  if (!yearbook) throw new AppError('Yearbook not found.', 404);

  const { title, subtitle, theme, introduction, closingReflection, sections, coverUrl } = req.body;
  if (title !== undefined) yearbook.title = title;
  if (subtitle !== undefined) yearbook.subtitle = subtitle;
  if (theme !== undefined) yearbook.theme = theme;
  if (introduction !== undefined) yearbook.introduction = introduction;
  if (closingReflection !== undefined) yearbook.closingReflection = closingReflection;
  if (coverUrl !== undefined) yearbook.coverUrl = coverUrl;

  if (sections !== undefined) {
    let parsedSections = sections;
    if (typeof sections === 'string') {
      try {
        parsedSections = JSON.parse(sections);
      } catch {
        parsedSections = yearbook.sections;
      }
    }
    if (Array.isArray(parsedSections)) {
      yearbook.sections = parsedSections;
    }
  }

  if (req.file) {
    if (yearbook.coverPublicId) await deleteMedia(yearbook.coverPublicId);
    const uploaded = await uploadBuffer(req.file, 'dearly/yearbooks');
    yearbook.coverUrl = uploaded.url;
    yearbook.coverPublicId = uploaded.publicId;
  }

  await yearbook.save();
  res.json({ success: true, yearbook });
});

exports.deleteYearbook = asyncHandler(async (req, res) => {
  const yearbook = await Yearbook.findOne({ _id: req.params.id, owner: req.user._id });
  if (!yearbook) throw new AppError('Yearbook not found.', 404);

  if (yearbook.coverPublicId) await deleteMedia(yearbook.coverPublicId);
  await yearbook.deleteOne();
  res.json({ success: true, message: 'Yearbook deleted.' });
});

exports.exportYearbookPdf = asyncHandler(async (req, res) => {
  const yearbook = await Yearbook.findOne({ _id: req.params.id, owner: req.user._id });
  if (!yearbook) throw new AppError('Yearbook not found.', 404);

  const pdfBuffer = await generateYearbookPdf(yearbook, req.user);
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="dearly-yearbook-${yearbook.year}.pdf"`
  );
  res.send(pdfBuffer);
});
