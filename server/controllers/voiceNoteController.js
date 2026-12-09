const VoiceNote = require('../models/VoiceNote');
const { AppError, asyncHandler } = require('../utils/errors');
const { uploadBuffer, deleteMedia } = require('../services/storageService');

exports.getVoiceNotes = asyncHandler(async (req, res) => {
  const { category, noteType, q } = req.query;
  const filter = { owner: req.user._id, deletedAt: null };

  if (category) filter.category = category;
  if (noteType) filter.noteType = noteType;
  if (q && q.trim()) {
    const regex = new RegExp(q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ title: regex }, { description: regex }, { letterContent: regex }];
  }

  const notes = await VoiceNote.find(filter)
    .populate('journalEntry', 'title entryDate')
    .sort({ recordedAt: -1, createdAt: -1 });

  res.json({ success: true, notes });
});

exports.createVoiceNote = asyncHandler(async (req, res) => {
  const {
    title,
    description,
    category,
    noteType,
    durationSeconds,
    letterContent,
    paperStyle,
    journalEntry,
    recordedAt,
  } = req.body;

  let audioUrl = req.body.audioUrl || '';
  let publicId = '';

  if (req.file) {
    const uploaded = await uploadBuffer(req.file, 'dearly/voicenotes');
    audioUrl = uploaded.url;
    publicId = uploaded.publicId;
  }

  const resolvedType = noteType || (audioUrl ? 'audio' : 'letter');
  if (resolvedType === 'audio' && !audioUrl && !letterContent) {
    throw new AppError('Please record or upload an audio file, or write a letter.', 400);
  }

  const note = await VoiceNote.create({
    owner: req.user._id,
    title,
    description: description || '',
    category: category || (resolvedType === 'letter' ? 'Handwritten Letter' : 'Voice Note'),
    noteType: resolvedType,
    audioUrl,
    publicId,
    durationSeconds: Number(durationSeconds) || 0,
    letterContent: letterContent || '',
    paperStyle: paperStyle || 'cream',
    journalEntry: journalEntry || null,
    recordedAt: recordedAt ? new Date(recordedAt) : new Date(),
  });

  res.status(201).json({ success: true, note });
});

exports.updateVoiceNote = asyncHandler(async (req, res) => {
  const note = await VoiceNote.findOne({ _id: req.params.id, owner: req.user._id });
  if (!note) throw new AppError('Voice note or letter not found.', 404);

  const fields = ['title', 'description', 'category', 'letterContent', 'paperStyle'];
  for (const f of fields) {
    if (req.body[f] !== undefined) note[f] = req.body[f];
  }

  await note.save();
  res.json({ success: true, note });
});

exports.deleteVoiceNote = asyncHandler(async (req, res) => {
  const note = await VoiceNote.findOne({ _id: req.params.id, owner: req.user._id });
  if (!note) throw new AppError('Voice note or letter not found.', 404);

  if (req.query.permanent === 'true') {
    if (note.publicId) await deleteMedia(note.publicId);
    await note.deleteOne();
  } else {
    note.deletedAt = new Date();
    await note.save();
  }
  res.json({ success: true, message: 'Recording or letter deleted.' });
});
