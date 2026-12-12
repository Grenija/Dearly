const User = require('../models/User');
const { DEFAULT_PROFILE_SECTIONS } = require('../models/User');
const Follow = require('../models/Follow');
const Memory = require('../models/Memory');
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
const JournalEntry = require('../models/JournalEntry');
const RecipientLetter = require('../models/RecipientLetter');
const VoiceNote = require('../models/VoiceNote');
const { AppError, asyncHandler } = require('../utils/errors');
const { uploadBuffer, deleteMedia } = require('../services/storageService');
const {
  isBlockedBetween,
  getFollowRelationship,
  evaluateContentVisibility,
  canViewProfileSection,
  signMediaFieldsDeep,
} = require('../utils/privacy');

const SECTION_MODEL_MAP = {
  gallery: { model: Memory, query: { deletedAt: null }, sort: { memoryDate: -1 } },
  favoritePhotos: { model: Memory, query: { deletedAt: null, isFavorite: true }, sort: { memoryDate: -1 } },
  memoryJar: { model: MemoryJar, query: { deletedAt: null }, sort: { memoryDate: -1 } },
  littleThings: { model: PersonalCollection, query: {}, sort: { createdAt: -1 } },
  reading: { model: Book, query: {}, sort: { updatedAt: -1 } },
  movies: { model: MediaItem, query: {}, sort: { updatedAt: -1 } },
  chapters: { model: LifeChapter, query: { deletedAt: null, isArchived: false }, sort: { orderIndex: 1, startDate: -1 } },
  soundtrack: { model: Soundtrack, query: {}, sort: { memoryDate: -1 } },
  timelines: { model: Timeline, query: {}, sort: { createdAt: -1 } },
  milestones: { model: Milestone, query: { deletedAt: null }, sort: { eventDate: 1 } },
  bucketList: { model: BucketList, query: { deletedAt: null }, sort: { createdAt: -1 } },
  visionBoard: { model: VisionBoard, query: { deletedAt: null }, sort: { year: -1 } },
  yearbooks: { model: Yearbook, query: {}, sort: { year: -1 } },
  favoriteJournal: { model: JournalEntry, query: { deletedAt: null, isDraft: false, isPinLocked: false, isFavorite: true }, sort: { entryDate: -1 } },
  letters: { model: RecipientLetter, query: { deletedAt: null, status: 'sent', recipientUser: null }, sort: { createdAt: -1 } },
  voiceNotes: { model: VoiceNote, query: { deletedAt: null, recipientUser: null }, sort: { recordedAt: -1 } },
};

async function fetchSectionItems({ section, ownerDoc, viewerId, isFollower, isBlocked }) {
  const spec = SECTION_MODEL_MAP[section.type];
  if (!spec) return [];

  const isOwner = viewerId && String(viewerId) === String(ownerDoc._id);
  const rawDocs = await spec.model
    .find({ owner: ownerDoc._id, ...spec.query })
    .sort(spec.sort)
    .limit(60)
    .lean();

  // Filter strictly by individual item privacy!
  let visible = rawDocs.filter((doc) => {
    if (isOwner) return true;
    // Voice notes & letters require explicit sharing visibility (never auto-public)
    return evaluateContentVisibility({
      viewerId,
      ownerDoc,
      item: doc,
      isFollower,
      isBlocked,
    });
  });

  // Prioritize user-selected featured items if configured
  if (Array.isArray(section.featuredIds) && section.featuredIds.length > 0) {
    const featuredSet = new Set(section.featuredIds.map((id) => String(id)));
    const featured = visible.filter((d) => featuredSet.has(String(d._id)));
    if (featured.length > 0) {
      const rest = visible.filter((d) => !featuredSet.has(String(d._id)));
      visible = [...featured, ...rest];
    }
  }

  return visible.slice(0, 12).map((item) => signMediaFieldsDeep(item, viewerId));
}

function canSeeBirthday({ viewerId, ownerDoc, isFollower }) {
  if (!ownerDoc.birthday) return false;
  if (viewerId && String(viewerId) === String(ownerDoc._id)) return true;
  if (ownerDoc.birthdayVisibility === 'only_me') return false;
  if (ownerDoc.birthdayVisibility === 'followers') return isFollower;
  if (ownerDoc.birthdayVisibility === 'public') {
    return ownerDoc.accountPrivacy === 'private' ? isFollower : true;
  }
  return false;
}

async function buildProfilePayload(ownerDoc, viewerId, overrideConfig = null) {
  const isOwner = viewerId && String(viewerId) === String(ownerDoc._id);
  const isBlocked = viewerId && !isOwner ? await isBlockedBetween(viewerId, ownerDoc._id) : false;
  if (isBlocked || (ownerDoc.accountStatus && ownerDoc.accountStatus !== 'active')) {
    throw new AppError('Profile not found.', 404);
  }

  const followRel = viewerId && !isOwner ? await getFollowRelationship(viewerId, ownerDoc._id) : null;
  const isFollower = followRel?.status === 'accepted';

  const [followersCount, followingCount] = await Promise.all([
    Follow.countDocuments({ following: ownerDoc._id, status: 'accepted' }),
    Follow.countDocuments({ follower: ownerDoc._id, status: 'accepted' }),
  ]);

  const effectivePrivacy = overrideConfig?.accountPrivacy || ownerDoc.accountPrivacy || 'public';
  const lockedPrivateAccount = effectivePrivacy === 'private' && !isOwner && !isFollower;

  if (lockedPrivateAccount) {
    return {
      isOwner: false,
      isPrivateLocked: true,
      followStatus: followRel?.status || 'none',
      followersCount,
      followingCount,
      profile: {
        _id: ownerDoc._id,
        name: ownerDoc.name,
        username: ownerDoc.username,
        avatarUrl: signMediaFieldsDeep(ownerDoc.avatarUrl, viewerId),
        coverUrl: signMediaFieldsDeep(ownerDoc.coverUrl, viewerId),
        accountPrivacy: 'private',
      },
      sections: [],
      featuredMemoryData: null,
    };
  }

  const hidden = overrideConfig?.hiddenProfileFields || ownerDoc.hiddenProfileFields || {};
  const birthdayVisible = canSeeBirthday({ viewerId, ownerDoc, isFollower });

  const safeProfile = {
    _id: ownerDoc._id,
    name: ownerDoc.name,
    username: ownerDoc.username,
    bio: ownerDoc.bio || '',
    avatarUrl: signMediaFieldsDeep(ownerDoc.avatarUrl, viewerId),
    coverUrl: signMediaFieldsDeep(ownerDoc.coverUrl, viewerId),
    location: isOwner || !hidden.location ? ownerDoc.location || '' : '',
    websiteUrl: isOwner || !hidden.website ? ownerDoc.websiteUrl || '' : '',
    socialLinks: isOwner || !hidden.socialLinks ? ownerDoc.socialLinks || {} : {},
    birthday: birthdayVisible ? ownerDoc.birthday : null,
    birthdayVisibility: isOwner ? ownerDoc.birthdayVisibility : undefined,
    createdAt: isOwner || !hidden.joinedAt ? ownerDoc.createdAt : null,
    accountPrivacy: effectivePrivacy,
    profileAccentColor: overrideConfig?.profileAccentColor || ownerDoc.profileAccentColor || '#C98FA5',
    profileTheme: overrideConfig?.profileTheme || ownerDoc.profileTheme || 'inherit',
    profileLayout: overrideConfig?.profileLayout || ownerDoc.profileLayout || 'scrapbook',
    hiddenProfileFields: isOwner ? hidden : undefined,
    featuredMemory: overrideConfig?.featuredMemory || ownerDoc.featuredMemory || null,
  };

  // Fetch featured memory if configured & authorized
  let featuredMemoryData = null;
  const feat = safeProfile.featuredMemory;
  if (feat?.itemId) {
    const fm = await Memory.findOne({ _id: feat.itemId, owner: ownerDoc._id, deletedAt: null }).lean();
    if (fm && (isOwner || evaluateContentVisibility({ viewerId, ownerDoc, item: fm, isFollower, isBlocked }))) {
      featuredMemoryData = {
        ...signMediaFieldsDeep(fm, viewerId),
        itemType: 'memory',
        customCaption: feat.caption || '',
      };
    }
  }

  const sourceSections =
    overrideConfig?.profileSections ||
    (ownerDoc.profileSections && ownerDoc.profileSections.length > 0 ? ownerDoc.profileSections : DEFAULT_PROFILE_SECTIONS);

  const sortedSections = [...sourceSections].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  const renderedSections = [];

  for (const sec of sortedSections) {
    const plainSec = typeof sec.toObject === 'function' ? sec.toObject() : { ...sec };
    const allowed = canViewProfileSection({
      viewerId,
      ownerDoc: { ...ownerDoc, accountPrivacy: effectivePrivacy },
      section: plainSec,
      isFollower,
      isBlocked,
    });
    if (!allowed) continue;
    const items = await fetchSectionItems({
      section: plainSec,
      ownerDoc,
      viewerId,
      isFollower,
      isBlocked,
    });
    renderedSections.push({
      ...plainSec,
      items,
    });
  }

  return {
    isOwner: Boolean(isOwner),
    isPrivateLocked: false,
    followStatus: followRel?.status || 'none',
    isFollower,
    followersCount,
    followingCount,
    profile: safeProfile,
    featuredMemoryData,
    sections: renderedSections,
  };
}

exports.getProfileByUsername = asyncHandler(async (req, res) => {
  res.setHeader('Cache-Control', 'private, no-store');
  const username = String(req.params.username || '').toLowerCase().trim();
  const ownerDoc = await User.findOne({ username }).lean();
  if (!ownerDoc) {
    throw new AppError('Dearly profile not found.', 404);
  }
  const viewerId = req.user?._id || null;
  const data = await buildProfilePayload(ownerDoc, viewerId);
  res.json({ success: true, ...data });
});

exports.previewMyProfile = asyncHandler(async (req, res) => {
  const ownerDoc = await User.findById(req.user._id).lean();
  if (!ownerDoc) throw new AppError('Account not found.', 404);
  const overrideConfig = req.body && Object.keys(req.body).length > 0 ? req.body : null;
  const data = await buildProfilePayload(ownerDoc, req.user._id, overrideConfig);
  res.json({ success: true, ...data });
});

exports.getSelectableFeatureItems = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const [memories, books, media, chapters, jar, collections, songs, timelines, journals] = await Promise.all([
    Memory.find({ owner: userId, deletedAt: null }).select('title mediaUrl mediaType visibility memoryDate').sort({ memoryDate: -1 }).limit(40).lean(),
    Book.find({ owner: userId }).select('title author coverUrl status visibility').sort({ updatedAt: -1 }).limit(30).lean(),
    MediaItem.find({ owner: userId }).select('title category posterUrl status visibility').sort({ updatedAt: -1 }).limit(30).lean(),
    LifeChapter.find({ owner: userId, deletedAt: null }).select('title coverUrl visibility').sort({ orderIndex: 1 }).limit(30).lean(),
    MemoryJar.find({ owner: userId, deletedAt: null }).select('note category visibility memoryDate').sort({ memoryDate: -1 }).limit(30).lean(),
    PersonalCollection.find({ owner: userId }).select('title category imageUrl visibility').sort({ createdAt: -1 }).limit(30).lean(),
    Soundtrack.find({ owner: userId }).select('title artist playlistName visibility').sort({ memoryDate: -1 }).limit(30).lean(),
    Timeline.find({ owner: userId }).select('title visibility shareSlug').sort({ createdAt: -1 }).limit(30).lean(),
    JournalEntry.find({ owner: userId, deletedAt: null, isDraft: false }).select('title entryDate mood visibility isFavorite').sort({ entryDate: -1 }).limit(30).lean(),
  ]);

  res.json({
    success: true,
    items: {
      gallery: signMediaFieldsDeep(memories, userId),
      favoritePhotos: signMediaFieldsDeep(memories.filter((m) => m.mediaType === 'photo'), userId),
      reading: signMediaFieldsDeep(books, userId),
      movies: signMediaFieldsDeep(media, userId),
      chapters: signMediaFieldsDeep(chapters, userId),
      memoryJar: jar,
      littleThings: signMediaFieldsDeep(collections, userId),
      soundtrack: songs,
      timelines,
      favoriteJournal: journals,
    },
  });
});

exports.updateCustomProfile = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).select('+password +journalLockPinHash');
  if (!user) throw new AppError('User not found.', 404);

  const {
    name,
    bio,
    location,
    websiteUrl,
    socialLinks,
    birthday,
    birthdayVisibility,
    accountPrivacy,
    hiddenProfileFields,
    profileAccentColor,
    profileTheme,
    profileLayout,
    featuredMemory,
    profileSections,
  } = req.body;

  if (name !== undefined) user.name = String(name).trim();
  if (bio !== undefined) user.bio = String(bio).trim().slice(0, 300);
  if (location !== undefined) user.location = String(location).trim().slice(0, 100);
  if (websiteUrl !== undefined) user.websiteUrl = String(websiteUrl).trim().slice(0, 200);
  if (socialLinks && typeof socialLinks === 'object') {
    user.socialLinks = {
      instagram: String(socialLinks.instagram || '').trim(),
      pinterest: String(socialLinks.pinterest || '').trim(),
      spotify: String(socialLinks.spotify || '').trim(),
      youtube: String(socialLinks.youtube || '').trim(),
    };
  }
  if (birthday !== undefined) user.birthday = birthday ? new Date(birthday) : null;
  if (birthdayVisibility && ['only_me', 'followers', 'public'].includes(birthdayVisibility)) {
    user.birthdayVisibility = birthdayVisibility;
  }
  if (accountPrivacy && ['public', 'private'].includes(accountPrivacy)) {
    user.accountPrivacy = accountPrivacy;
  }
  if (hiddenProfileFields && typeof hiddenProfileFields === 'object') {
    user.hiddenProfileFields = {
      location: Boolean(hiddenProfileFields.location),
      website: Boolean(hiddenProfileFields.website),
      socialLinks: Boolean(hiddenProfileFields.socialLinks),
      joinedAt: Boolean(hiddenProfileFields.joinedAt),
      stats: Boolean(hiddenProfileFields.stats),
    };
  }
  if (profileAccentColor !== undefined) user.profileAccentColor = String(profileAccentColor).trim();
  if (profileTheme !== undefined) user.profileTheme = String(profileTheme).trim();
  if (profileLayout && ['scrapbook', 'editorial', 'minimal', 'two-column'].includes(profileLayout)) {
    user.profileLayout = profileLayout;
  }
  if (featuredMemory !== undefined) {
    user.featuredMemory = featuredMemory
      ? {
          itemType: featuredMemory.itemType || 'memory',
          itemId: featuredMemory.itemId || null,
          caption: String(featuredMemory.caption || '').slice(0, 200),
        }
      : { itemType: '', itemId: null, caption: '' };
  }
  if (Array.isArray(profileSections)) {
    user.profileSections = profileSections.map((s, idx) => ({
      id: String(s.id || s.type),
      type: String(s.type || s.id),
      title: String(s.title || '').trim().slice(0, 80),
      description: String(s.description || '').trim().slice(0, 200),
      enabled: Boolean(s.enabled),
      visibility: ['only_me', 'followers', 'public'].includes(s.visibility) ? s.visibility : 'public',
      layout: ['grid', 'list', 'masonry', 'carousel'].includes(s.layout) ? s.layout : 'grid',
      size: ['full', 'half'].includes(s.size) ? s.size : 'full',
      order: Number.isFinite(Number(s.order)) ? Number(s.order) : idx,
      featuredIds: Array.isArray(s.featuredIds) ? s.featuredIds.filter(Boolean) : [],
    }));
  }

  await user.save();
  res.json({
    success: true,
    message: 'Profile showcase & layout saved ♡',
    user: user.toSafeJSON(),
  });
});

exports.uploadCoverPhoto = asyncHandler(async (req, res) => {
  if (!req.file) {
    throw new AppError('Please select a cover image to upload.', 400);
  }
  const user = await User.findById(req.user._id).select('+password +journalLockPinHash');
  if (user.coverPublicId) {
    await deleteMedia(user.coverPublicId).catch(() => null);
  }
  const uploaded = await uploadBuffer(req.file, 'dearly/covers');
  user.coverUrl = uploaded.url;
  user.coverPublicId = uploaded.publicId;
  await user.save();

  res.json({
    success: true,
    message: 'Cover photo updated ♡',
    coverUrl: uploaded.url,
    user: user.toSafeJSON(),
  });
});

exports.resetProfileLayout = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).select('+password +journalLockPinHash');
  user.profileSections = DEFAULT_PROFILE_SECTIONS;
  user.profileLayout = 'scrapbook';
  user.profileAccentColor = '#C98FA5';
  user.profileTheme = 'inherit';
  await user.save();

  res.json({
    success: true,
    message: 'Profile layout restored to default scrapbook order.',
    user: user.toSafeJSON(),
  });
});
