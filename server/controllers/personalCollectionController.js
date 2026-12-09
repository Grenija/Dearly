const PersonalCollection = require('../models/PersonalCollection');
const { AppError, asyncHandler } = require('../utils/errors');
const { uploadBuffer, deleteMedia } = require('../services/storageService');

function parseTags(value) {
  if (!value) return [];
  if (Array.isArray(value)) return value.map((v) => String(v).trim()).filter(Boolean);
  return String(value)
    .split(',')
    .map((v) => v.trim())
    .filter(Boolean);
}

exports.getItems = asyncHandler(async (req, res) => {
  const { category, q } = req.query;
  const filter = { owner: req.user._id };
  if (category) filter.category = category;
  if (q && q.trim()) {
    const regex = new RegExp(q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ title: regex }, { notes: regex }, { category: regex }, { tags: regex }];
  }

  const [items, categories] = await Promise.all([
    PersonalCollection.find(filter).sort({ createdAt: -1 }),
    PersonalCollection.distinct('category', { owner: req.user._id }),
  ]);

  res.json({ success: true, items, categories });
});

exports.createItem = asyncHandler(async (req, res) => {
  const { title, category, notes, location, tags, isFavorite } = req.body;
  let imageUrl = req.body.imageUrl || '';
  let imagePublicId = '';

  if (req.file) {
    const uploaded = await uploadBuffer(req.file, 'dearly/favorites');
    imageUrl = uploaded.url;
    imagePublicId = uploaded.publicId;
  }

  const item = await PersonalCollection.create({
    owner: req.user._id,
    title,
    category: category || 'Cafés',
    notes: notes || '',
    imageUrl,
    imagePublicId,
    location: location || '',
    tags: parseTags(tags),
    isFavorite: isFavorite === undefined ? true : isFavorite === true || isFavorite === 'true',
  });

  res.status(201).json({ success: true, item });
});

exports.updateItem = asyncHandler(async (req, res) => {
  const item = await PersonalCollection.findOne({ _id: req.params.id, owner: req.user._id });
  if (!item) throw new AppError('Collection item not found.', 404);

  const fields = ['title', 'category', 'notes', 'location', 'imageUrl'];
  for (const f of fields) {
    if (req.body[f] !== undefined) item[f] = req.body[f];
  }
  if (req.body.tags !== undefined) item.tags = parseTags(req.body.tags);
  if (req.body.isFavorite !== undefined) {
    item.isFavorite = req.body.isFavorite === true || req.body.isFavorite === 'true';
  }

  if (req.file) {
    if (item.imagePublicId) await deleteMedia(item.imagePublicId);
    const uploaded = await uploadBuffer(req.file, 'dearly/favorites');
    item.imageUrl = uploaded.url;
    item.imagePublicId = uploaded.publicId;
  }

  await item.save();
  res.json({ success: true, item });
});

exports.deleteItem = asyncHandler(async (req, res) => {
  const item = await PersonalCollection.findOne({ _id: req.params.id, owner: req.user._id });
  if (!item) throw new AppError('Collection item not found.', 404);

  if (item.imagePublicId) await deleteMedia(item.imagePublicId);
  await item.deleteOne();
  res.json({ success: true, message: 'Removed from Little Things I Love.' });
});
