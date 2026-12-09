const Timeline = require('../models/Timeline');
const TimelineItem = require('../models/TimelineItem');
const User = require('../models/User');
const { AppError, asyncHandler } = require('../utils/errors');
const { uploadBuffer, detectMediaType, deleteMedia } = require('../services/storageService');
const { canViewUserContent, signMediaFieldsDeep } = require('../utils/privacy');

exports.getTimelines = asyncHandler(async (req, res) => {
  const timelines = await Timeline.find({ owner: req.user._id }).sort({ updatedAt: -1 }).lean();
  const counts = await TimelineItem.aggregate([
    { $match: { owner: req.user._id } },
    { $group: { _id: '$timeline', count: { $sum: 1 } } },
  ]);
  const map = new Map(counts.map((c) => [String(c._id), c.count]));
  const enriched = timelines.map((t) => ({ ...t, itemCount: map.get(String(t._id)) || 0 }));
  res.json({ success: true, timelines: enriched });
});

exports.getTimelineDetail = asyncHandler(async (req, res) => {
  const { idOrSlug } = req.params;
  const isObjectId = /^[0-9a-fA-F]{24}$/.test(idOrSlug);

  let timeline = null;
  if (isObjectId) {
    timeline = await Timeline.findById(idOrSlug).populate('owner', 'name username avatarUrl');
  }
  if (!timeline) {
    timeline = await Timeline.findOne({ shareSlug: idOrSlug }).populate('owner', 'name username avatarUrl');
  }
  if (!timeline) {
    throw new AppError('Timeline not found.', 404);
  }

  const isOwner = req.user && String(timeline.owner._id || timeline.owner) === String(req.user._id);
  const fullOwner = await User.findById(timeline.owner._id || timeline.owner).lean();
  const canView = await canViewUserContent(req.user, fullOwner, timeline);
  if (!canView && !isOwner) {
    throw new AppError('This timeline is private.', 403);
  }

  const items = await TimelineItem.find({ timeline: timeline._id }).sort({ orderIndex: 1, eventDate: 1 });
  res.json({
    success: true,
    timeline: signMediaFieldsDeep(timeline, req.user?._id),
    items: signMediaFieldsDeep(items, req.user?._id),
    isOwner,
  });
});

exports.createTimeline = asyncHandler(async (req, res) => {
  const { title, description, visibility } = req.body;
  let coverUrl = req.body.coverUrl || '';
  let coverPublicId = '';

  if (req.file) {
    const uploaded = await uploadBuffer(req.file, 'dearly/timelines');
    coverUrl = uploaded.url;
    coverPublicId = uploaded.publicId;
  }

  const timeline = await Timeline.create({
    owner: req.user._id,
    title,
    description: description || '',
    coverUrl,
    coverPublicId,
    visibility: visibility || 'private',
  });

  res.status(201).json({ success: true, timeline });
});

exports.updateTimeline = asyncHandler(async (req, res) => {
  const timeline = await Timeline.findOne({ _id: req.params.id, owner: req.user._id });
  if (!timeline) throw new AppError('Timeline not found.', 404);

  const { title, description, visibility, coverUrl } = req.body;
  if (title !== undefined) timeline.title = title;
  if (description !== undefined) timeline.description = description;
  if (visibility !== undefined) timeline.visibility = visibility;
  if (coverUrl !== undefined) timeline.coverUrl = coverUrl;

  if (req.file) {
    if (timeline.coverPublicId) await deleteMedia(timeline.coverPublicId);
    const uploaded = await uploadBuffer(req.file, 'dearly/timelines');
    timeline.coverUrl = uploaded.url;
    timeline.coverPublicId = uploaded.publicId;
  }

  await timeline.save();
  res.json({ success: true, timeline });
});

exports.deleteTimeline = asyncHandler(async (req, res) => {
  const timeline = await Timeline.findOne({ _id: req.params.id, owner: req.user._id });
  if (!timeline) throw new AppError('Timeline not found.', 404);

  const items = await TimelineItem.find({ timeline: timeline._id });
  await Promise.all(items.map((i) => deleteMedia(i.publicId)));
  await TimelineItem.deleteMany({ timeline: timeline._id });
  if (timeline.coverPublicId) await deleteMedia(timeline.coverPublicId);
  await timeline.deleteOne();

  res.json({ success: true, message: 'Timeline deleted.' });
});

exports.addTimelineItem = asyncHandler(async (req, res) => {
  const timeline = await Timeline.findOne({ _id: req.params.id, owner: req.user._id });
  if (!timeline) throw new AppError('Timeline not found.', 404);

  const { title, caption, eventDate, dateLabel, location, mediaUrl, mediaType } = req.body;
  let resolvedUrl = mediaUrl || '';
  let publicId = '';
  let resolvedType = mediaType || 'note';

  if (req.file) {
    const uploaded = await uploadBuffer(req.file, 'dearly/timelines');
    resolvedUrl = uploaded.url;
    publicId = uploaded.publicId;
    const detected = detectMediaType(req.file.mimetype);
    resolvedType = detected === 'video' ? 'video' : 'photo';
  } else if (resolvedUrl && resolvedType === 'note') {
    resolvedType = 'photo';
  }

  const maxItem = await TimelineItem.findOne({ timeline: timeline._id }).sort({ orderIndex: -1 });
  const nextOrder = maxItem ? maxItem.orderIndex + 1 : 0;

  const item = await TimelineItem.create({
    owner: req.user._id,
    timeline: timeline._id,
    title,
    caption: caption || '',
    eventDate: eventDate ? new Date(eventDate) : new Date(),
    dateLabel: dateLabel || '',
    location: location || '',
    mediaType: resolvedType,
    mediaUrl: resolvedUrl,
    publicId,
    orderIndex: nextOrder,
  });

  res.status(201).json({ success: true, item });
});

exports.updateTimelineItem = asyncHandler(async (req, res) => {
  const item = await TimelineItem.findOne({
    _id: req.params.itemId,
    timeline: req.params.id,
    owner: req.user._id,
  });
  if (!item) throw new AppError('Timeline item not found.', 404);

  const fields = ['title', 'caption', 'dateLabel', 'location', 'mediaUrl', 'mediaType'];
  for (const f of fields) {
    if (req.body[f] !== undefined) item[f] = req.body[f];
  }
  if (req.body.eventDate !== undefined) item.eventDate = new Date(req.body.eventDate);

  if (req.file) {
    if (item.publicId) await deleteMedia(item.publicId);
    const uploaded = await uploadBuffer(req.file, 'dearly/timelines');
    item.mediaUrl = uploaded.url;
    item.publicId = uploaded.publicId;
    item.mediaType = detectMediaType(req.file.mimetype) === 'video' ? 'video' : 'photo';
  }

  await item.save();
  res.json({ success: true, item });
});

exports.reorderTimelineItems = asyncHandler(async (req, res) => {
  const timeline = await Timeline.findOne({ _id: req.params.id, owner: req.user._id });
  if (!timeline) throw new AppError('Timeline not found.', 404);

  const { orderedIds } = req.body;
  if (!Array.isArray(orderedIds)) {
    throw new AppError('orderedIds array is required.', 400);
  }

  await Promise.all(
    orderedIds.map((itemId, idx) =>
      TimelineItem.updateOne(
        { _id: itemId, timeline: timeline._id, owner: req.user._id },
        { $set: { orderIndex: idx } }
      )
    )
  );

  const items = await TimelineItem.find({ timeline: timeline._id }).sort({ orderIndex: 1, eventDate: 1 });
  res.json({ success: true, items });
});

exports.deleteTimelineItem = asyncHandler(async (req, res) => {
  const item = await TimelineItem.findOne({
    _id: req.params.itemId,
    timeline: req.params.id,
    owner: req.user._id,
  });
  if (!item) throw new AppError('Timeline item not found.', 404);

  if (item.publicId) await deleteMedia(item.publicId);
  await item.deleteOne();
  res.json({ success: true, message: 'Timeline memory removed.' });
});
