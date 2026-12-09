const User = require('../models/User');
const Follow = require('../models/Follow');
const RecipientLetter = require('../models/RecipientLetter');
const VoiceNote = require('../models/VoiceNote');
const MemoryCapsule = require('../models/MemoryCapsule');
const Memory = require('../models/Memory');
const Notification = require('../models/Notification');
const { AppError, asyncHandler } = require('../utils/errors');
const { uploadBuffer, detectMediaType } = require('../services/storageService');
const { isBlockedBetween, getBlockedUserIds, signMediaFieldsDeep } = require('../utils/privacy');

async function resolveRecipients(rawList = [], senderId) {
  const arr = Array.isArray(rawList)
    ? rawList
    : typeof rawList === 'string'
      ? rawList.split(',').map((s) => s.trim()).filter(Boolean)
      : [];

  if (arr.length === 0) return [];

  const users = await User.find({
    $or: [
      { _id: { $in: arr.filter((v) => /^[a-f0-9]{24}$/i.test(v)) } },
      { username: { $in: arr.map((v) => v.toLowerCase().replace(/^@/, '')) } },
    ],
    accountStatus: { $ne: 'suspended' },
  }).select('_id name username avatarUrl timezone');

  const valid = [];
  for (const u of users) {
    if (String(u._id) === String(senderId)) continue;
    if (await isBlockedBetween(senderId, u._id)) {
      throw new AppError(`You cannot send messages to @${u.username}.`, 403);
    }
    valid.push(u);
  }
  return valid;
}

exports.getInbox = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const { category = 'all', q = '' } = req.query;
  const blockedIds = await getBlockedUserIds(userId);
  const now = new Date();

  const [letters, voices, capsules] = await Promise.all([
    RecipientLetter.find({
      recipientUser: userId,
      status: 'sent',
      deletedAt: null,
      owner: { $nin: blockedIds },
    })
      .populate('owner', 'name username avatarUrl')
      .sort({ deliveredAt: -1, createdAt: -1 })
      .lean(),
    VoiceNote.find({
      recipientUser: userId,
      deletedAt: null,
      owner: { $nin: blockedIds },
    })
      .populate('owner', 'name username avatarUrl')
      .sort({ recordedAt: -1, createdAt: -1 })
      .lean(),
    MemoryCapsule.find({
      'recipients.user': userId,
      status: { $ne: 'cancelled' },
      sender: { $nin: blockedIds },
    })
      .populate('sender', 'name username avatarUrl')
      .populate('attachedMemories')
      .sort({ createdAt: -1 }),
  ]);

  let items = [];

  for (const l of letters) {
    items.push({
      id: l._id,
      kind: l.isBirthdayLetter ? 'birthday_letter' : 'letter',
      title: l.title,
      preview: (l.content || '').slice(0, 120),
      sender: signMediaFieldsDeep(l.owner, userId),
      receivedAt: l.deliveredAt || l.createdAt,
      isRead: Boolean(l.readAt),
      isArchived: Boolean(l.isArchivedByRecipient),
      isLocked: false,
      item: signMediaFieldsDeep(l, userId),
    });
  }

  for (const v of voices) {
    items.push({
      id: v._id,
      kind: 'voice_note',
      title: v.title,
      preview: v.description || `${v.durationSeconds || 0}s voice note`,
      sender: signMediaFieldsDeep(v.owner, userId),
      receivedAt: v.recordedAt || v.createdAt,
      isRead: Boolean(v.readAt),
      isArchived: Boolean(v.isArchivedByRecipient),
      isLocked: false,
      item: signMediaFieldsDeep(v, userId),
    });
  }

  for (const cap of capsules) {
    const recEntry = cap.recipients.find((r) => String(r.user) === String(userId));
    const safe = cap.toSafeJSON(userId, now);
    const signed = safe.isLocked ? safe : signMediaFieldsDeep(safe, userId);
    items.push({
      id: cap._id,
      kind: 'memory_capsule',
      title: cap.title,
      preview: safe.isLocked
        ? `Locked until ${new Date(cap.unlockDate).toLocaleDateString()}`
        : (cap.specialNote || cap.message || '').slice(0, 120),
      sender: signMediaFieldsDeep(safe.sender, userId),
      receivedAt: cap.unlockedAt || cap.createdAt,
      isRead: Boolean(recEntry?.readAt),
      isArchived: Boolean(recEntry?.archived),
      isLocked: Boolean(safe.isLocked),
      unlockDate: cap.unlockDate,
      item: signed,
    });
  }

  // Category filter
  if (category === 'letters') items = items.filter((i) => i.kind === 'letter' && !i.isArchived);
  else if (category === 'birthday') items = items.filter((i) => i.kind === 'birthday_letter' && !i.isArchived);
  else if (category === 'voiceNotes') items = items.filter((i) => i.kind === 'voice_note' && !i.isArchived);
  else if (category === 'capsules') items = items.filter((i) => i.kind === 'memory_capsule' && !i.isArchived);
  else if (category === 'unread') items = items.filter((i) => !i.isRead && !i.isArchived);
  else if (category === 'archived') items = items.filter((i) => i.isArchived);
  else items = items.filter((i) => !i.isArchived);

  if (q && q.trim()) {
    const needle = q.trim().toLowerCase();
    items = items.filter(
      (i) =>
        i.title.toLowerCase().includes(needle) ||
        (i.sender?.username || '').toLowerCase().includes(needle) ||
        (i.sender?.name || '').toLowerCase().includes(needle) ||
        (!i.isLocked && i.preview.toLowerCase().includes(needle))
    );
  }

  items.sort((a, b) => new Date(b.receivedAt) - new Date(a.receivedAt));

  res.json({
    success: true,
    unreadCount: items.filter((i) => !i.isRead && !i.isArchived).length,
    items,
  });
});

exports.sendUserLetter = asyncHandler(async (req, res) => {
  const {
    recipientUsername,
    title,
    content,
    relationship = 'Friend',
    stationeryStyle = 'blush',
    isBirthdayLetter = false,
    scheduledDeliveryDate = null,
    status = 'sent',
    parentLetter = null,
  } = req.body;

  if (!title || !content) {
    throw new AppError('Letter title and content are required.', 400);
  }

  const recipients = await resolveRecipients([recipientUsername], req.user._id);
  if (recipients.length === 0) {
    throw new AppError('Please choose a valid Dearly recipient username.', 404);
  }
  const recipient = recipients[0];

  const photos = [];
  if (Array.isArray(req.files) && req.files.length > 0) {
    for (const file of req.files) {
      const up = await uploadBuffer(file, 'dearly/letters');
      photos.push({ url: up.url, publicId: up.publicId, title: file.originalname });
    }
  }

  const isScheduled =
    status !== 'draft' && scheduledDeliveryDate && new Date(scheduledDeliveryDate).getTime() > Date.now() + 60 * 1000;
  const finalStatus = status === 'draft' ? 'draft' : isScheduled ? 'scheduled' : 'sent';

  const letter = await RecipientLetter.create({
    owner: req.user._id,
    recipientUser: recipient._id,
    recipientName: recipient.name,
    parentLetter: parentLetter || null,
    relationship,
    title: title.trim(),
    content,
    photos,
    stationeryStyle,
    isBirthdayLetter: isBirthdayLetter === true || isBirthdayLetter === 'true',
    recipientTimezone: recipient.timezone || 'UTC',
    scheduledDeliveryDate: scheduledDeliveryDate ? new Date(scheduledDeliveryDate) : null,
    status: finalStatus,
    deliveredAt: finalStatus === 'sent' ? new Date() : null,
    visibility: 'private',
  });

  if (finalStatus === 'sent') {
    await Notification.create({
      owner: recipient._id,
      sender: req.user._id,
      type: letter.isBirthdayLetter ? 'birthday_letter' : 'letter',
      title: letter.isBirthdayLetter ? 'You Received a Birthday Letter 🎂♡' : 'New Letter in Your Inbox 💌',
      message: `${req.user.name} (@${req.user.username}) sent you "${letter.title}".`,
      link: '/app/inbox?tab=letters',
      dedupeKey: `letter:${letter._id}`,
    });
  }

  await letter.populate('recipientUser', 'name username avatarUrl');
  res.status(201).json({
    success: true,
    message:
      finalStatus === 'draft'
        ? 'Letter saved to drafts.'
        : finalStatus === 'scheduled'
          ? 'Letter scheduled for delivery ♡'
          : `Letter sent to @${recipient.username} ♡`,
    letter: signMediaFieldsDeep(letter, req.user._id),
  });
});

exports.getSentLetters = asyncHandler(async (req, res) => {
  const letters = await RecipientLetter.find({
    owner: req.user._id,
    recipientUser: { $ne: null },
    deletedAt: null,
  })
    .populate('recipientUser', 'name username avatarUrl')
    .sort({ createdAt: -1 })
    .lean();

  res.json({
    success: true,
    letters: signMediaFieldsDeep(letters, req.user._id),
  });
});

exports.updateLetterInboxState = asyncHandler(async (req, res) => {
  const letter = await RecipientLetter.findOne({ _id: req.params.id, deletedAt: null });
  if (!letter) throw new AppError('Letter not found.', 404);
  const isRecipient = letter.recipientUser && String(letter.recipientUser) === String(req.user._id);
  const isSender = String(letter.owner) === String(req.user._id);
  if (!isRecipient && !isSender) throw new AppError('Access denied.', 403);

  if (isRecipient && req.body.markRead) letter.readAt = letter.readAt || new Date();
  if (isRecipient && req.body.archived !== undefined) letter.isArchivedByRecipient = Boolean(req.body.archived);
  if (isSender && req.body.status === 'sent' && letter.status === 'draft') {
    letter.status = 'sent';
    letter.deliveredAt = new Date();
  }
  await letter.save();
  res.json({ success: true, letter });
});

exports.getUpcomingBirthdays = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const blockedIds = await getBlockedUserIds(userId);
  const myFollows = await Follow.find({ follower: userId, status: 'accepted' }).select('following').lean();
  const followingIds = new Set(myFollows.map((f) => String(f.following)));

  const candidates = await User.find({
    _id: { $ne: userId, $nin: blockedIds },
    birthday: { $ne: null },
    accountStatus: { $ne: 'suspended' },
    birthdayVisibility: { $in: ['followers', 'public'] },
  })
    .select('name username avatarUrl birthday birthdayVisibility accountPrivacy timezone')
    .lean();

  const now = new Date();
  const upcoming = [];

  for (const u of candidates) {
    const isFollower = followingIds.has(String(u._id));
    if (u.birthdayVisibility === 'followers' && !isFollower) continue;
    if (u.birthdayVisibility === 'public' && u.accountPrivacy === 'private' && !isFollower) continue;

    const b = new Date(u.birthday);
    const nextBday = new Date(now.getFullYear(), b.getMonth(), b.getDate());
    if (nextBday < new Date(now.getFullYear(), now.getMonth(), now.getDate())) {
      nextBday.setFullYear(now.getFullYear() + 1);
    }
    const daysUntil = Math.ceil((nextBday - now) / (1000 * 60 * 60 * 24));
    upcoming.push({
      _id: u._id,
      name: u.name,
      username: u.username,
      avatarUrl: signMediaFieldsDeep(u.avatarUrl, userId),
      timezone: u.timezone || 'UTC',
      monthDay: nextBday.toLocaleDateString('en-US', { month: 'long', day: 'numeric' }),
      nextBirthdayDate: nextBday.toISOString(),
      daysUntil,
    });
  }

  upcoming.sort((a, b) => a.daysUntil - b.daysUntil);
  res.json({ success: true, birthdays: upcoming });
});

exports.sendVoiceNoteToUser = asyncHandler(async (req, res) => {
  const { recipientUsername, title, description = '', durationSeconds = 0 } = req.body;
  if (!req.file) {
    throw new AppError('Please record or upload an audio file.', 400);
  }
  if (!req.file.mimetype || !req.file.mimetype.startsWith('audio/')) {
    throw new AppError('Only valid audio recordings are allowed.', 400);
  }
  if (Number(durationSeconds) > 600) {
    throw new AppError('Voice notes are limited to 10 minutes (600 seconds).', 400);
  }

  const recipients = await resolveRecipients([recipientUsername], req.user._id);
  if (recipients.length === 0) {
    throw new AppError('Recipient not found.', 404);
  }
  const recipient = recipients[0];

  const uploaded = await uploadBuffer(req.file, 'dearly/voice-notes');
  const note = await VoiceNote.create({
    owner: req.user._id,
    recipientUser: recipient._id,
    title: title || `Voice note from ${req.user.name}`,
    description,
    category: 'Voice Note',
    noteType: 'audio',
    audioUrl: uploaded.url,
    publicId: uploaded.publicId,
    sizeBytes: uploaded.sizeBytes,
    durationSeconds: Number(durationSeconds) || 0,
    visibility: 'only_me',
  });

  await Notification.create({
    owner: recipient._id,
    sender: req.user._id,
    type: 'voice_note',
    title: 'New Voice Note Received 🎙️♡',
    message: `${req.user.name} (@${req.user.username}) sent you a voice note: "${note.title}".`,
    link: '/app/inbox?tab=voiceNotes',
    dedupeKey: `voice_msg:${note._id}`,
  });

  res.status(201).json({
    success: true,
    message: `Voice note sent to @${recipient.username} ♡`,
    voiceNote: signMediaFieldsDeep(note, req.user._id),
  });
});

exports.updateVoiceNoteInboxState = asyncHandler(async (req, res) => {
  const note = await VoiceNote.findOne({ _id: req.params.id, deletedAt: null });
  if (!note) throw new AppError('Voice note not found.', 404);
  const isRecipient = note.recipientUser && String(note.recipientUser) === String(req.user._id);
  const isSender = String(note.owner) === String(req.user._id);
  if (!isRecipient && !isSender) throw new AppError('Access denied.', 403);

  if (isRecipient && req.body.markRead) note.readAt = note.readAt || new Date();
  if (isRecipient && req.body.archived !== undefined) note.isArchivedByRecipient = Boolean(req.body.archived);
  await note.save();
  res.json({ success: true, voiceNote: note });
});

exports.createMemoryCapsule = asyncHandler(async (req, res) => {
  const {
    recipientUsernames,
    title,
    message,
    specialNote = '',
    coverDesign = 'blush-ribbon',
    openMode = 'immediate',
    unlockDate = null,
    timezone = 'UTC',
    attachedMemoryIds = [],
  } = req.body;

  if (!title || !message) {
    throw new AppError('Capsule title and message are required.', 400);
  }

  const recipients = await resolveRecipients(recipientUsernames, req.user._id);
  if (recipients.length === 0) {
    throw new AppError('Please select at least one valid Dearly recipient.', 400);
  }

  let parsedMemoryIds = [];
  if (typeof attachedMemoryIds === 'string') {
    try {
      parsedMemoryIds = JSON.parse(attachedMemoryIds);
    } catch {
      parsedMemoryIds = attachedMemoryIds.split(',').map((s) => s.trim()).filter(Boolean);
    }
  } else if (Array.isArray(attachedMemoryIds)) {
    parsedMemoryIds = attachedMemoryIds;
  }

  // Verify sender owns any attachedMemories
  const ownedMemories =
    parsedMemoryIds.length > 0
      ? await Memory.find({ _id: { $in: parsedMemoryIds }, owner: req.user._id, deletedAt: null }).select('_id')
      : [];

  const attachments = [];
  if (Array.isArray(req.files) && req.files.length > 0) {
    for (const file of req.files) {
      const up = await uploadBuffer(file, 'dearly/capsules');
      const mt = detectMediaType(file.mimetype);
      attachments.push({
        mediaType: mt === 'photo' || mt === 'video' || mt === 'audio' ? mt : 'photo',
        url: up.url,
        publicId: up.publicId,
        caption: file.originalname,
        sizeBytes: up.sizeBytes,
      });
    }
  }

  const parsedUnlock = unlockDate ? new Date(unlockDate) : null;
  const now = new Date();
  const isImmediate = openMode !== 'scheduled' || !parsedUnlock || parsedUnlock <= now;

  const capsule = await MemoryCapsule.create({
    sender: req.user._id,
    recipients: recipients.map((r) => ({ user: r._id })),
    title: title.trim(),
    message,
    specialNote,
    coverDesign,
    attachments,
    attachedMemories: ownedMemories.map((m) => m._id),
    openMode: openMode === 'scheduled' ? 'scheduled' : 'immediate',
    unlockDate: parsedUnlock,
    timezone,
    isUnlocked: isImmediate,
    unlockedAt: isImmediate ? now : null,
    unlockNotificationSent: isImmediate,
    status: 'active',
  });

  for (const r of recipients) {
    await Notification.create({
      owner: r._id,
      sender: req.user._id,
      type: 'memory_capsule',
      title: isImmediate ? 'You Received a Memory Capsule ✨' : 'A Time-Locked Memory Capsule Awaits ⏳',
      message: isImmediate
        ? `${req.user.name} sent you "${capsule.title}" — open it in your Dearly Inbox.`
        : `${req.user.name} sent you "${capsule.title}", scheduled to unlock on ${parsedUnlock.toDateString()}.`,
      link: '/app/inbox?tab=capsules',
      dedupeKey: `cap_create:${capsule._id}:${r._id}`,
      metadata: { capsuleId: capsule._id },
    });
  }

  res.status(201).json({
    success: true,
    message: isImmediate ? 'Memory Capsule sent ♡' : 'Scheduled Memory Capsule sealed & sent ♡',
    capsule: signMediaFieldsDeep(capsule.toSafeJSON(req.user._id), req.user._id),
  });
});

exports.listMemoryCapsules = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const blockedIds = await getBlockedUserIds(userId);
  const now = new Date();

  const [sentDocs, receivedDocs] = await Promise.all([
    MemoryCapsule.find({ sender: userId, status: { $ne: 'cancelled' } })
      .populate('recipients.user', 'name username avatarUrl')
      .sort({ createdAt: -1 }),
    MemoryCapsule.find({
      'recipients.user': userId,
      status: { $ne: 'cancelled' },
      sender: { $nin: blockedIds },
    })
      .populate('sender', 'name username avatarUrl')
      .populate('attachedMemories')
      .sort({ createdAt: -1 }),
  ]);

  const sent = sentDocs.map((c) => signMediaFieldsDeep(c.toSafeJSON(userId, now), userId));
  const received = receivedDocs.map((c) => {
    const safe = c.toSafeJSON(userId, now);
    return safe.isLocked ? safe : signMediaFieldsDeep(safe, userId);
  });

  res.json({ success: true, sent, received });
});

exports.getMemoryCapsuleById = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const now = new Date();
  const capsule = await MemoryCapsule.findById(req.params.id)
    .populate('sender', 'name username avatarUrl')
    .populate('recipients.user', 'name username avatarUrl')
    .populate('attachedMemories');

  if (!capsule || capsule.status === 'cancelled') {
    throw new AppError('Memory Capsule not found.', 404);
  }

  const isSender = String(capsule.sender._id) === String(userId);
  const isRecipient = capsule.recipients.some((r) => String(r.user._id) === String(userId));
  if (!isSender && !isRecipient) {
    throw new AppError('You do not have permission to view this Memory Capsule.', 403);
  }
  if (await isBlockedBetween(capsule.sender._id, userId)) {
    throw new AppError('Capsule unavailable.', 403);
  }

  const safe = capsule.toSafeJSON(userId, now);
  res.json({
    success: true,
    capsule: safe.isLocked ? safe : signMediaFieldsDeep(safe, userId),
  });
});

exports.openMemoryCapsule = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const now = new Date();
  const capsule = await MemoryCapsule.findById(req.params.id)
    .populate('sender', 'name username avatarUrl')
    .populate('attachedMemories');

  if (!capsule || capsule.status === 'cancelled') {
    throw new AppError('Memory Capsule not found.', 404);
  }

  const recEntry = capsule.recipients.find((r) => String(r.user) === String(userId));
  if (!recEntry && String(capsule.sender._id) !== String(userId)) {
    throw new AppError('You are not a recipient of this Memory Capsule.', 403);
  }

  if (!capsule.canRecipientOpen(now)) {
    return res.status(403).json({
      success: false,
      isLocked: true,
      unlockDate: capsule.unlockDate,
      message: `This Memory Capsule unlocks on ${new Date(capsule.unlockDate).toUTCString()}. It cannot be opened early.`,
    });
  }

  if (!capsule.isUnlocked) {
    capsule.isUnlocked = true;
    capsule.unlockedAt = now;
  }
  if (recEntry && !recEntry.readAt) {
    recEntry.readAt = now;
  }
  await capsule.save();

  const safe = capsule.toSafeJSON(userId, now);
  res.json({
    success: true,
    message: 'Memory Capsule unlocked ♡',
    capsule: signMediaFieldsDeep(safe, userId),
  });
});

exports.archiveMemoryCapsule = asyncHandler(async (req, res) => {
  const capsule = await MemoryCapsule.findById(req.params.id);
  if (!capsule) throw new AppError('Capsule not found.', 404);
  const rec = capsule.recipients.find((r) => String(r.user) === String(req.user._id));
  if (!rec) throw new AppError('Access denied.', 403);
  rec.archived = req.body.archived !== undefined ? Boolean(req.body.archived) : true;
  await capsule.save();
  res.json({ success: true, message: 'Capsule archive updated.' });
});

exports.deleteOrCancelMemoryCapsule = asyncHandler(async (req, res) => {
  const capsule = await MemoryCapsule.findById(req.params.id);
  if (!capsule) throw new AppError('Capsule not found.', 404);
  if (String(capsule.sender) !== String(req.user._id)) {
    throw new AppError('Only the sender can cancel this Memory Capsule.', 403);
  }
  capsule.status = 'cancelled';
  await capsule.save();
  res.json({ success: true, message: 'Memory Capsule cancelled.' });
});
