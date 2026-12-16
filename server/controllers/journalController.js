const bcrypt = require('bcrypt');
const JournalEntry = require('../models/JournalEntry');
const User = require('../models/User');
const { AppError, asyncHandler } = require('../utils/errors');
const { resolveDefaultVisibility } = require('../utils/privacy');
const { sanitizeRichHtml, htmlToPlainText } = require('../middleware/sanitize');
const { uploadBuffer, detectMediaType, deleteMedia } = require('../services/storageService');

function parseArrayField(value) {
  if (!value) return [];
  if (Array.isArray(value)) return value.map((v) => String(v).trim()).filter(Boolean);
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed)) return parsed.map((v) => String(v).trim()).filter(Boolean);
    } catch {
      return value
        .split(',')
        .map((v) => v.trim())
        .filter(Boolean);
    }
  }
  return [];
}

function parseJsonObject(value, fallback = {}) {
  if (!value) return fallback;
  if (typeof value === 'object') return value;
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

function redactIfPinLocked(doc) {
  const obj = doc.toObject ? doc.toObject() : { ...doc };
  if (obj.isPinLocked) {
    obj.content = '';
    obj.plainText = 'This entry is protected by your private journal PIN.';
    obj.reflectionAnswers = {};
  }
  return obj;
}

function computeStreaks(entryDates = []) {
  if (entryDates.length === 0) return { currentStreak: 0, longestStreak: 0 };
  const dayKeys = Array.from(
    new Set(
      entryDates.map((d) => {
        const dt = new Date(d);
        return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(
          dt.getDate()
        ).padStart(2, '0')}`;
      })
    )
  ).sort();

  const toDayNum = (key) => {
    const [y, m, d] = key.split('-').map(Number);
    return Math.floor(Date.UTC(y, m - 1, d) / (1000 * 60 * 60 * 24));
  };

  const nums = dayKeys.map(toDayNum);
  let longest = 1;
  let run = 1;
  for (let i = 1; i < nums.length; i += 1) {
    if (nums[i] === nums[i - 1] + 1) {
      run += 1;
      if (run > longest) longest = run;
    } else {
      run = 1;
    }
  }

  const now = new Date();
  const todayNum = Math.floor(
    Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / (1000 * 60 * 60 * 24)
  );
  const lastNum = nums[nums.length - 1];
  let current = 0;
  if (lastNum === todayNum || lastNum === todayNum - 1) {
    current = 1;
    for (let i = nums.length - 1; i > 0; i -= 1) {
      if (nums[i] - nums[i - 1] === 1) current += 1;
      else break;
    }
  }

  return { currentStreak: current, longestStreak: longest };
}

exports.getEntries = asyncHandler(async (req, res) => {
  const {
    q,
    mood,
    category,
    isFavorite,
    isDraft,
    visibility,
    startDate,
    endDate,
    page = 1,
    limit = 12,
  } = req.query;

  const filter = { owner: req.user._id, deletedAt: null };

  if (mood) filter.mood = mood;
  if (category) filter.category = category;
  if (visibility) filter.visibility = visibility;
  if (isFavorite === 'true') filter.isFavorite = true;
  if (isDraft === 'true') filter.isDraft = true;
  else if (isDraft === 'false') filter.isDraft = false;

  if (startDate || endDate) {
    filter.entryDate = {};
    if (startDate) filter.entryDate.$gte = new Date(startDate);
    if (endDate) filter.entryDate.$lte = new Date(endDate);
  }

  if (q && q.trim()) {
    const regex = new RegExp(q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [
      { title: regex },
      { plainText: regex },
      { emotionTags: regex },
      { location: regex },
    ];
  }

  const pageNum = Math.max(1, Number(page) || 1);
  const limitNum = Math.min(50, Math.max(1, Number(limit) || 12));
  const skip = (pageNum - 1) * limitNum;

  const [entries, total, publishedDates] = await Promise.all([
    JournalEntry.find(filter)
      .populate('allowedUsers', 'username name')
      .sort({ entryDate: -1, createdAt: -1 })
      .skip(skip)
      .limit(limitNum),
    JournalEntry.countDocuments(filter),
    JournalEntry.find({ owner: req.user._id, isDraft: false, deletedAt: null })
      .select('entryDate mood')
      .lean(),
  ]);

  const streaks = computeStreaks(publishedDates.map((d) => d.entryDate));
  const moodCalendar = publishedDates.slice(0, 60).map((d) => ({
    date: d.entryDate,
    mood: d.mood,
  }));

  res.json({
    success: true,
    entries: entries.map(redactIfPinLocked),
    streaks,
    moodCalendar,
    pagination: {
      page: pageNum,
      limit: limitNum,
      total,
      totalPages: Math.ceil(total / limitNum) || 1,
    },
  });
});

exports.getEntryById = asyncHandler(async (req, res) => {
  const entry = await JournalEntry.findOne({ _id: req.params.id, owner: req.user._id, deletedAt: null });
  if (!entry) {
    throw new AppError('Journal entry not found.', 404);
  }
  if (entry.isPinLocked) {
    return res.json({ success: true, entry: redactIfPinLocked(entry), locked: true });
  }
  res.json({ success: true, entry });
});

exports.setJournalPin = asyncHandler(async (req, res) => {
  const { pin } = req.body;
  if (!pin || !/^\d{4,8}$/.test(String(pin))) {
    throw new AppError('Journal PIN must be 4 to 8 digits.', 400);
  }
  const hash = await bcrypt.hash(String(pin), 10);
  await User.updateOne({ _id: req.user._id }, { $set: { journalLockPinHash: hash } });
  res.json({ success: true, message: 'Private journal PIN saved ♡' });
});

exports.unlockEntryWithPin = asyncHandler(async (req, res) => {
  const { pin } = req.body;
  const entry = await JournalEntry.findOne({ _id: req.params.id, owner: req.user._id, deletedAt: null });
  if (!entry) throw new AppError('Journal entry not found.', 404);

  const user = await User.findById(req.user._id).select('+journalLockPinHash');
  if (!user?.journalLockPinHash) {
    throw new AppError('No journal PIN has been configured yet.', 400);
  }
  const ok = await bcrypt.compare(String(pin || ''), user.journalLockPinHash);
  if (!ok) {
    throw new AppError('Incorrect journal PIN.', 403);
  }

  res.json({ success: true, entry });
});

exports.createEntry = asyncHandler(async (req, res) => {
  const {
    title,
    content = '',
    templateUsed = '',
    reflectionAnswers,
    entryDate,
    mood,
    emotionTags,
    category,
    weather,
    location,
    locationLat,
    locationLng,
    isFavorite,
    isDraft,
    isPinLocked,
    visibility,
    allowedUsernames,
    allowedUsers,
  } = req.body;

  let resolvedAllowedUsers = Array.isArray(allowedUsers) ? allowedUsers : [];
  if (allowedUsernames) {
    const names = (Array.isArray(allowedUsernames) ? allowedUsernames : String(allowedUsernames).split(','))
      .map((u) => u.trim().toLowerCase().replace(/^@/, ''))
      .filter(Boolean);
    if (names.length > 0) {
      const found = await User.find({ username: { $in: names } }).select('_id').lean();
      resolvedAllowedUsers = found.map((u) => u._id);
    }
  }

  const cleanHtml = sanitizeRichHtml(content);
  const plainText = htmlToPlainText(cleanHtml);

  const photos = [];
  const videos = [];
  const voiceNotes = [];

  if (Array.isArray(req.files) && req.files.length > 0) {
    for (const file of req.files) {
      const uploaded = await uploadBuffer(file, 'dearly/journal');
      const mediaType = detectMediaType(file.mimetype);
      const attachment = {
        url: uploaded.url,
        publicId: uploaded.publicId,
        title: file.originalname,
        sizeBytes: uploaded.sizeBytes || 0,
      };
      if (mediaType === 'photo') photos.push(attachment);
      else if (mediaType === 'video') videos.push(attachment);
      else if (mediaType === 'audio') voiceNotes.push(attachment);
    }
  }

  const pinLockBool = isPinLocked === true || isPinLocked === 'true';
  if (pinLockBool) {
    const userWithPin = await User.findById(req.user._id).select('+journalLockPinHash');
    if (!userWithPin?.journalLockPinHash) {
      throw new AppError('Please set your Journal PIN before locking an entry.', 400);
    }
  }

  const entry = await JournalEntry.create({
    owner: req.user._id,
    title: title || 'Untitled Note',
    content: cleanHtml,
    plainText,
    templateUsed,
    reflectionAnswers: parseJsonObject(reflectionAnswers, {}),
    entryDate: entryDate ? new Date(entryDate) : new Date(),
    mood: mood || 'Peaceful',
    emotionTags: parseArrayField(emotionTags),
    category: category || 'Daily Diary',
    weather: weather || '',
    location: location || '',
    locationLat: locationLat ? Number(locationLat) : null,
    locationLng: locationLng ? Number(locationLng) : null,
    photos,
    videos,
    voiceNotes,
    isFavorite: isFavorite === true || isFavorite === 'true',
    isDraft: isDraft === true || isDraft === 'true',
    isPinLocked: pinLockBool,
    visibility: resolveDefaultVisibility(req.user, visibility, 'only_me'),
    allowedUsers: resolvedAllowedUsers,
  });

  res.status(201).json({ success: true, entry });
});

exports.updateEntry = asyncHandler(async (req, res) => {
  const entry = await JournalEntry.findOne({ _id: req.params.id, owner: req.user._id, deletedAt: null });
  if (!entry) {
    throw new AppError('Journal entry not found.', 404);
  }

  const {
    title,
    content,
    templateUsed,
    reflectionAnswers,
    entryDate,
    mood,
    emotionTags,
    category,
    weather,
    location,
    locationLat,
    locationLng,
    isFavorite,
    isDraft,
    isPinLocked,
    visibility,
    allowedUsernames,
    allowedUsers,
    retainedPhotos,
    retainedVideos,
    retainedVoiceNotes,
  } = req.body;

  if (title !== undefined) entry.title = title;
  if (content !== undefined) {
    entry.content = sanitizeRichHtml(content);
    entry.plainText = htmlToPlainText(entry.content);
  }
  if (templateUsed !== undefined) entry.templateUsed = templateUsed;
  if (reflectionAnswers !== undefined) entry.reflectionAnswers = parseJsonObject(reflectionAnswers, {});
  if (entryDate !== undefined) entry.entryDate = new Date(entryDate);
  if (mood !== undefined) entry.mood = mood;
  if (emotionTags !== undefined) entry.emotionTags = parseArrayField(emotionTags);
  if (category !== undefined) entry.category = category;
  if (weather !== undefined) entry.weather = weather;
  if (location !== undefined) entry.location = location;
  if (locationLat !== undefined) entry.locationLat = locationLat ? Number(locationLat) : null;
  if (locationLng !== undefined) entry.locationLng = locationLng ? Number(locationLng) : null;
  if (isFavorite !== undefined) entry.isFavorite = isFavorite === true || isFavorite === 'true';
  if (isDraft !== undefined) entry.isDraft = isDraft === true || isDraft === 'true';
  if (isPinLocked !== undefined) entry.isPinLocked = isPinLocked === true || isPinLocked === 'true';
  if (visibility !== undefined) entry.visibility = visibility;
  if (allowedUsernames !== undefined || allowedUsers !== undefined) {
    const names = allowedUsernames
      ? (Array.isArray(allowedUsernames) ? allowedUsernames : String(allowedUsernames).split(','))
          .map((u) => u.trim().toLowerCase().replace(/^@/, ''))
          .filter(Boolean)
      : [];
    if (names.length > 0) {
      const found = await User.find({ username: { $in: names } }).select('_id').lean();
      entry.allowedUsers = found.map((u) => u._id);
    } else if (Array.isArray(allowedUsers)) {
      entry.allowedUsers = allowedUsers;
    } else {
      entry.allowedUsers = [];
    }
  }

  if (retainedPhotos !== undefined) {
    try {
      entry.photos = typeof retainedPhotos === 'string' ? JSON.parse(retainedPhotos) : retainedPhotos;
    } catch {
      // ignore
    }
  }
  if (retainedVideos !== undefined) {
    try {
      entry.videos = typeof retainedVideos === 'string' ? JSON.parse(retainedVideos) : retainedVideos;
    } catch {
      // ignore
    }
  }
  if (retainedVoiceNotes !== undefined) {
    try {
      entry.voiceNotes =
        typeof retainedVoiceNotes === 'string' ? JSON.parse(retainedVoiceNotes) : retainedVoiceNotes;
    } catch {
      // ignore
    }
  }

  if (Array.isArray(req.files) && req.files.length > 0) {
    for (const file of req.files) {
      const uploaded = await uploadBuffer(file, 'dearly/journal');
      const mediaType = detectMediaType(file.mimetype);
      const attachment = {
        url: uploaded.url,
        publicId: uploaded.publicId,
        title: file.originalname,
        sizeBytes: uploaded.sizeBytes || 0,
      };
      if (mediaType === 'photo') entry.photos.push(attachment);
      else if (mediaType === 'video') entry.videos.push(attachment);
      else if (mediaType === 'audio') entry.voiceNotes.push(attachment);
    }
  }

  await entry.save();
  res.json({ success: true, entry });
});

exports.toggleFavorite = asyncHandler(async (req, res) => {
  const entry = await JournalEntry.findOne({ _id: req.params.id, owner: req.user._id, deletedAt: null });
  if (!entry) throw new AppError('Journal entry not found.', 404);
  entry.isFavorite = !entry.isFavorite;
  await entry.save();
  res.json({ success: true, entry });
});

exports.deleteEntry = asyncHandler(async (req, res) => {
  const entry = await JournalEntry.findOne({ _id: req.params.id, owner: req.user._id });
  if (!entry) {
    throw new AppError('Journal entry not found.', 404);
  }

  if (req.query.permanent === 'true') {
    const mediaList = [...(entry.photos || []), ...(entry.videos || []), ...(entry.voiceNotes || [])];
    await Promise.all(mediaList.map((m) => deleteMedia(m.publicId)));
    await entry.deleteOne();
  } else {
    entry.deletedAt = new Date();
    await entry.save();
  }

  res.json({ success: true, message: 'Journal entry deleted.' });
});
