const User = require('../models/User');
const Memory = require('../models/Memory');
const JournalEntry = require('../models/JournalEntry');
const Comment = require('../models/Comment');
const Reaction = require('../models/Reaction');
const Report = require('../models/Report');
const VoiceNote = require('../models/VoiceNote');
const Announcement = require('../models/Announcement');
const AdminAuditLog = require('../models/AdminAuditLog');
const GuideConversation = require('../models/GuideConversation');
const GuideFeedback = require('../models/GuideFeedback');
const EmailLog = require('../models/EmailLog');
const { asyncHandler, AppError } = require('../utils/errors');
const { logAdminAudit } = require('../middleware/adminAuth');

function resolveDateRange(range = '30d', fromStr = '', toStr = '') {
  const now = new Date();
  let start;
  let end = now;

  if (range === 'custom' && fromStr) {
    const parsedStart = new Date(fromStr);
    const parsedEnd = toStr ? new Date(toStr) : now;
    if (Number.isNaN(parsedStart.getTime()) || Number.isNaN(parsedEnd.getTime())) {
      throw new AppError('Invalid custom date range.', 400);
    }
    start = parsedStart;
    end = parsedEnd;
    end.setHours(23, 59, 59, 999);
    return { start, end };
  }

  const daysMap = {
    '7d': 7,
    '30d': 30,
    '3m': 90,
    '6m': 180,
    '12m': 365,
  };
  const days = daysMap[range] || 30;
  start = new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
  return { start, end };
}

exports.getDashboardStats = asyncHandler(async (req, res) => {
  const now = new Date();
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const monthAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

  const [
    totalUsers,
    newToday,
    newWeek,
    newMonth,
    activeUsers,
    suspendedUsers,
    disabledUsers,
    verifiedUsers,
    publicMemories,
    publicJournals,
    totalComments,
    totalLikes,
    totalMemoriesFiles,
    totalVoiceFiles,
    pendingReports,
    totalGuideConversations,
  ] = await Promise.all([
    User.countDocuments({}),
    User.countDocuments({ createdAt: { $gte: startOfDay } }),
    User.countDocuments({ createdAt: { $gte: weekAgo } }),
    User.countDocuments({ createdAt: { $gte: monthAgo } }),
    User.countDocuments({ accountStatus: 'active' }),
    User.countDocuments({ accountStatus: 'suspended' }),
    User.countDocuments({ accountStatus: 'disabled' }),
    User.countDocuments({ isEmailVerified: true }),
    Memory.countDocuments({ visibility: 'public', deletedAt: null }),
    JournalEntry.countDocuments({ visibility: 'public', isDraft: false, deletedAt: null }),
    Comment.countDocuments({ deletedAt: null }),
    Reaction.countDocuments({}),
    Memory.countDocuments({ deletedAt: null }),
    VoiceNote.countDocuments({ deletedAt: null }),
    Report.countDocuments({ status: { $in: ['pending', 'under_review', 'escalated'] } }),
    GuideConversation.countDocuments({ deletedAt: null }),
  ]);

  res.json({
    success: true,
    stats: {
      totalUsers,
      newToday,
      newWeek,
      newMonth,
      activeUsers,
      suspendedUsers,
      disabledUsers,
      verifiedUsers,
      unverifiedUsers: Math.max(0, totalUsers - verifiedUsers),
      publicPosts: publicJournals,
      publicMemories,
      totalPublicContent: publicMemories + publicJournals,
      totalComments,
      totalLikes,
      totalUploadedMedia: totalMemoriesFiles + totalVoiceFiles,
      pendingReports,
      totalGuideConversations,
    },
  });
});

exports.getDashboardAnalytics = asyncHandler(async (req, res) => {
  const range = String(req.query.range || '30d');
  const { start, end } = resolveDateRange(range, req.query.from, req.query.to);

  const [
    registrationsAgg,
    activeLoginAgg,
    memoriesAgg,
    journalsAgg,
    commentsAgg,
    reportsAgg,
    privacyDistributionAgg,
    storageByTypeAgg,
    voiceStorageAgg,
    guideConvsInRange,
    guideFeedbackAgg,
    emailStatsAgg,
    topTopicsAgg,
  ] = await Promise.all([
    User.aggregate([
      { $match: { createdAt: { $gte: start, $lte: end } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }, count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]),
    User.aggregate([
      { $match: { lastActiveAt: { $gte: start, $lte: end } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$lastActiveAt' } }, count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]),
    Memory.aggregate([
      { $match: { deletedAt: null, createdAt: { $gte: start, $lte: end } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }, count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]),
    JournalEntry.aggregate([
      { $match: { deletedAt: null, isDraft: false, createdAt: { $gte: start, $lte: end } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }, count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]),
    Comment.aggregate([
      { $match: { deletedAt: null, createdAt: { $gte: start, $lte: end } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }, count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]),
    Report.aggregate([
      { $match: { createdAt: { $gte: start, $lte: end } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }, count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]),
    User.aggregate([
      { $group: { _id: '$accountPrivacy', count: { $sum: 1 } } },
    ]),
    Memory.aggregate([
      { $match: { deletedAt: null } },
      { $group: { _id: '$mediaType', totalBytes: { $sum: '$sizeBytes' }, count: { $sum: 1 } } },
    ]),
    VoiceNote.aggregate([
      { $match: { deletedAt: null } },
      { $group: { _id: null, totalBytes: { $sum: '$sizeBytes' }, count: { $sum: 1 } } },
    ]),
    GuideConversation.countDocuments({ deletedAt: null, createdAt: { $gte: start, $lte: end } }),
    GuideFeedback.aggregate([
      { $match: { createdAt: { $gte: start, $lte: end } } },
      { $group: { _id: '$rating', count: { $sum: 1 } } },
    ]),
    EmailLog.aggregate([
      { $match: { createdAt: { $gte: start, $lte: end } } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    GuideConversation.aggregate([
      { $match: { deletedAt: null, lastTopic: { $ne: '' }, createdAt: { $gte: start, $lte: end } } },
      { $group: { _id: '$lastTopic', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 8 },
    ]),
  ]);

  // Merge time-series into a unified sorted array for charts
  const dateMap = new Map();
  const touchDate = (date) => {
    if (!dateMap.has(date)) {
      dateMap.set(date, {
        date,
        registrations: 0,
        activeUsers: 0,
        memories: 0,
        journals: 0,
        comments: 0,
        reports: 0,
      });
    }
    return dateMap.get(date);
  };

  registrationsAgg.forEach((r) => (touchDate(r._id).registrations = r.count));
  activeLoginAgg.forEach((r) => (touchDate(r._id).activeUsers = r.count));
  memoriesAgg.forEach((r) => (touchDate(r._id).memories = r.count));
  journalsAgg.forEach((r) => (touchDate(r._id).journals = r.count));
  commentsAgg.forEach((r) => (touchDate(r._id).comments = r.count));
  reportsAgg.forEach((r) => (touchDate(r._id).reports = r.count));

  const timeline = Array.from(dateMap.values()).sort((a, b) => a.date.localeCompare(b.date));

  const storageBreakdown = storageByTypeAgg.map((s) => ({
    type: s._id || 'photo',
    count: s.count,
    bytes: s.totalBytes || 0,
  }));
  if (voiceStorageAgg[0]) {
    storageBreakdown.push({
      type: 'voice',
      count: voiceStorageAgg[0].count || 0,
      bytes: voiceStorageAgg[0].totalBytes || 0,
    });
  }

  res.json({
    success: true,
    range,
    from: start.toISOString(),
    to: end.toISOString(),
    timeline,
    accountPrivacyDistribution: privacyDistributionAgg.map((p) => ({
      name: p._id || 'public',
      value: p.count,
    })),
    storageBreakdown,
    guideStats: {
      conversationsInRange: guideConvsInRange,
      feedback: guideFeedbackAgg,
      topTopics: topTopicsAgg,
    },
    emailStats: emailStatsAgg,
  });
});

exports.exportAnalytics = asyncHandler(async (req, res) => {
  const format = String(req.query.format || 'csv').toLowerCase();
  const range = String(req.query.range || '30d');
  const { start, end } = resolveDateRange(range, req.query.from, req.query.to);

  const [usersCount, verifiedCount, publicMemCount, publicJournalCount, commentCount, reportCount] =
    await Promise.all([
      User.countDocuments({ createdAt: { $gte: start, $lte: end } }),
      User.countDocuments({ isEmailVerified: true, createdAt: { $gte: start, $lte: end } }),
      Memory.countDocuments({ visibility: 'public', deletedAt: null, createdAt: { $gte: start, $lte: end } }),
      JournalEntry.countDocuments({ visibility: 'public', deletedAt: null, createdAt: { $gte: start, $lte: end } }),
      Comment.countDocuments({ deletedAt: null, createdAt: { $gte: start, $lte: end } }),
      Report.countDocuments({ createdAt: { $gte: start, $lte: end } }),
    ]);

  await logAdminAudit({
    req,
    adminUser: req.user,
    action: 'ANALYTICS_EXPORTED',
    resourceType: 'analytics',
    metadata: { format, range },
    outcome: 'success',
  });

  if (format === 'json') {
    return res.json({
      success: true,
      exportedAt: new Date().toISOString(),
      range: { from: start, to: end },
      metrics: {
        newRegistrations: usersCount,
        verifiedRegistrations: verifiedCount,
        publicMemories: publicMemCount,
        publicJournals: publicJournalCount,
        comments: commentCount,
        reports: reportCount,
      },
    });
  }

  const rows = [
    ['Metric', 'Value', 'Period Start', 'Period End'],
    ['New Registrations', usersCount, start.toISOString(), end.toISOString()],
    ['Verified Registrations', verifiedCount, start.toISOString(), end.toISOString()],
    ['Public Memories', publicMemCount, start.toISOString(), end.toISOString()],
    ['Public Journal Posts', publicJournalCount, start.toISOString(), end.toISOString()],
    ['Comments', commentCount, start.toISOString(), end.toISOString()],
    ['Reports Submitted', reportCount, start.toISOString(), end.toISOString()],
  ];
  const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');

  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', `attachment; filename="dearly-analytics-${range}.csv"`);
  res.send(csv);
});

exports.getRecentActivity = asyncHandler(async (req, res) => {
  const [recentAudits, recentUsers, recentReports, recentAnnouncements] = await Promise.all([
    AdminAuditLog.find({}).sort({ timestamp: -1 }).limit(15).lean(),
    User.find({})
      .sort({ createdAt: -1 })
      .limit(8)
      .select('username role accountStatus isEmailVerified createdAt')
      .lean(),
    Report.find({})
      .sort({ createdAt: -1 })
      .limit(8)
      .select('targetType reason status createdAt')
      .lean(),
    Announcement.find({}).sort({ createdAt: -1 }).limit(5).select('title category status createdAt').lean(),
  ]);

  const feed = [
    ...recentAudits.map((a) => ({
      id: `audit-${a._id}`,
      kind: 'admin',
      title: `${a.action.replace(/_/g, ' ')} (@${a.adminUsername || 'system'})`,
      subtitle: a.reason || `${a.resourceType} · ${a.outcome}`,
      timestamp: a.timestamp,
      outcome: a.outcome,
    })),
    ...recentUsers.map((u) => ({
      id: `user-${u._id}`,
      kind: 'registration',
      title: `New account registered: @${u.username}`,
      subtitle: `${u.role} · ${u.isEmailVerified ? 'Verified email' : 'Pending verification'}`,
      timestamp: u.createdAt,
      outcome: 'success',
    })),
    ...recentReports.map((r) => ({
      id: `rep-${r._id}`,
      kind: 'report',
      title: `Content report submitted (${r.targetType})`,
      subtitle: `${r.reason} · Status: ${r.status}`,
      timestamp: r.createdAt,
      outcome: r.status,
    })),
    ...recentAnnouncements.map((ann) => ({
      id: `ann-${ann._id}`,
      kind: 'announcement',
      title: `Announcement: ${ann.title}`,
      subtitle: `${ann.category} · ${ann.status}`,
      timestamp: ann.createdAt,
      outcome: 'success',
    })),
  ]
    .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
    .slice(0, 25);

  res.json({
    success: true,
    activity: feed,
  });
});
