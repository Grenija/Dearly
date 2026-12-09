const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Memory = require('../models/Memory');
const JournalEntry = require('../models/JournalEntry');
const VoiceNote = require('../models/VoiceNote');
const FutureLetter = require('../models/FutureLetter');
const RecipientLetter = require('../models/RecipientLetter');
const MemoryCapsule = require('../models/MemoryCapsule');
const MemoryJar = require('../models/MemoryJar');
const LifeChapter = require('../models/LifeChapter');
const Book = require('../models/Book');
const MediaItem = require('../models/MediaItem');
const PersonalCollection = require('../models/PersonalCollection');
const VisionBoard = require('../models/VisionBoard');
const BucketList = require('../models/BucketList');
const Milestone = require('../models/Milestone');
const Album = require('../models/Album');
const Timeline = require('../models/Timeline');
const { extractToken } = require('./auth');
const { verifySignedUploadUrl, canViewUserContent, isBlockedBetween } = require('../utils/privacy');

async function resolveRequester(req) {
  const token = extractToken(req);
  if (!token) return null;
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    return await User.findById(decoded.id);
  } catch {
    return null;
  }
}

/**
 * Protects local `/uploads/...` files so private photos, videos, voice notes, and locked capsules
 * cannot be accessed via raw URLs without valid signed tokens or DB-verified ownership/visibility.
 */
async function protectUploads(req, res, next) {
  const cleanPath = `/uploads${req.path}`;

  // 1. Time-limited HMAC signed URL issued by an authorized API response
  const { sig, exp, uid } = req.query || {};
  if (sig && exp) {
    if (verifySignedUploadUrl(cleanPath, { sig, exp, uid: uid || 'anon' })) {
      return next();
    }
    return res.status(403).json({ success: false, message: 'Signed media link has expired or is invalid.' });
  }

  const requester = await resolveRequester(req);
  const reqId = requester ? String(requester._id) : null;

  // 2. Check User avatar / cover URLs
  const profileOwner = await User.findOne({
    $or: [{ avatarUrl: cleanPath }, { coverUrl: cleanPath }],
  }).select('_id accountStatus');
  if (profileOwner) {
    if (reqId && (await isBlockedBetween(reqId, profileOwner._id))) {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }
    return next();
  }

  // 3. Check locked self FutureLetters first (never expose before unlockDate!)
  const futureLetter = await FutureLetter.findOne({
    'attachments.url': cleanPath,
  });
  if (futureLetter) {
    if (!reqId || String(futureLetter.owner) !== reqId) {
      return res.status(403).json({ success: false, message: 'Private time capsule media.' });
    }
    if (futureLetter.toSafeResponse(new Date()).isLocked) {
      return res.status(403).json({ success: false, message: 'This time capsule is still locked.' });
    }
    return next();
  }

  // 4. Check MemoryCapsules (enforce unlock date & sender/recipient permissions!)
  const capsule = await MemoryCapsule.findOne({ 'attachments.url': cleanPath });
  if (capsule) {
    const isSender = reqId && String(capsule.sender) === reqId;
    const isRecipient = reqId && capsule.recipients.some((r) => String(r.user) === reqId);
    if (!isSender && !isRecipient) {
      return res.status(403).json({ success: false, message: 'Private memory capsule media.' });
    }
    if (!isSender && !capsule.canRecipientOpen(new Date())) {
      return res.status(403).json({ success: false, message: 'This memory capsule has not unlocked yet.' });
    }
    return next();
  }

  // 5. Check VoiceNotes & RecipientLetters
  const voice = await VoiceNote.findOne({ audioUrl: cleanPath }).populate('owner');
  if (voice) {
    const isSender = reqId && String(voice.owner._id) === reqId;
    const isRecipient = reqId && voice.recipientUser && String(voice.recipientUser) === reqId;
    if (isSender || isRecipient || (await canViewUserContent(requester, voice.owner, voice))) {
      return next();
    }
    return res.status(403).json({ success: false, message: 'Private voice note access denied.' });
  }

  const rLetter = await RecipientLetter.findOne({
    $or: [{ 'photos.url': cleanPath }, { 'voiceNotes.url': cleanPath }],
  }).populate('owner');
  if (rLetter) {
    const isSender = reqId && String(rLetter.owner._id) === reqId;
    const isRecipient = reqId && rLetter.recipientUser && String(rLetter.recipientUser) === reqId;
    if (isSender || isRecipient || rLetter.visibility === 'shared' || rLetter.visibility === 'public') {
      return next();
    }
    return res.status(403).json({ success: false, message: 'Private letter attachment access denied.' });
  }

  // 6. Check shareable Dearly models
  const modelsToCheck = [
    { model: Memory, query: { $or: [{ mediaUrl: cleanPath }, { comparisonMediaUrl: cleanPath }] } },
    { model: JournalEntry, query: { $or: [{ 'photos.url': cleanPath }, { 'videos.url': cleanPath }, { 'voiceNotes.url': cleanPath }] } },
    { model: MemoryJar, query: { photoUrl: cleanPath } },
    { model: LifeChapter, query: { coverUrl: cleanPath } },
    { model: Book, query: { coverUrl: cleanPath } },
    { model: MediaItem, query: { posterUrl: cleanPath } },
    { model: PersonalCollection, query: { imageUrl: cleanPath } },
    { model: VisionBoard, query: { 'items.imageUrl': cleanPath } },
    { model: BucketList, query: { photoUrl: cleanPath } },
    { model: Milestone, query: { photoUrl: cleanPath } },
    { model: Album, query: { coverUrl: cleanPath } },
    { model: Timeline, query: { coverUrl: cleanPath } },
  ];

  for (const { model, query } of modelsToCheck) {
    const doc = await model.findOne(query).populate('owner');
    if (doc) {
      if (await canViewUserContent(requester, doc.owner, doc)) {
        return next();
      }
      return res.status(403).json({ success: false, message: 'You do not have permission to view this private media.' });
    }
  }

  // Require authentication for any unindexed upload fallback
  if (!reqId) {
    return res.status(403).json({ success: false, message: 'Authentication required for private media.' });
  }
  return next();
}

module.exports = {
  protectUploads,
};
