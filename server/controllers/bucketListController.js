const BucketList = require('../models/BucketList');
const { AppError, asyncHandler } = require('../utils/errors');
const { uploadBuffer, deleteMedia } = require('../services/storageService');

exports.getBucketItems = asyncHandler(async (req, res) => {
  const { completed, category, priority } = req.query;
  const filter = { owner: req.user._id, deletedAt: null };
  if (completed === 'true') filter.isCompleted = true;
  else if (completed === 'false') filter.isCompleted = false;
  if (category) filter.category = category;
  if (priority) filter.priority = priority;

  const items = await BucketList.find(filter).sort({ isCompleted: 1, createdAt: -1 });
  const total = await BucketList.countDocuments({ owner: req.user._id, deletedAt: null });
  const completedCount = await BucketList.countDocuments({
    owner: req.user._id,
    deletedAt: null,
    isCompleted: true,
  });

  res.json({
    success: true,
    items,
    stats: {
      total,
      completedCount,
      activeCount: total - completedCount,
    },
  });
});

exports.createBucketItem = asyncHandler(async (req, res) => {
  const { title, description, category, priority, targetDate, progress } = req.body;
  let photoUrl = req.body.photoUrl || '';
  let photoPublicId = '';
  if (req.file) {
    const uploaded = await uploadBuffer(req.file, 'dearly/bucket');
    photoUrl = uploaded.url;
    photoPublicId = uploaded.publicId;
  }

  const prog = Math.min(100, Math.max(0, Number(progress) || 0));
  const item = await BucketList.create({
    owner: req.user._id,
    title,
    description: description || '',
    category: category || 'Travel & Adventure',
    priority: priority || 'Soon',
    targetDate: targetDate ? new Date(targetDate) : null,
    photoUrl,
    photoPublicId,
    progress: prog,
    isCompleted: prog === 100,
    completedAt: prog === 100 ? new Date() : null,
  });
  res.status(201).json({ success: true, item });
});

exports.updateBucketItem = asyncHandler(async (req, res) => {
  const item = await BucketList.findOne({ _id: req.params.id, owner: req.user._id, deletedAt: null });
  if (!item) throw new AppError('Bucket list goal not found.', 404);

  const fields = ['title', 'description', 'category', 'priority', 'reflection', 'photoUrl'];
  for (const f of fields) {
    if (req.body[f] !== undefined) item[f] = req.body[f];
  }
  if (req.body.targetDate !== undefined) {
    item.targetDate = req.body.targetDate ? new Date(req.body.targetDate) : null;
  }
  if (req.body.progress !== undefined) {
    item.progress = Math.min(100, Math.max(0, Number(req.body.progress) || 0));
  }
  if (req.body.isCompleted !== undefined) {
    const comp = req.body.isCompleted === true || req.body.isCompleted === 'true';
    item.isCompleted = comp;
    if (comp) {
      item.progress = 100;
      if (!item.completedAt) item.completedAt = new Date();
    } else {
      item.completedAt = null;
    }
  }

  if (req.file) {
    if (item.photoPublicId) await deleteMedia(item.photoPublicId);
    const uploaded = await uploadBuffer(req.file, 'dearly/bucket');
    item.photoUrl = uploaded.url;
    item.photoPublicId = uploaded.publicId;
  }

  await item.save();
  res.json({ success: true, item });
});

exports.deleteBucketItem = asyncHandler(async (req, res) => {
  const item = await BucketList.findOne({ _id: req.params.id, owner: req.user._id });
  if (!item) throw new AppError('Bucket list goal not found.', 404);

  if (req.query.permanent === 'true') {
    if (item.photoPublicId) await deleteMedia(item.photoPublicId);
    await item.deleteOne();
  } else {
    item.deletedAt = new Date();
    await item.save();
  }
  res.json({ success: true, message: 'Bucket list goal deleted.' });
});
