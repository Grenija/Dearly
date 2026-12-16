const Milestone = require('../models/Milestone');
const { AppError, asyncHandler } = require('../utils/errors');
const { uploadBuffer, deleteMedia } = require('../services/storageService');
const { resolveDefaultVisibility } = require('../utils/privacy');

function computeNextOccurrence(milestone) {
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const eventDate = new Date(milestone.eventDate);

  if (!milestone.isRecurring) {
    const diffMs = eventDate.getTime() - todayStart.getTime();
    return {
      nextDate: eventDate,
      daysRemaining: Math.ceil(diffMs / (1000 * 60 * 60 * 24)),
    };
  }

  let next = new Date(now.getFullYear(), eventDate.getMonth(), eventDate.getDate());
  if (next < todayStart) {
    next = new Date(now.getFullYear() + 1, eventDate.getMonth(), eventDate.getDate());
  }
  const diffMs = next.getTime() - todayStart.getTime();
  return {
    nextDate: next,
    daysRemaining: Math.ceil(diffMs / (1000 * 60 * 60 * 24)),
  };
}

exports.getMilestones = asyncHandler(async (req, res) => {
  const { category, completed, q } = req.query;
  const filter = { owner: req.user._id, deletedAt: null };

  if (category) filter.category = category;
  if (completed === 'true') filter.isCompleted = true;
  else if (completed === 'false') filter.isCompleted = false;

  if (q && q.trim()) {
    const regex = new RegExp(q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ title: regex }, { description: regex }, { reflection: regex }];
  }

  const [docs, allDocs] = await Promise.all([
    Milestone.find(filter).sort({ eventDate: 1 }).lean(),
    Milestone.find({ owner: req.user._id, deletedAt: null }).lean(),
  ]);

  const milestones = docs.map((m) => ({
    ...m,
    ...computeNextOccurrence(m),
  }));

  const completedDocs = allDocs.filter((m) => m.isCompleted);
  const stats = {
    total: allDocs.length,
    completedCount: completedDocs.length,
    upcomingCount: allDocs.length - completedDocs.length,
    recurringCount: allDocs.filter((m) => m.isRecurring).length,
    badgesEarned: completedDocs.filter((m) => m.badgeTitle).length || completedDocs.length,
  };

  res.json({ success: true, milestones, stats });
});

exports.createMilestone = asyncHandler(async (req, res) => {
  const {
    title,
    description,
    reflection,
    badgeTitle,
    category,
    eventDate,
    location,
    locationLat,
    locationLng,
    isRecurring,
    reminderEnabled,
    isCompleted,
  } = req.body;

  let photoUrl = req.body.photoUrl || '';
  let photoPublicId = '';

  if (req.file) {
    const uploaded = await uploadBuffer(req.file, 'dearly/milestones');
    photoUrl = uploaded.url;
    photoPublicId = uploaded.publicId;
  }

  const completedBool = isCompleted === true || isCompleted === 'true';

  const milestone = await Milestone.create({
    owner: req.user._id,
    title,
    description: description || '',
    reflection: reflection || '',
    badgeTitle: badgeTitle || (completedBool ? `${category || 'Life'} Achiever` : ''),
    category: category || 'Special Memory',
    eventDate: new Date(eventDate),
    location: location || '',
    locationLat: locationLat ? Number(locationLat) : null,
    locationLng: locationLng ? Number(locationLng) : null,
    photoUrl,
    photoPublicId,
    isRecurring: isRecurring === true || isRecurring === 'true',
    reminderEnabled: reminderEnabled === undefined ? true : reminderEnabled === true || reminderEnabled === 'true',
    isCompleted: completedBool,
    completedAt: completedBool ? new Date() : null,
    visibility: resolveDefaultVisibility(req.user, req.body.visibility),
  });

  res.status(201).json({
    success: true,
    milestone: { ...milestone.toObject(), ...computeNextOccurrence(milestone) },
  });
});

exports.updateMilestone = asyncHandler(async (req, res) => {
  const milestone = await Milestone.findOne({ _id: req.params.id, owner: req.user._id, deletedAt: null });
  if (!milestone) throw new AppError('Milestone not found.', 404);

  const {
    title,
    description,
    reflection,
    badgeTitle,
    category,
    eventDate,
    location,
    locationLat,
    locationLng,
    isRecurring,
    reminderEnabled,
    isCompleted,
  } = req.body;

  if (title !== undefined) milestone.title = title;
  if (description !== undefined) milestone.description = description;
  if (reflection !== undefined) milestone.reflection = reflection;
  if (badgeTitle !== undefined) milestone.badgeTitle = badgeTitle;
  if (category !== undefined) milestone.category = category;
  if (eventDate !== undefined) milestone.eventDate = new Date(eventDate);
  if (location !== undefined) milestone.location = location;
  if (locationLat !== undefined) milestone.locationLat = locationLat ? Number(locationLat) : null;
  if (locationLng !== undefined) milestone.locationLng = locationLng ? Number(locationLng) : null;
  if (isRecurring !== undefined) milestone.isRecurring = isRecurring === true || isRecurring === 'true';
  if (reminderEnabled !== undefined) {
    milestone.reminderEnabled = reminderEnabled === true || reminderEnabled === 'true';
  }
  if (isCompleted !== undefined) {
    const nextComp = isCompleted === true || isCompleted === 'true';
    milestone.isCompleted = nextComp;
    milestone.completedAt = nextComp ? new Date() : null;
    if (nextComp && !milestone.badgeTitle) {
      milestone.badgeTitle = `${milestone.category} Achiever`;
    }
  }

  if (req.file) {
    if (milestone.photoPublicId) await deleteMedia(milestone.photoPublicId);
    const uploaded = await uploadBuffer(req.file, 'dearly/milestones');
    milestone.photoUrl = uploaded.url;
    milestone.photoPublicId = uploaded.publicId;
  }

  await milestone.save();
  res.json({
    success: true,
    milestone: { ...milestone.toObject(), ...computeNextOccurrence(milestone) },
  });
});

exports.deleteMilestone = asyncHandler(async (req, res) => {
  const milestone = await Milestone.findOne({ _id: req.params.id, owner: req.user._id });
  if (!milestone) throw new AppError('Milestone not found.', 404);

  if (req.query.permanent === 'true') {
    if (milestone.photoPublicId) await deleteMedia(milestone.photoPublicId);
    await milestone.deleteOne();
  } else {
    milestone.deletedAt = new Date();
    await milestone.save();
  }
  res.json({ success: true, message: 'Milestone deleted.' });
});
