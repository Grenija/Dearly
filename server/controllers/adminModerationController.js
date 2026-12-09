const User = require('../models/User');
const Report = require('../models/Report');
const Memory = require('../models/Memory');
const JournalEntry = require('../models/JournalEntry');
const Comment = require('../models/Comment');
const Reaction = require('../models/Reaction');
const Follow = require('../models/Follow');
const Block = require('../models/Block');
const Notification = require('../models/Notification');
const RefreshToken = require('../models/RefreshToken');
const { AppError, asyncHandler } = require('../utils/errors');
const { logAdminAudit } = require('../middleware/adminAuth');

async function getScopedReportedContent(report, req) {
  if (!report || !report.targetId) return null;

  if (report.targetType === 'memory') {
    const doc = await Memory.findById(report.targetId)
      .populate('owner', 'username name')
      .select('title description mediaType visibility isHiddenByModeration moderationNote deletedAt owner createdAt')
      .lean();
    if (!doc) return { missing: true };
    if (doc.visibility !== 'public') {
      await logAdminAudit({
        req,
        adminUser: req.user,
        action: 'REPORTED_PRIVATE_ITEM_SCOPED_REVIEW',
        resourceType: 'memory',
        resourceId: String(doc._id),
        reason: `Scoped review for Report ${report._id}`,
        outcome: 'success',
      });
    }
    return {
      targetType: 'memory',
      title: doc.title,
      snippet: String(doc.description || '').slice(0, 220),
      visibility: doc.visibility,
      isHiddenByModeration: Boolean(doc.isHiddenByModeration),
      deletedAt: doc.deletedAt,
      ownerUsername: doc.owner?.username || '',
    };
  }

  if (report.targetType === 'journal') {
    const doc = await JournalEntry.findById(report.targetId)
      .populate('owner', 'username name')
      .select('title plainText visibility isPinLocked isHiddenByModeration moderationNote deletedAt owner createdAt')
      .lean();
    if (!doc) return { missing: true };
    if (doc.visibility !== 'public') {
      await logAdminAudit({
        req,
        adminUser: req.user,
        action: 'REPORTED_PRIVATE_ITEM_SCOPED_REVIEW',
        resourceType: 'journal',
        resourceId: String(doc._id),
        reason: `Scoped review for Report ${report._id}`,
        outcome: 'success',
      });
    }
    return {
      targetType: 'journal',
      title: doc.isPinLocked ? '[PIN-Protected Entry]' : doc.title,
      snippet: doc.isPinLocked ? '[Locked content redacted]' : String(doc.plainText || '').slice(0, 220),
      visibility: doc.visibility,
      isHiddenByModeration: Boolean(doc.isHiddenByModeration),
      deletedAt: doc.deletedAt,
      ownerUsername: doc.owner?.username || '',
    };
  }

  if (report.targetType === 'comment') {
    const doc = await Comment.findById(report.targetId)
      .populate('author', 'username name')
      .select('text targetType isHiddenByModeration moderationNote deletedAt author createdAt')
      .lean();
    if (!doc) return { missing: true };
    return {
      targetType: 'comment',
      title: `Comment on ${doc.targetType}`,
      snippet: String(doc.text || '').slice(0, 300),
      isHiddenByModeration: Boolean(doc.isHiddenByModeration),
      deletedAt: doc.deletedAt,
      ownerUsername: doc.author?.username || '',
    };
  }

  if (report.targetType === 'user' || report.targetType === 'profile') {
    const u = await User.findById(report.targetUser || report.targetId)
      .select('username name bio accountPrivacy accountStatus warningCount')
      .lean();
    if (!u) return { missing: true };
    return {
      targetType: 'user',
      title: `@${u.username} (${u.name})`,
      snippet: String(u.bio || '').slice(0, 220),
      accountStatus: u.accountStatus,
      accountPrivacy: u.accountPrivacy,
      warningCount: u.warningCount || 0,
    };
  }

  return { targetType: report.targetType, note: 'Scoped metadata only.' };
}

// ======================== REPORTS ========================

exports.listReports = asyncHandler(async (req, res) => {
  const { status = 'all', targetType = 'all', page = 1, limit = 20 } = req.query;
  const pageNum = Math.max(1, Number(page) || 1);
  const pageSize = Math.min(50, Math.max(1, Number(limit) || 20));
  const query = {};

  if (status && status !== 'all') {
    if (status === 'open') {
      query.status = { $in: ['pending', 'under_review', 'escalated'] };
    } else {
      query.status = status;
    }
  }
  if (targetType && targetType !== 'all') {
    query.targetType = targetType;
  }

  const [reports, total] = await Promise.all([
    Report.find(query)
      .populate('reporter', 'username name')
      .populate('targetUser', 'username name accountStatus warningCount')
      .populate('assignedModerator', 'username name role')
      .populate('reviewedBy', 'username name role')
      .sort({ createdAt: -1 })
      .skip((pageNum - 1) * pageSize)
      .limit(pageSize)
      .lean(),
    Report.countDocuments(query),
  ]);

  res.json({
    success: true,
    reports,
    pagination: {
      page: pageNum,
      limit: pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    },
  });
});

exports.getReportById = asyncHandler(async (req, res) => {
  const report = await Report.findById(req.params.id)
    .populate('reporter', 'username name')
    .populate('targetUser', 'username name accountStatus warningCount')
    .populate('assignedModerator', 'username name role')
    .populate('reviewedBy', 'username name role')
    .lean();

  if (!report) throw new AppError('Report not found.', 404);

  const scopedContent = await getScopedReportedContent(report, req);

  res.json({
    success: true,
    report,
    scopedContent,
  });
});

exports.updateReport = asyncHandler(async (req, res) => {
  const { status, assignedModerator, resolutionNote = '', action = '' } = req.body || {};
  const validStatuses = ['pending', 'under_review', 'reviewed', 'resolved', 'rejected', 'dismissed', 'escalated'];
  if (status && !validStatuses.includes(status)) {
    throw new AppError('Invalid report status.', 400);
  }

  const report = await Report.findById(req.params.id);
  if (!report) throw new AppError('Report not found.', 404);

  const perms = req.adminPermissions || [];
  const hasPerm = (p) => perms.includes('*') || perms.includes(p);

  if (status === 'escalated' && !hasPerm('reports:escalate')) {
    throw new AppError('Permission denied to escalate reports.', 403);
  }

  if (action === 'suspend_user') {
    if (!hasPerm('users:suspend')) {
      throw new AppError('Your role does not permit suspending users directly.', 403);
    }
    if (!report.targetUser) {
      throw new AppError('No target user is linked to this report.', 400);
    }
    const targetUser = await User.findById(report.targetUser);
    if (!targetUser) throw new AppError('Target user not found.', 404);
    if (['super_admin', 'admin', 'moderator', 'support_admin'].includes(targetUser.role) && req.user.role !== 'super_admin') {
      throw new AppError('Only Super Admin can suspend administrator accounts.', 403);
    }
    targetUser.accountStatus = 'suspended';
    targetUser.statusReason = String(resolutionNote || report.reason || 'Policy violation').slice(0, 300);
    targetUser.statusUpdatedAt = new Date();
    targetUser.statusUpdatedBy = req.user._id;
    targetUser.sessionVersion = (targetUser.sessionVersion || 0) + 1;
    await targetUser.save();
    await RefreshToken.updateMany({ user: targetUser._id, revokedAt: null }, { $set: { revokedAt: new Date() } });
  }

  if (action === 'warn_user' && report.targetUser) {
    if (!hasPerm('users:warn') && !hasPerm('reports:resolve')) {
      throw new AppError('Permission denied to issue warnings.', 403);
    }
    const targetUser = await User.findById(report.targetUser);
    if (targetUser) {
      const msg = String(resolutionNote || `Community guideline notice regarding: ${report.reason}`).slice(0, 400);
      targetUser.warningCount = (targetUser.warningCount || 0) + 1;
      targetUser.warnings.push({ message: msg, issuedBy: req.user._id, createdAt: new Date() });
      await targetUser.save();
      await Notification.create({
        owner: targetUser._id,
        sender: req.user._id,
        type: 'moderation_warning',
        title: 'Community Guidelines Warning',
        message: msg,
        link: '/app/notifications',
      });
    }
  }

  if ((action === 'hide_content' || action === 'remove_content') && report.targetId) {
    if (!hasPerm('content:moderate') && !hasPerm('reports:resolve')) {
      throw new AppError('Permission denied to moderate content.', 403);
    }
    const updateFields =
      action === 'remove_content'
        ? { deletedAt: new Date(), isHiddenByModeration: true, moderationNote: resolutionNote, moderatedAt: new Date(), moderatedBy: req.user._id }
        : { isHiddenByModeration: true, moderationNote: resolutionNote, moderatedAt: new Date(), moderatedBy: req.user._id };

    if (report.targetType === 'memory') await Memory.updateOne({ _id: report.targetId }, { $set: updateFields });
    if (report.targetType === 'journal') await JournalEntry.updateOne({ _id: report.targetId }, { $set: updateFields });
    if (report.targetType === 'comment') await Comment.updateOne({ _id: report.targetId }, { $set: updateFields });
  }

  if (status) {
    report.status = status;
    if (['resolved', 'dismissed', 'rejected'].includes(status)) {
      report.resolvedAt = new Date();
    }
  }
  if (assignedModerator !== undefined) {
    report.assignedModerator = assignedModerator || null;
  }
  if (resolutionNote !== undefined) {
    report.resolutionNote = String(resolutionNote).slice(0, 600);
  }
  if (action) {
    report.moderationAction = action;
  }
  report.reviewedBy = req.user._id;
  await report.save();

  await logAdminAudit({
    req,
    adminUser: req.user,
    action: 'REPORT_MODERATED',
    resourceType: 'report',
    resourceId: String(report._id),
    reason: `status=${report.status}${action ? `, action=${action}` : ''}${resolutionNote ? ` — ${resolutionNote}` : ''}`,
    outcome: 'success',
  });

  const populated = await Report.findById(report._id)
    .populate('reporter', 'username name')
    .populate('targetUser', 'username name accountStatus warningCount')
    .populate('assignedModerator', 'username name role')
    .populate('reviewedBy', 'username name role');

  res.json({
    success: true,
    report: populated,
    message: 'Report decision recorded.',
  });
});

// ======================== PUBLIC CONTENT MODERATION ========================

exports.listPublicContent = asyncHandler(async (req, res) => {
  const { type = 'all', q = '', page = 1, limit = 20 } = req.query;
  const pageNum = Math.max(1, Number(page) || 1);
  const pageSize = Math.min(40, Math.max(1, Number(limit) || 20));
  const safeRegex = q && String(q).trim()
    ? new RegExp(String(q).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')
    : null;

  const results = [];

  if (type === 'all' || type === 'memory') {
    const memQuery = { visibility: 'public' };
    if (safeRegex) memQuery.$or = [{ title: safeRegex }, { description: safeRegex }];
    const memories = await Memory.find(memQuery)
      .populate('owner', 'username name')
      .sort({ createdAt: -1 })
      .limit(pageSize)
      .select('title description mediaType mediaUrl visibility isHiddenByModeration moderationNote deletedAt owner createdAt')
      .lean();
    memories.forEach((m) =>
      results.push({
        _id: m._id,
        contentType: 'memory',
        title: m.title,
        preview: String(m.description || '').slice(0, 180),
        mediaType: m.mediaType,
        owner: m.owner,
        isHiddenByModeration: Boolean(m.isHiddenByModeration),
        moderationNote: m.moderationNote || '',
        deletedAt: m.deletedAt,
        createdAt: m.createdAt,
      })
    );
  }

  if (type === 'all' || type === 'journal') {
    // Strictly ONLY public non-draft journals — never private diaries!
    const jQuery = { visibility: 'public', isDraft: false };
    if (safeRegex) jQuery.$or = [{ title: safeRegex }, { plainText: safeRegex }];
    const journals = await JournalEntry.find(jQuery)
      .populate('owner', 'username name')
      .sort({ createdAt: -1 })
      .limit(pageSize)
      .select('title plainText mood category visibility isPinLocked isHiddenByModeration moderationNote deletedAt owner createdAt')
      .lean();
    journals.forEach((j) =>
      results.push({
        _id: j._id,
        contentType: 'journal',
        title: j.title,
        preview: j.isPinLocked ? '[PIN Locked]' : String(j.plainText || '').slice(0, 200),
        owner: j.owner,
        isHiddenByModeration: Boolean(j.isHiddenByModeration),
        moderationNote: j.moderationNote || '',
        deletedAt: j.deletedAt,
        createdAt: j.createdAt,
      })
    );
  }

  if (type === 'all' || type === 'comment') {
    const cQuery = {};
    if (safeRegex) cQuery.text = safeRegex;
    const comments = await Comment.find(cQuery)
      .populate('author', 'username name')
      .sort({ createdAt: -1 })
      .limit(pageSize)
      .select('text targetType isHiddenByModeration moderationNote deletedAt author createdAt')
      .lean();
    comments.forEach((c) =>
      results.push({
        _id: c._id,
        contentType: 'comment',
        title: `Comment on ${c.targetType}`,
        preview: String(c.text || '').slice(0, 220),
        owner: c.author,
        isHiddenByModeration: Boolean(c.isHiddenByModeration),
        moderationNote: c.moderationNote || '',
        deletedAt: c.deletedAt,
        createdAt: c.createdAt,
      })
    );
  }

  results.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  res.json({
    success: true,
    items: results.slice((pageNum - 1) * pageSize, pageNum * pageSize),
    total: results.length,
  });
});

exports.moderateContent = asyncHandler(async (req, res) => {
  const { contentType, action, note = '' } = req.body || {};
  if (!['memory', 'journal', 'comment'].includes(contentType)) {
    throw new AppError('Content type must be memory, journal, or comment.', 400);
  }
  if (!['hide', 'remove', 'restore', 'note'].includes(action)) {
    throw new AppError('Action must be hide, remove, restore, or note.', 400);
  }

  const Model = contentType === 'memory' ? Memory : contentType === 'journal' ? JournalEntry : Comment;
  const doc = await Model.findById(req.params.id);
  if (!doc) throw new AppError('Content item not found.', 404);

  // Only allow browsing/moderating public memories & public journals unless explicitly reported
  if ((contentType === 'memory' || contentType === 'journal') && doc.visibility !== 'public') {
    const hasReport = await Report.exists({ targetType: contentType, targetId: doc._id });
    if (!hasReport) {
      throw new AppError('Private user content cannot be browsed or moderated unless explicitly reported.', 403);
    }
  }

  if (action === 'hide') {
    doc.isHiddenByModeration = true;
  } else if (action === 'remove') {
    doc.isHiddenByModeration = true;
    doc.deletedAt = new Date();
  } else if (action === 'restore') {
    doc.isHiddenByModeration = false;
    doc.deletedAt = null;
  }

  if (note !== undefined && String(note).trim()) {
    doc.moderationNote = String(note).trim().slice(0, 400);
  }
  doc.moderatedAt = new Date();
  doc.moderatedBy = req.user._id;
  await doc.save();

  await logAdminAudit({
    req,
    adminUser: req.user,
    action: `CONTENT_${action.toUpperCase()}`,
    resourceType: contentType,
    resourceId: String(doc._id),
    reason: doc.moderationNote || `Moderation action: ${action}`,
    outcome: 'success',
  });

  res.json({
    success: true,
    message: `Content moderation (${action}) applied.`,
    item: {
      _id: doc._id,
      contentType,
      isHiddenByModeration: doc.isHiddenByModeration,
      moderationNote: doc.moderationNote,
      deletedAt: doc.deletedAt,
    },
  });
});

// ======================== COMMUNITY & ABUSE MONITORING ========================

exports.getCommunityOverview = asyncHandler(async (req, res) => {
  const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);

  const [
    totalFollows,
    pendingFollowRequests,
    totalBlocks,
    totalReactions,
    totalComments,
    repeatedReportUsers,
    highCommentUsers,
    highFollowUsers,
    recentBlocks,
    recentFollowReports,
  ] = await Promise.all([
    Follow.countDocuments({ status: 'accepted' }),
    Follow.countDocuments({ status: 'pending' }),
    Block.countDocuments({}),
    Reaction.countDocuments({}),
    Comment.countDocuments({ deletedAt: null }),
    Report.aggregate([
      { $match: { targetUser: { $ne: null } } },
      { $group: { _id: '$targetUser', count: { $sum: 1 } } },
      { $match: { count: { $gte: 2 } } },
      { $sort: { count: -1 } },
      { $limit: 10 },
      { $lookup: { from: 'users', localField: '_id', foreignField: '_id', as: 'user' } },
      { $unwind: '$user' },
      { $project: { _id: 1, count: 1, 'user.username': 1, 'user.name': 1, 'user.accountStatus': 1, 'user.warningCount': 1 } },
    ]),
    Comment.aggregate([
      { $match: { deletedAt: null, createdAt: { $gte: oneHourAgo } } },
      { $group: { _id: '$author', count: { $sum: 1 } } },
      { $match: { count: { $gte: 15 } } },
      { $lookup: { from: 'users', localField: '_id', foreignField: '_id', as: 'user' } },
      { $unwind: '$user' },
      { $project: { _id: 1, count: 1, 'user.username': 1, 'user.accountStatus': 1 } },
    ]),
    Follow.aggregate([
      { $match: { createdAt: { $gte: oneDayAgo } } },
      { $group: { _id: '$follower', count: { $sum: 1 } } },
      { $match: { count: { $gte: 25 } } },
      { $lookup: { from: 'users', localField: '_id', foreignField: '_id', as: 'user' } },
      { $unwind: '$user' },
      { $project: { _id: 1, count: 1, 'user.username': 1, 'user.accountStatus': 1 } },
    ]),
    Block.find({})
      .sort({ createdAt: -1 })
      .limit(20)
      .populate('blocker', 'username name')
      .populate('blocked', 'username name accountStatus')
      .lean(),
    Report.find({ targetType: 'user' })
      .sort({ createdAt: -1 })
      .limit(15)
      .populate('targetUser', 'username name accountStatus warningCount')
      .select('reason details status createdAt targetUser')
      .lean(),
  ]);

  const flags = [
    ...repeatedReportUsers.map((u) => ({
      indicator: 'Repeated Reports Against Account',
      severity: u.count >= 4 ? 'high' : 'medium',
      userId: u._id,
      username: u.user?.username,
      accountStatus: u.user?.accountStatus,
      detail: `${u.count} community reports filed against @${u.user?.username}`,
    })),
    ...highCommentUsers.map((u) => ({
      indicator: 'Rapid Comment Burst (Last 1h)',
      severity: 'medium',
      userId: u._id,
      username: u.user?.username,
      accountStatus: u.user?.accountStatus,
      detail: `${u.count} comments posted within 60 minutes — review for spam`,
    })),
    ...highFollowUsers.map((u) => ({
      indicator: 'Unusual Follow Volume (Last 24h)',
      severity: 'low',
      userId: u._id,
      username: u.user?.username,
      accountStatus: u.user?.accountStatus,
      detail: `${u.count} follow actions in 24h — review for automated behaviour`,
    })),
  ];

  res.json({
    success: true,
    metrics: {
      totalFollows,
      pendingFollowRequests,
      totalBlocks,
      totalReactions,
      totalComments,
      flaggedCount: flags.length,
    },
    flags,
    recentBlocks,
    reportedAccounts: recentFollowReports,
  });
});
