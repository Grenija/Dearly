const FutureLetter = require('../models/FutureLetter');
const { AppError, asyncHandler } = require('../utils/errors');
const { uploadBuffer, detectMediaType, deleteMedia } = require('../services/storageService');

exports.getFutureLetters = asyncHandler(async (req, res) => {
  const { status, unlockMode, q } = req.query;
  const filter = { owner: req.user._id, deletedAt: null };

  if (unlockMode && ['date', 'manual'].includes(unlockMode)) {
    filter.unlockMode = unlockMode;
  }

  if (q && q.trim()) {
    const regex = new RegExp(q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ title: regex }, { promptPreset: regex }];
  }

  const now = new Date();
  const docs = await FutureLetter.find(filter).sort({ unlockDate: 1, createdAt: -1 });
  let letters = docs.map((doc) => doc.toSafeResponse(now));

  if (status === 'locked') {
    letters = letters.filter((l) => l.isLocked);
  } else if (status === 'unlocked') {
    letters = letters.filter((l) => l.isUnlocked);
  }

  res.json({ success: true, letters });
});

exports.getFutureLetterById = asyncHandler(async (req, res) => {
  const letter = await FutureLetter.findOne({ _id: req.params.id, owner: req.user._id, deletedAt: null });
  if (!letter) throw new AppError('Future letter not found.', 404);

  const now = new Date();
  if (letter.unlockMode === 'date') {
    if (!letter.unlockDate || now < new Date(letter.unlockDate)) {
      return res.status(403).json({
        success: false,
        locked: true,
        message: `This time capsule is sealed until ${new Date(letter.unlockDate).toISOString()}.`,
        letter: letter.toSafeResponse(now),
      });
    }
    if (!letter.isUnlocked) {
      letter.isUnlocked = true;
      if (!letter.openedAt) letter.openedAt = now;
      await letter.save();
    }
  } else {
    // Manual "Open When" letter: user explicitly opening it
    if (!letter.isUnlocked) {
      return res.status(403).json({
        success: false,
        locked: true,
        unlockMode: 'manual',
        message: 'This Open When envelope is still sealed. Click "Open Envelope" when you are ready.',
        letter: letter.toSafeResponse(now),
      });
    }
  }

  return res.json({ success: true, letter: letter.toSafeResponse(now) });
});

/**
 * Explicitly open a manual "Open When" letter (or an already-due date-based letter).
 * Strictly enforces unlockDate on date-based letters.
 */
exports.openFutureLetter = asyncHandler(async (req, res) => {
  const letter = await FutureLetter.findOne({ _id: req.params.id, owner: req.user._id, deletedAt: null });
  if (!letter) throw new AppError('Future letter not found.', 404);

  const now = new Date();
  if (letter.unlockMode === 'date' && (!letter.unlockDate || now < new Date(letter.unlockDate))) {
    return res.status(403).json({
      success: false,
      locked: true,
      message: `This letter is locked until ${new Date(letter.unlockDate).toISOString()}.`,
      letter: letter.toSafeResponse(now),
    });
  }

  letter.isUnlocked = true;
  if (!letter.openedAt) letter.openedAt = now;
  await letter.save();

  return res.json({ success: true, letter: letter.toSafeResponse(now) });
});

exports.createFutureLetter = asyncHandler(async (req, res) => {
  const { title, promptPreset, content, unlockDate, unlockMode = 'date', deliveryEmail } = req.body;

  const mode = unlockMode === 'manual' ? 'manual' : 'date';
  let parsedUnlock = null;

  if (mode === 'date') {
    parsedUnlock = new Date(unlockDate);
    if (!unlockDate || Number.isNaN(parsedUnlock.getTime())) {
      throw new AppError('A valid unlock date is required for scheduled time capsules.', 400);
    }
  } else if (unlockDate) {
    const maybeDate = new Date(unlockDate);
    if (!Number.isNaN(maybeDate.getTime())) parsedUnlock = maybeDate;
  }

  const attachments = [];
  if (Array.isArray(req.files) && req.files.length > 0) {
    for (const file of req.files) {
      const uploaded = await uploadBuffer(file, 'dearly/capsules');
      const mediaType = detectMediaType(file.mimetype);
      if (['photo', 'video', 'audio', 'document'].includes(mediaType)) {
        attachments.push({
          mediaType,
          url: uploaded.url,
          publicId: uploaded.publicId,
          title: file.originalname,
          sizeBytes: uploaded.sizeBytes || 0,
        });
      }
    }
  }

  const now = new Date();
  const isDateUnlocked = mode === 'date' && parsedUnlock && now >= parsedUnlock;

  const letter = await FutureLetter.create({
    owner: req.user._id,
    title,
    promptPreset: promptPreset || '',
    unlockMode: mode,
    content,
    attachments,
    unlockDate: parsedUnlock,
    deliveryEmail:
      mode === 'manual'
        ? false
        : deliveryEmail === undefined
        ? true
        : deliveryEmail === true || deliveryEmail === 'true',
    isUnlocked: Boolean(isDateUnlocked),
  });

  res.status(201).json({
    success: true,
    letter: letter.toSafeResponse(now),
  });
});

exports.updateFutureLetter = asyncHandler(async (req, res) => {
  const letter = await FutureLetter.findOne({ _id: req.params.id, owner: req.user._id, deletedAt: null });
  if (!letter) throw new AppError('Future letter not found.', 404);

  const now = new Date();
  const safe = letter.toSafeResponse(now);

  if (safe.isLocked) {
    const { title, unlockDate, deliveryEmail, promptPreset } = req.body;
    if (title !== undefined) letter.title = title;
    if (promptPreset !== undefined) letter.promptPreset = promptPreset;
    if (unlockDate !== undefined && letter.unlockMode === 'date') {
      const parsed = new Date(unlockDate);
      if (!Number.isNaN(parsed.getTime())) {
        letter.unlockDate = parsed;
        letter.isUnlocked = now >= parsed;
      }
    }
    if (deliveryEmail !== undefined) {
      letter.deliveryEmail = deliveryEmail === true || deliveryEmail === 'true';
    }
    await letter.save();
    return res.json({ success: true, letter: letter.toSafeResponse(now) });
  }

  const { title, promptPreset } = req.body;
  if (title !== undefined) letter.title = title;
  if (promptPreset !== undefined) letter.promptPreset = promptPreset;
  await letter.save();

  return res.json({ success: true, letter: letter.toSafeResponse(now) });
});

exports.deleteFutureLetter = asyncHandler(async (req, res) => {
  const letter = await FutureLetter.findOne({ _id: req.params.id, owner: req.user._id });
  if (!letter) throw new AppError('Future letter not found.', 404);

  if (req.query.permanent === 'true') {
    await Promise.all((letter.attachments || []).map((a) => deleteMedia(a.publicId)));
    await letter.deleteOne();
  } else {
    letter.deletedAt = new Date();
    await letter.save();
  }
  res.json({ success: true, message: 'Future letter deleted.' });
});
