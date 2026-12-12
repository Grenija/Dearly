const User = require('../models/User');
const Follow = require('../models/Follow');
const Block = require('../models/Block');
const Report = require('../models/Report');
const Reaction = require('../models/Reaction');
const Comment = require('../models/Comment');
const Notification = require('../models/Notification');
const Memory = require('../models/Memory');
const JournalEntry = require('../models/JournalEntry');
const MemoryJar = require('../models/MemoryJar');
const LifeChapter = require('../models/LifeChapter');
const PersonalCollection = require('../models/PersonalCollection');
const Book = require('../models/Book');
const MediaItem = require('../models/MediaItem');
const Milestone = require('../models/Milestone');
const Timeline = require('../models/Timeline');
const { AppError, asyncHandler } = require('../utils/errors');
const {
  isBlockedBetween,
  getBlockedUserIds,
  isAcceptedFollower,
  canViewUserContent,
  signMediaFieldsDeep,
} = require('../utils/privacy');

const TARGET_MODEL_MAP = {
  memory: Memory,
  journal: JournalEntry,
  memoryJar: MemoryJar,
  chapter: LifeChapter,
  littleThing: PersonalCollection,
  book: Book,
  media: MediaItem,
  milestone: Milestone,
  timeline: Timeline,
};

async function createDedupedNotification({ owner, sender, type, title, message, link, dedupeKey, metadata = {} }) {
  if (!owner || (sender && String(owner) === String(sender))) return null;
  if (dedupeKey) {
    const recentExists = await Notification.exists({
      owner,
      dedupeKey,
      createdAt: { $gt: new Date(Date.now() - 24 * 60 * 60 * 1000) },
    });
    if (recentExists) return null;
  }
  return Notification.create({
    owner,
    sender,
    type,
    title,
    message,
    link,
    dedupeKey,
    metadata,
  });
}

async function resolveTargetAndCheckPermission(targetType, targetId, viewer) {
  if (targetType === 'profile') {
    const ownerDoc = await User.findById(targetId);
    if (!ownerDoc || (ownerDoc.accountStatus && ownerDoc.accountStatus !== 'active')) {
      throw new AppError('Profile not found.', 404);
    }
    const viewerId = viewer?._id ? String(viewer._id) : null;
    if (viewerId && (await isBlockedBetween(viewerId, ownerDoc._id))) {
      throw new AppError('You cannot interact with this profile.', 403);
    }
    const isOwner = viewerId && viewerId === String(ownerDoc._id);
    const isFollower = viewerId && !isOwner ? await isAcceptedFollower(viewerId, ownerDoc._id) : false;
    if (ownerDoc.accountPrivacy === 'private' && !isOwner && !isFollower) {
      throw new AppError('You do not have permission to interact with this private profile.', 403);
    }
    return { targetDoc: ownerDoc, ownerDoc };
  }

  const Model = TARGET_MODEL_MAP[targetType];
  if (!Model) {
    throw new AppError('Unsupported content type.', 400);
  }
  const targetDoc = await Model.findById(targetId).populate('owner');
  if (!targetDoc || targetDoc.deletedAt) {
    throw new AppError('Content not found.', 404);
  }
  const allowed = await canViewUserContent(viewer, targetDoc.owner, targetDoc);
  if (!allowed) {
    throw new AppError('You do not have permission to access or interact with this content.', 403);
  }
  return { targetDoc, ownerDoc: targetDoc.owner };
}

exports.discoverUsers = asyncHandler(async (req, res) => {
  res.setHeader('Cache-Control', 'private, no-store');
  const viewerId = req.user?._id || null;
  const q = String(req.query.q || '').trim();
  const blockedIds = viewerId ? await getBlockedUserIds(viewerId) : [];

  const filter = {
    accountStatus: 'active',
    isEmailVerified: true,
    _id: { $nin: [...(viewerId ? [viewerId] : []), ...blockedIds] },
  };

  if (q) {
    const safeRegex = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ username: safeRegex }, { name: safeRegex }];
  }

  // Strictly select ONLY public-safe discovery fields — NEVER email, phone, or private info!
  const users = await User.find(filter)
    .select('name username bio avatarUrl accountPrivacy createdAt')
    .sort({ createdAt: -1 })
    .limit(30)
    .lean();

  let followMap = new Map();
  let viewerFollowingSet = new Set();

  if (viewerId) {
    const myFollows = await Follow.find({ follower: viewerId }).lean();
    for (const f of myFollows) {
      followMap.set(String(f.following), f.status);
      if (f.status === 'accepted') viewerFollowingSet.add(String(f.following));
    }
  }

  const results = await Promise.all(
    users.map(async (u) => {
      let mutualCount = 0;
      if (viewerFollowingSet.size > 0) {
        mutualCount = await Follow.countDocuments({
          follower: { $in: Array.from(viewerFollowingSet) },
          following: u._id,
          status: 'accepted',
        });
      }
      return {
        _id: u._id,
        name: u.name,
        username: u.username,
        bio: u.bio || '',
        avatarUrl: signMediaFieldsDeep(u.avatarUrl, viewerId),
        accountPrivacy: u.accountPrivacy || 'public',
        createdAt: u.createdAt,
        followStatus: followMap.get(String(u._id)) || 'none',
        mutualCount,
      };
    })
  );

  res.json({
    success: true,
    users: results,
  });
});

exports.explorePublicMemories = asyncHandler(async (req, res) => {
  res.setHeader('Cache-Control', 'private, no-store');
  const viewerId = req.user?._id || null;
  const blockedIds = viewerId ? await getBlockedUserIds(viewerId) : [];

  const publicOwners = await User.find({
    accountPrivacy: 'public',
    accountStatus: 'active',
    isEmailVerified: true,
    _id: { $nin: blockedIds },
  })
    .select('_id name username avatarUrl')
    .lean();

  const ownerMap = new Map(publicOwners.map((o) => [String(o._id), o]));
  const ownerIds = publicOwners.map((o) => o._id);

  if (ownerIds.length === 0) {
    return res.json({ success: true, items: [] });
  }

  const [memories, journals, books, chapters] = await Promise.all([
    Memory.find({ owner: { $in: ownerIds }, visibility: 'public', deletedAt: null, isHiddenByModeration: { $ne: true } })
      .sort({ memoryDate: -1 })
      .limit(24)
      .lean(),
    JournalEntry.find({
      owner: { $in: ownerIds },
      visibility: 'public',
      deletedAt: null,
      isDraft: false,
      isPinLocked: false,
      isHiddenByModeration: { $ne: true },
    })
      .sort({ entryDate: -1 })
      .limit(18)
      .lean(),
    Book.find({ owner: { $in: ownerIds }, visibility: 'public', isHiddenByModeration: { $ne: true } })
      .sort({ updatedAt: -1 })
      .limit(12)
      .lean(),
    LifeChapter.find({
      owner: { $in: ownerIds },
      visibility: 'public',
      deletedAt: null,
      isArchived: false,
      isHiddenByModeration: { $ne: true },
    })
      .sort({ updatedAt: -1 })
      .limit(12)
      .lean(),
  ]);

  const items = [
    ...memories.map((m) => ({
      itemType: 'memory',
      _id: m._id,
      title: m.title,
      subtitle: m.description || m.location || '',
      mediaUrl: signMediaFieldsDeep(m.mediaUrl, viewerId),
      mediaType: m.mediaType,
      date: m.memoryDate || m.createdAt,
      owner: signMediaFieldsDeep(ownerMap.get(String(m.owner)), viewerId),
    })),
    ...journals.map((j) => ({
      itemType: 'journal',
      _id: j._id,
      title: j.title,
      subtitle: j.content ? j.content.replace(/<[^>]+>/g, '').slice(0, 140) : `${j.category || 'Journal'} · ${j.mood || 'Peaceful'}`,
      mediaUrl: signMediaFieldsDeep(j.photos?.[0]?.url || '', viewerId),
      mediaType: 'journal',
      date: j.entryDate || j.createdAt,
      owner: signMediaFieldsDeep(ownerMap.get(String(j.owner)), viewerId),
    })),
    ...books.map((b) => ({
      itemType: 'book',
      _id: b._id,
      title: b.title,
      subtitle: `${b.author} · ${b.status}`,
      mediaUrl: signMediaFieldsDeep(b.coverUrl, viewerId),
      mediaType: 'book',
      date: b.updatedAt,
      owner: signMediaFieldsDeep(ownerMap.get(String(b.owner)), viewerId),
    })),
    ...chapters.map((c) => ({
      itemType: 'chapter',
      _id: c._id,
      title: c.title,
      subtitle: c.description || '',
      mediaUrl: signMediaFieldsDeep(c.coverUrl, viewerId),
      mediaType: 'chapter',
      date: c.updatedAt,
      owner: signMediaFieldsDeep(ownerMap.get(String(c.owner)), viewerId),
    })),
  ].sort((a, b) => new Date(b.date) - new Date(a.date));

  res.json({ success: true, items });
});

exports.followUser = asyncHandler(async (req, res) => {
  const followerId = req.user._id;
  const targetId = req.params.userId;

  if (String(followerId) === String(targetId)) {
    throw new AppError('You cannot follow yourself.', 400);
  }
  if (await isBlockedBetween(followerId, targetId)) {
    throw new AppError('Cannot follow this user.', 403);
  }

  const targetUser = await User.findById(targetId);
  if (!targetUser || targetUser.accountStatus === 'suspended') {
    throw new AppError('User not found.', 404);
  }

  const existing = await Follow.findOne({ follower: followerId, following: targetId });
  if (existing && (existing.status === 'accepted' || existing.status === 'pending')) {
    return res.json({
      success: true,
      follow: existing,
      message: existing.status === 'accepted' ? 'Already following.' : 'Follow request already sent.',
    });
  }

  const nextStatus = targetUser.accountPrivacy === 'private' ? 'pending' : 'accepted';
  const follow = existing
    ? await Follow.findByIdAndUpdate(
        existing._id,
        { status: nextStatus, respondedAt: nextStatus === 'accepted' ? new Date() : null },
        { new: true }
      )
    : await Follow.create({
        follower: followerId,
        following: targetId,
        status: nextStatus,
        respondedAt: nextStatus === 'accepted' ? new Date() : null,
      });

  await createDedupedNotification({
    owner: targetId,
    sender: followerId,
    type: nextStatus === 'pending' ? 'follow_request' : 'follow',
    title: nextStatus === 'pending' ? 'New Follow Request ♡' : 'New Follower ♡',
    message:
      nextStatus === 'pending'
        ? `${req.user.name} (@${req.user.username}) requested to follow your private sanctuary.`
        : `${req.user.name} (@${req.user.username}) started following you.`,
    link: nextStatus === 'pending' ? '/app/followers' : `/profile/${req.user.username}`,
    dedupeKey: `${nextStatus === 'pending' ? 'freq' : 'fol'}:${followerId}:${targetId}`,
  });

  res.status(201).json({
    success: true,
    follow,
    message:
      nextStatus === 'pending'
        ? `Follow request sent to @${targetUser.username} ♡`
        : `You are now following @${targetUser.username} ♡`,
  });
});

exports.unfollowUser = asyncHandler(async (req, res) => {
  await Follow.deleteOne({ follower: req.user._id, following: req.params.userId });
  res.json({ success: true, message: 'Follow relationship removed.' });
});

exports.getFollowRequests = asyncHandler(async (req, res) => {
  const requests = await Follow.find({ following: req.user._id, status: 'pending' })
    .populate('follower', 'name username avatarUrl bio')
    .sort({ createdAt: -1 })
    .lean();

  res.json({
    success: true,
    requests: signMediaFieldsDeep(requests, req.user._id),
  });
});

exports.respondToFollowRequest = asyncHandler(async (req, res) => {
  const { action } = req.body;
  if (!['accept', 'reject'].includes(action)) {
    throw new AppError('Action must be accept or reject.', 400);
  }

  const follow = await Follow.findOne({ _id: req.params.followId, following: req.user._id, status: 'pending' });
  if (!follow) {
    throw new AppError('Follow request not found.', 404);
  }

  follow.status = action === 'accept' ? 'accepted' : 'rejected';
  follow.respondedAt = new Date();
  await follow.save();

  if (action === 'accept') {
    await createDedupedNotification({
      owner: follow.follower,
      sender: req.user._id,
      type: 'follow_accepted',
      title: 'Follow Request Accepted ♡',
      message: `${req.user.name} (@${req.user.username}) accepted your follow request.`,
      link: `/profile/${req.user.username}`,
      dedupeKey: `facc:${req.user._id}:${follow.follower}`,
    });
  }

  res.json({
    success: true,
    follow,
    message: action === 'accept' ? 'Follow request accepted ♡' : 'Follow request declined.',
  });
});

exports.removeFollower = asyncHandler(async (req, res) => {
  await Follow.deleteOne({ follower: req.params.followerId, following: req.user._id });
  res.json({ success: true, message: 'Follower removed.' });
});

exports.listFollowers = asyncHandler(async (req, res) => {
  const targetUserId = req.params.userId === 'me' ? req.user?._id : req.params.userId;
  if (!targetUserId) throw new AppError('User required.', 400);

  const targetUser = await User.findById(targetUserId).lean();
  if (!targetUser) throw new AppError('User not found.', 404);

  const viewerId = req.user?._id ? String(req.user._id) : null;
  const isOwner = viewerId === String(targetUser._id);
  const isFollower = viewerId && !isOwner ? await isAcceptedFollower(viewerId, targetUser._id) : false;

  if (viewerId && (await isBlockedBetween(viewerId, targetUser._id))) {
    throw new AppError('Unavailable.', 403);
  }
  if (targetUser.accountPrivacy === 'private' && !isOwner && !isFollower) {
    throw new AppError('Followers list is private.', 403);
  }

  const blockedIds = viewerId ? await getBlockedUserIds(viewerId) : [];
  const rows = await Follow.find({
    following: targetUser._id,
    status: 'accepted',
    follower: { $nin: blockedIds },
  })
    .populate('follower', 'name username avatarUrl bio accountPrivacy')
    .sort({ createdAt: -1 })
    .lean();

  res.json({
    success: true,
    followers: signMediaFieldsDeep(rows.map((r) => r.follower).filter(Boolean), viewerId),
  });
});

exports.listFollowing = asyncHandler(async (req, res) => {
  const targetUserId = req.params.userId === 'me' ? req.user?._id : req.params.userId;
  if (!targetUserId) throw new AppError('User required.', 400);

  const targetUser = await User.findById(targetUserId).lean();
  if (!targetUser) throw new AppError('User not found.', 404);

  const viewerId = req.user?._id ? String(req.user._id) : null;
  const isOwner = viewerId === String(targetUser._id);
  const isFollower = viewerId && !isOwner ? await isAcceptedFollower(viewerId, targetUser._id) : false;

  if (viewerId && (await isBlockedBetween(viewerId, targetUser._id))) {
    throw new AppError('Unavailable.', 403);
  }
  if (targetUser.accountPrivacy === 'private' && !isOwner && !isFollower) {
    throw new AppError('Following list is private.', 403);
  }

  const blockedIds = viewerId ? await getBlockedUserIds(viewerId) : [];
  const rows = await Follow.find({
    follower: targetUser._id,
    status: 'accepted',
    following: { $nin: blockedIds },
  })
    .populate('following', 'name username avatarUrl bio accountPrivacy')
    .sort({ createdAt: -1 })
    .lean();

  res.json({
    success: true,
    following: signMediaFieldsDeep(rows.map((r) => r.following).filter(Boolean), viewerId),
  });
});

exports.getReactions = asyncHandler(async (req, res) => {
  const { targetType, targetId } = req.query;
  if (!targetType || !targetId) {
    throw new AppError('targetType and targetId are required.', 400);
  }
  await resolveTargetAndCheckPermission(targetType, targetId, req.user);

  const viewerId = req.user?._id || null;
  const blockedIds = viewerId ? await getBlockedUserIds(viewerId) : [];
  const list = await Reaction.find({
    targetType,
    targetId,
    user: { $nin: blockedIds },
  })
    .populate('user', 'name username avatarUrl')
    .lean();

  const counts = { heart: 0, sparkle: 0, hug: 0, star: 0 };
  let myReaction = null;
  for (const r of list) {
    if (counts[r.reactionType] !== undefined) counts[r.reactionType] += 1;
    if (viewerId && String(r.user?._id) === String(viewerId)) {
      myReaction = r.reactionType;
    }
  }

  res.json({
    success: true,
    total: list.length,
    counts,
    myReaction,
    users: signMediaFieldsDeep(list.map((r) => ({ ...r.user, reactionType: r.reactionType })), viewerId),
  });
});

exports.toggleReaction = asyncHandler(async (req, res) => {
  const { targetType, targetId, reactionType = 'heart' } = req.body;
  if (!targetType || !targetId) {
    throw new AppError('targetType and targetId are required.', 400);
  }
  if (!['heart', 'sparkle', 'hug', 'star'].includes(reactionType)) {
    throw new AppError('Invalid reaction type.', 400);
  }

  const { ownerDoc } = await resolveTargetAndCheckPermission(targetType, targetId, req.user);
  const existing = await Reaction.findOne({ user: req.user._id, targetType, targetId });

  let active = true;
  if (existing && existing.reactionType === reactionType) {
    await Reaction.deleteOne({ _id: existing._id });
    active = false;
  } else if (existing) {
    existing.reactionType = reactionType;
    await existing.save();
  } else {
    await Reaction.create({
      user: req.user._id,
      targetType,
      targetId,
      targetOwner: ownerDoc._id,
      reactionType,
    });
  }

  if (active) {
    await createDedupedNotification({
      owner: ownerDoc._id,
      sender: req.user._id,
      type: 'like',
      title: 'Someone Appreciated Your Memory ♡',
      message: `${req.user.name} (@${req.user.username}) reacted (${reactionType}) to your shared ${targetType}.`,
      link: `/profile/${ownerDoc.username}`,
      dedupeKey: `react:${req.user._id}:${targetType}:${targetId}`,
    });
  }

  res.json({
    success: true,
    active,
    reactionType: active ? reactionType : null,
  });
});

exports.listComments = asyncHandler(async (req, res) => {
  const { targetType, targetId } = req.query;
  if (!targetType || !targetId) {
    throw new AppError('targetType and targetId are required.', 400);
  }
  await resolveTargetAndCheckPermission(targetType, targetId, req.user);

  const viewerId = req.user?._id || null;
  const blockedIds = viewerId ? await getBlockedUserIds(viewerId) : [];

  const comments = await Comment.find({
    targetType,
    targetId,
    deletedAt: null,
    author: { $nin: blockedIds },
  })
    .populate('author', 'name username avatarUrl')
    .sort({ createdAt: 1 })
    .lean();

  res.json({
    success: true,
    comments: signMediaFieldsDeep(comments, viewerId),
  });
});

exports.createComment = asyncHandler(async (req, res) => {
  const { targetType, targetId, text, parentComment = null } = req.body;
  if (!targetType || !targetId || !text || !text.trim()) {
    throw new AppError('Comment text and target are required.', 400);
  }

  const { ownerDoc } = await resolveTargetAndCheckPermission(targetType, targetId, req.user);

  let parentDoc = null;
  if (parentComment) {
    parentDoc = await Comment.findOne({ _id: parentComment, targetType, targetId, deletedAt: null });
    if (!parentDoc) {
      throw new AppError('Parent comment not found.', 404);
    }
  }

  const comment = await Comment.create({
    author: req.user._id,
    targetType,
    targetId,
    targetOwner: ownerDoc._id,
    parentComment: parentDoc ? parentDoc._id : null,
    text: text.trim(),
  });
  await comment.populate('author', 'name username avatarUrl');

  await createDedupedNotification({
    owner: ownerDoc._id,
    sender: req.user._id,
    type: 'comment',
    title: 'New Comment on Your Memory ♡',
    message: `${req.user.name} commented: "${text.trim().slice(0, 60)}"`,
    link: `/profile/${ownerDoc.username}`,
    dedupeKey: `cmt:${comment._id}`,
  });

  if (parentDoc && String(parentDoc.author) !== String(ownerDoc._id)) {
    await createDedupedNotification({
      owner: parentDoc.author,
      sender: req.user._id,
      type: 'reply',
      title: 'New Reply to Your Comment ♡',
      message: `${req.user.name} replied: "${text.trim().slice(0, 60)}"`,
      link: `/profile/${ownerDoc.username}`,
      dedupeKey: `rpl:${comment._id}`,
    });
  }

  res.status(201).json({
    success: true,
    comment: signMediaFieldsDeep(comment, req.user._id),
  });
});

exports.updateComment = asyncHandler(async (req, res) => {
  const comment = await Comment.findOne({ _id: req.params.id, deletedAt: null });
  if (!comment) throw new AppError('Comment not found.', 404);
  if (String(comment.author) !== String(req.user._id)) {
    throw new AppError('Only the author can edit this comment.', 403);
  }
  comment.text = String(req.body.text || '').trim();
  if (!comment.text) throw new AppError('Comment cannot be empty.', 400);
  comment.isEdited = true;
  comment.editedAt = new Date();
  await comment.save();
  await comment.populate('author', 'name username avatarUrl');
  res.json({ success: true, comment: signMediaFieldsDeep(comment, req.user._id) });
});

exports.deleteComment = asyncHandler(async (req, res) => {
  const comment = await Comment.findOne({ _id: req.params.id, deletedAt: null });
  if (!comment) throw new AppError('Comment not found.', 404);
  const isAuthor = String(comment.author) === String(req.user._id);
  const isOwner = String(comment.targetOwner) === String(req.user._id);
  if (!isAuthor && !isOwner) {
    throw new AppError('You do not have permission to delete this comment.', 403);
  }
  comment.deletedAt = new Date();
  await comment.save();
  res.json({ success: true, message: 'Comment removed.' });
});

exports.blockUser = asyncHandler(async (req, res) => {
  const targetId = req.params.userId;
  if (String(targetId) === String(req.user._id)) {
    throw new AppError('You cannot block yourself.', 400);
  }
  const target = await User.findById(targetId);
  if (!target) throw new AppError('User not found.', 404);

  await Block.findOneAndUpdate(
    { blocker: req.user._id, blocked: targetId },
    { blocker: req.user._id, blocked: targetId, reason: req.body.reason || '' },
    { upsert: true, new: true }
  );

  // Clean up any follow relationships in both directions
  await Follow.deleteMany({
    $or: [
      { follower: req.user._id, following: targetId },
      { follower: targetId, following: req.user._id },
    ],
  });

  res.json({ success: true, message: `Blocked @${target.username}.` });
});

exports.unblockUser = asyncHandler(async (req, res) => {
  await Block.deleteOne({ blocker: req.user._id, blocked: req.params.userId });
  res.json({ success: true, message: 'User unblocked.' });
});

exports.getBlockedUsers = asyncHandler(async (req, res) => {
  const blocks = await Block.find({ blocker: req.user._id })
    .populate('blocked', 'name username avatarUrl')
    .sort({ createdAt: -1 })
    .lean();
  res.json({
    success: true,
    blocked: signMediaFieldsDeep(blocks, req.user._id),
  });
});

exports.submitReport = asyncHandler(async (req, res) => {
  const { targetType, targetId, targetUser, reason, details } = req.body;
  if (!targetType || !targetId || !reason) {
    throw new AppError('Report target and reason are required.', 400);
  }
  const report = await Report.create({
    reporter: req.user._id,
    targetType,
    targetId,
    targetUser: targetUser || null,
    reason,
    details: details || '',
  });
  res.status(201).json({
    success: true,
    message: 'Report submitted confidentially. Our moderation team will review it.',
    reportId: report._id,
  });
});

exports.listModerationReports = asyncHandler(async (req, res) => {
  if (req.user.role === 'admin') {
    const reports = await Report.find()
      .populate('targetUser', 'name username accountStatus')
      .select('-reporter')
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
    return res.json({ success: true, isAdmin: true, reports });
  }
  // Regular users see only their own submitted reports
  const reports = await Report.find({ reporter: req.user._id })
    .select('targetType reason status createdAt resolutionNote')
    .sort({ createdAt: -1 })
    .lean();
  res.json({ success: true, isAdmin: false, reports });
});

exports.resolveModerationReport = asyncHandler(async (req, res) => {
  if (req.user.role !== 'admin') {
    throw new AppError('Moderator permissions required.', 403);
  }
  const { status, resolutionNote, suspendTargetUser } = req.body;
  const report = await Report.findById(req.params.id);
  if (!report) throw new AppError('Report not found.', 404);

  if (status && ['pending', 'reviewed', 'resolved', 'dismissed'].includes(status)) {
    report.status = status;
  }
  if (resolutionNote !== undefined) report.resolutionNote = resolutionNote;
  report.reviewedBy = req.user._id;
  await report.save();

  if (suspendTargetUser && report.targetUser) {
    await User.findByIdAndUpdate(report.targetUser, { accountStatus: 'suspended' });
  }

  res.json({ success: true, message: 'Moderation report updated.', report });
});
