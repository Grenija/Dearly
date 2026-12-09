const RecipientLetter = require('../models/RecipientLetter');
const { AppError, asyncHandler } = require('../utils/errors');
const { sanitizeRichHtml } = require('../middleware/sanitize');
const { uploadBuffer, detectMediaType, deleteMedia } = require('../services/storageService');
const { generateRecapPdf } = require('../services/pdfService');

exports.getLetters = asyncHandler(async (req, res) => {
  const letters = await RecipientLetter.find({ owner: req.user._id, deletedAt: null }).sort({
    createdAt: -1,
  });
  res.json({ success: true, letters });
});

exports.getSharedLetter = asyncHandler(async (req, res) => {
  const letter = await RecipientLetter.findOne({
    shareSlug: req.params.slug,
    deletedAt: null,
  }).populate('owner', 'name username');

  if (!letter) throw new AppError('Letter not found.', 404);

  const isOwner = req.user && String(letter.owner._id || letter.owner) === String(req.user._id);
  if (letter.visibility !== 'shared' && !isOwner) {
    throw new AppError('This letter is private.', 403);
  }
  if (!isOwner && letter.scheduledDeliveryDate && new Date() < new Date(letter.scheduledDeliveryDate)) {
    throw new AppError('This letter is scheduled for future delivery.', 403);
  }

  res.json({ success: true, letter });
});

exports.createLetter = asyncHandler(async (req, res) => {
  const { recipientName, relationship, title, content, scheduledDeliveryDate, visibility } = req.body;

  const photos = [];
  const voiceNotes = [];
  if (Array.isArray(req.files)) {
    for (const file of req.files) {
      const uploaded = await uploadBuffer(file, 'dearly/letters');
      const mediaType = detectMediaType(file.mimetype);
      const item = { url: uploaded.url, publicId: uploaded.publicId, title: file.originalname };
      if (mediaType === 'photo') photos.push(item);
      else if (mediaType === 'audio') voiceNotes.push(item);
    }
  }

  const letter = await RecipientLetter.create({
    owner: req.user._id,
    recipientName,
    relationship: relationship || 'Loved One',
    title,
    content: sanitizeRichHtml(content),
    photos,
    voiceNotes,
    scheduledDeliveryDate: scheduledDeliveryDate ? new Date(scheduledDeliveryDate) : null,
    visibility: visibility === 'shared' ? 'shared' : 'private',
  });

  res.status(201).json({ success: true, letter });
});

exports.updateLetter = asyncHandler(async (req, res) => {
  const letter = await RecipientLetter.findOne({ _id: req.params.id, owner: req.user._id, deletedAt: null });
  if (!letter) throw new AppError('Letter not found.', 404);

  const { recipientName, relationship, title, content, scheduledDeliveryDate, visibility } = req.body;
  if (recipientName !== undefined) letter.recipientName = recipientName;
  if (relationship !== undefined) letter.relationship = relationship;
  if (title !== undefined) letter.title = title;
  if (content !== undefined) letter.content = sanitizeRichHtml(content);
  if (scheduledDeliveryDate !== undefined) {
    letter.scheduledDeliveryDate = scheduledDeliveryDate ? new Date(scheduledDeliveryDate) : null;
  }
  if (visibility !== undefined) letter.visibility = visibility === 'shared' ? 'shared' : 'private';

  await letter.save();
  res.json({ success: true, letter });
});

exports.exportLetterPdf = asyncHandler(async (req, res) => {
  const letter = await RecipientLetter.findOne({ _id: req.params.id, owner: req.user._id, deletedAt: null });
  if (!letter) throw new AppError('Letter not found.', 404);

  const plain = letter.content.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  const pdf = await generateRecapPdf({
    title: letter.title,
    subtitle: `For ${letter.recipientName} (${letter.relationship})`,
    statsEntries: [['Written', new Date(letter.createdAt).toDateString()]],
    summary: plain,
    user: req.user,
  });

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="dearly-letter-${letter._id}.pdf"`);
  res.send(pdf);
});

exports.deleteLetter = asyncHandler(async (req, res) => {
  const letter = await RecipientLetter.findOne({ _id: req.params.id, owner: req.user._id });
  if (!letter) throw new AppError('Letter not found.', 404);

  if (req.query.permanent === 'true') {
    await Promise.all([...(letter.photos || []), ...(letter.voiceNotes || [])].map((m) => deleteMedia(m.publicId)));
    await letter.deleteOne();
  } else {
    letter.deletedAt = new Date();
    await letter.save();
  }
  res.json({ success: true, message: 'Letter deleted.' });
});
