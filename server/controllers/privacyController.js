const User = require('../models/User');
const Block = require('../models/Block');
const Report = require('../models/Report');
const JournalEntry = require('../models/JournalEntry');
const Memory = require('../models/Memory');
const Album = require('../models/Album');
const MemoryJar = require('../models/MemoryJar');
const Book = require('../models/Book');
const MediaItem = require('../models/MediaItem');
const PersonalCollection = require('../models/PersonalCollection');
const LifeChapter = require('../models/LifeChapter');
const Soundtrack = require('../models/Soundtrack');
const Yearbook = require('../models/Yearbook');
const VisionBoard = require('../models/VisionBoard');
const BucketList = require('../models/BucketList');
const Milestone = require('../models/Milestone');
const Timeline = require('../models/Timeline');
const VoiceNote = require('../models/VoiceNote');
const { AppError, asyncHandler } = require('../utils/errors');
const { canViewUserContent, signMediaFieldsDeep } = require('../utils/privacy');

const ITEM_MODEL_MAP = {
  journal: JournalEntry,
  memory: Memory,
  album: Album,
  memoryJar: MemoryJar,
  book: Book,
  media: MediaItem,
  littleThing: PersonalCollection,
  chapter: LifeChapter,
  soundtrack: Soundtrack,
  yearbook: Yearbook,
  visionBoard: VisionBoard,
  bucketList: BucketList,
  milestone: Milestone,
  timeline: Timeline,
  voiceNote: VoiceNote,
};

async function resolveAllowedUserIds(allowedUsernames = [], allowedUsers = []) {
  const ids = new Set((Array.isArray(allowedUsers) ? allowedUsers : []).map((id) => String(id)));
  const names = (Array.isArray(allowedUsernames)
    ? allowedUsernames
    : typeof allowedUsernames === 'string'
      ? allowedUsernames.split(',')
      : []
  )
    .map((u) => u.trim().toLowerCase().replace(/^@/, ''))
    .filter(Boolean);

  if (names.length > 0) {
    const found = await User.find({ username: { $in: names } }).select('_id').lean();
    found.forEach((u) => ids.add(String(u._id)));
  }
  return Array.from(ids);
}

exports.getPrivacyOverview = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);
  const [blocks, reports] = await Promise.all([
    Block.find({ blocker: req.user._id }).populate('blocked', 'name username avatarUrl').lean(),
    Report.find(req.user.role === 'admin' ? {} : { reporter: req.user._id })
      .select(req.user.role === 'admin' ? '-reporter' : 'targetType reason status createdAt resolutionNote')
      .sort({ createdAt: -1 })
      .limit(50)
      .lean(),
  ]);

  res.json({
    success: true,
    accountPrivacy: user.accountPrivacy || 'public',
    birthdayVisibility: user.birthdayVisibility || 'only_me',
    defaultVisibility: user.preferences?.defaultVisibility || 'private',
    hiddenProfileFields: user.hiddenProfileFields || {},
    blockedUsers: signMediaFieldsDeep(blocks, req.user._id),
    reports,
    isAdmin: user.role === 'admin',
  });
});

exports.updateAccountPrivacy = asyncHandler(async (req, res) => {
  const { accountPrivacy, birthdayVisibility, defaultVisibility } = req.body;
  const user = await User.findById(req.user._id).select('+password +journalLockPinHash');

  if (accountPrivacy && ['public', 'private'].includes(accountPrivacy)) {
    user.accountPrivacy = accountPrivacy;
  }
  if (birthdayVisibility && ['only_me', 'followers', 'public'].includes(birthdayVisibility)) {
    user.birthdayVisibility = birthdayVisibility;
  }
  if (defaultVisibility && ['private', 'public'].includes(defaultVisibility)) {
    user.preferences.defaultVisibility = defaultVisibility;
  }

  await user.save();
  res.json({
    success: true,
    message: 'Privacy settings updated ♡',
    user: user.toSafeJSON(),
  });
});

exports.updateItemPrivacy = asyncHandler(async (req, res) => {
  const { itemType, itemId, visibility, allowedUsernames, allowedUsers } = req.body;
  const Model = ITEM_MODEL_MAP[itemType];
  if (!Model) throw new AppError('Unsupported content type.', 400);

  const validVis = ['only_me', 'private', 'followers', 'public', 'selected_people', 'unlisted'];
  if (!validVis.includes(visibility)) {
    throw new AppError('Invalid visibility level.', 400);
  }

  const doc = await Model.findOne({ _id: itemId, owner: req.user._id });
  if (!doc || doc.deletedAt) {
    throw new AppError('Item not found.', 404);
  }

  doc.visibility = visibility;
  if (visibility === 'selected_people') {
    doc.allowedUsers = await resolveAllowedUserIds(allowedUsernames, allowedUsers);
  } else if (allowedUsers !== undefined || allowedUsernames !== undefined) {
    doc.allowedUsers = await resolveAllowedUserIds(allowedUsernames, allowedUsers);
  }

  await doc.save();
  res.json({
    success: true,
    message: 'Content visibility updated.',
    item: doc,
  });
});

exports.getAuthorizedItem = asyncHandler(async (req, res) => {
  res.setHeader('Cache-Control', 'private, no-store');
  const { itemType, itemId } = req.query;
  const Model = ITEM_MODEL_MAP[itemType];
  if (!Model) throw new AppError('Unsupported item type.', 400);

  const doc = await Model.findById(itemId).populate('owner', 'name username accountPrivacy accountStatus');
  if (!doc || doc.deletedAt) {
    throw new AppError('Content not found.', 404);
  }
  if (doc.isPinLocked && String(doc.owner._id) !== String(req.user?._id)) {
    throw new AppError('This entry is PIN-protected.', 403);
  }

  const allowed = await canViewUserContent(req.user, doc.owner, doc);
  if (!allowed) {
    throw new AppError('You do not have permission to view this private content.', 403);
  }

  res.json({
    success: true,
    item: signMediaFieldsDeep(doc, req.user?._id),
  });
});
