const LifeChapter = require('../models/LifeChapter');
const { AppError, asyncHandler } = require('../utils/errors');
const { uploadBuffer, deleteMedia } = require('../services/storageService');
const { resolveDefaultVisibility } = require('../utils/privacy');

function parseList(value) {
  if (!value) return [];
  if (Array.isArray(value)) return value.map((v) => String(v).trim()).filter(Boolean);
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed)) return parsed.map((v) => String(v).trim()).filter(Boolean);
    } catch {
      return value
        .split('\n')
        .map((v) => v.trim())
        .filter(Boolean);
    }
  }
  return [];
}

exports.getChapters = asyncHandler(async (req, res) => {
  const { archived } = req.query;
  const filter = { owner: req.user._id, deletedAt: null };
  if (archived === 'true') filter.isArchived = true;
  else if (archived === 'false') filter.isArchived = false;

  const chapters = await LifeChapter.find(filter)
    .populate('journalEntries', 'title entryDate mood')
    .populate('albums', 'title coverUrl')
    .populate('memories', 'title mediaUrl mediaType memoryDate')
    .populate('milestones', 'title eventDate category')
    .populate('books', 'title author rating')
    .populate('mediaItems', 'title category rating')
    .sort({ orderIndex: 1, startDate: 1, createdAt: 1 });

  res.json({ success: true, chapters });
});

exports.getChapterById = asyncHandler(async (req, res) => {
  const chapter = await LifeChapter.findOne({ _id: req.params.id, owner: req.user._id, deletedAt: null })
    .populate('journalEntries', 'title plainText entryDate mood category')
    .populate('albums', 'title coverUrl description')
    .populate('memories', 'title mediaUrl mediaType memoryDate location')
    .populate('milestones', 'title eventDate category description')
    .populate('books', 'title author rating coverUrl')
    .populate('mediaItems', 'title category rating posterUrl');

  if (!chapter) throw new AppError('Life chapter not found.', 404);
  res.json({ success: true, chapter });
});

exports.createChapter = asyncHandler(async (req, res) => {
  const {
    title,
    description,
    startDate,
    endDate,
    journalEntries,
    albums,
    memories,
    milestones,
    books,
    mediaItems,
    achievements,
    favoriteQuotes,
    closingReflection,
  } = req.body;

  let coverUrl = req.body.coverUrl || '';
  let coverPublicId = '';
  if (req.file) {
    const uploaded = await uploadBuffer(req.file, 'dearly/chapters');
    coverUrl = uploaded.url;
    coverPublicId = uploaded.publicId;
  }

  const maxOrder = await LifeChapter.findOne({ owner: req.user._id }).sort({ orderIndex: -1 });
  const chapter = await LifeChapter.create({
    owner: req.user._id,
    title,
    description: description || '',
    coverUrl,
    coverPublicId,
    startDate: startDate ? new Date(startDate) : null,
    endDate: endDate ? new Date(endDate) : null,
    journalEntries: parseList(journalEntries),
    albums: parseList(albums),
    memories: parseList(memories),
    milestones: parseList(milestones),
    books: parseList(books),
    mediaItems: parseList(mediaItems),
    achievements: parseList(achievements),
    favoriteQuotes: parseList(favoriteQuotes),
    closingReflection: closingReflection || '',
    orderIndex: maxOrder ? maxOrder.orderIndex + 1 : 0,
    visibility: resolveDefaultVisibility(req.user, req.body.visibility),
  });

  res.status(201).json({ success: true, chapter });
});

exports.updateChapter = asyncHandler(async (req, res) => {
  const chapter = await LifeChapter.findOne({ _id: req.params.id, owner: req.user._id, deletedAt: null });
  if (!chapter) throw new AppError('Life chapter not found.', 404);

  const simpleFields = ['title', 'description', 'closingReflection', 'coverUrl'];
  for (const f of simpleFields) {
    if (req.body[f] !== undefined) chapter[f] = req.body[f];
  }
  if (req.body.startDate !== undefined) chapter.startDate = req.body.startDate ? new Date(req.body.startDate) : null;
  if (req.body.endDate !== undefined) chapter.endDate = req.body.endDate ? new Date(req.body.endDate) : null;
  if (req.body.isArchived !== undefined) {
    chapter.isArchived = req.body.isArchived === true || req.body.isArchived === 'true';
  }

  const arrayFields = [
    'journalEntries',
    'albums',
    'memories',
    'milestones',
    'books',
    'mediaItems',
    'achievements',
    'favoriteQuotes',
  ];
  for (const af of arrayFields) {
    if (req.body[af] !== undefined) {
      chapter[af] = parseList(req.body[af]);
    }
  }

  if (req.file) {
    if (chapter.coverPublicId) await deleteMedia(chapter.coverPublicId);
    const uploaded = await uploadBuffer(req.file, 'dearly/chapters');
    chapter.coverUrl = uploaded.url;
    chapter.coverPublicId = uploaded.publicId;
  }

  await chapter.save();
  res.json({ success: true, chapter });
});

exports.reorderChapters = asyncHandler(async (req, res) => {
  const { orderedIds } = req.body;
  if (!Array.isArray(orderedIds)) throw new AppError('orderedIds array is required.', 400);

  await Promise.all(
    orderedIds.map((id, idx) =>
      LifeChapter.updateOne({ _id: id, owner: req.user._id }, { $set: { orderIndex: idx } })
    )
  );
  res.json({ success: true, message: 'Chapters reordered.' });
});

exports.deleteChapter = asyncHandler(async (req, res) => {
  const chapter = await LifeChapter.findOne({ _id: req.params.id, owner: req.user._id });
  if (!chapter) throw new AppError('Life chapter not found.', 404);

  if (req.query.permanent === 'true') {
    if (chapter.coverPublicId) await deleteMedia(chapter.coverPublicId);
    await chapter.deleteOne();
  } else {
    chapter.deletedAt = new Date();
    await chapter.save();
  }
  res.json({ success: true, message: 'Life chapter deleted.' });
});
