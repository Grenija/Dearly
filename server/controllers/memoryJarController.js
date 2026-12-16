const MemoryJar = require('../models/MemoryJar');
const { AppError, asyncHandler } = require('../utils/errors');
const { uploadBuffer, deleteMedia } = require('../services/storageService');
const { resolveDefaultVisibility } = require('../utils/privacy');

function parseTags(value) {
  if (!value) return [];
  if (Array.isArray(value)) return value.map((v) => String(v).trim()).filter(Boolean);
  return String(value)
    .split(',')
    .map((v) => v.trim())
    .filter(Boolean);
}

exports.getJarNotes = asyncHandler(async (req, res) => {
  const { year, month, category, tag, q } = req.query;
  const filter = { owner: req.user._id, deletedAt: null };

  if (category) filter.category = category;
  if (tag) filter.tags = tag;

  if (year) {
    const y = Number(year);
    const m = month ? Number(month) : null;
    const start = m ? new Date(y, m - 1, 1) : new Date(y, 0, 1);
    const end = m ? new Date(y, m, 1) : new Date(y + 1, 0, 1);
    filter.memoryDate = { $gte: start, $lt: end };
  }

  if (q && q.trim()) {
    const regex = new RegExp(q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ note: regex }, { tags: regex }, { category: regex }];
  }

  const notes = await MemoryJar.find(filter).sort({ memoryDate: -1, createdAt: -1 });
  res.json({ success: true, notes });
});

exports.pickRandomNote = asyncHandler(async (req, res) => {
  const { year, month, category } = req.query;
  const filter = { owner: req.user._id, deletedAt: null };
  if (category) filter.category = category;
  if (year) {
    const y = Number(year);
    const m = month ? Number(month) : null;
    const start = m ? new Date(y, m - 1, 1) : new Date(y, 0, 1);
    const end = m ? new Date(y, m, 1) : new Date(y + 1, 0, 1);
    filter.memoryDate = { $gte: start, $lt: end };
  }

  const count = await MemoryJar.countDocuments(filter);
  if (count === 0) {
    return res.json({ success: true, note: null });
  }

  const randomIndex = Math.floor(Math.random() * count);
  const picked = await MemoryJar.findOne(filter).skip(randomIndex);
  if (picked) {
    picked.openedCount += 1;
    picked.lastOpenedAt = new Date();
    await picked.save();
  }

  return res.json({ success: true, note: picked });
});

exports.createJarNote = asyncHandler(async (req, res) => {
  const { note, memoryDate, category, tags, paperColor } = req.body;
  let photoUrl = req.body.photoUrl || '';
  let photoPublicId = '';

  if (req.file) {
    const uploaded = await uploadBuffer(req.file, 'dearly/jar');
    photoUrl = uploaded.url;
    photoPublicId = uploaded.publicId;
  }

  const colors = ['blush', 'lavender', 'ivory', 'sage'];
  const doc = await MemoryJar.create({
    owner: req.user._id,
    note,
    memoryDate: memoryDate ? new Date(memoryDate) : new Date(),
    category: category || 'Happy Moment',
    tags: parseTags(tags),
    photoUrl,
    photoPublicId,
    paperColor: paperColor || colors[Math.floor(Math.random() * colors.length)],
    visibility: resolveDefaultVisibility(req.user, req.body.visibility),
  });

  res.status(201).json({ success: true, note: doc });
});

exports.updateJarNote = asyncHandler(async (req, res) => {
  const doc = await MemoryJar.findOne({ _id: req.params.id, owner: req.user._id, deletedAt: null });
  if (!doc) throw new AppError('Memory jar note not found.', 404);

  const { note, memoryDate, category, tags, paperColor } = req.body;
  if (note !== undefined) doc.note = note;
  if (memoryDate !== undefined) doc.memoryDate = new Date(memoryDate);
  if (category !== undefined) doc.category = category;
  if (tags !== undefined) doc.tags = parseTags(tags);
  if (paperColor !== undefined) doc.paperColor = paperColor;

  if (req.file) {
    if (doc.photoPublicId) await deleteMedia(doc.photoPublicId);
    const uploaded = await uploadBuffer(req.file, 'dearly/jar');
    doc.photoUrl = uploaded.url;
    doc.photoPublicId = uploaded.publicId;
  }

  await doc.save();
  res.json({ success: true, note: doc });
});

exports.deleteJarNote = asyncHandler(async (req, res) => {
  const doc = await MemoryJar.findOne({ _id: req.params.id, owner: req.user._id });
  if (!doc) throw new AppError('Memory jar note not found.', 404);

  if (req.query.permanent === 'true') {
    if (doc.photoPublicId) await deleteMedia(doc.photoPublicId);
    await doc.deleteOne();
  } else {
    doc.deletedAt = new Date();
    await doc.save();
  }

  res.json({ success: true, message: 'Memory note removed from jar.' });
});
