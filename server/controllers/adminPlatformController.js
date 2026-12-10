const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const User = require('../models/User');
const Announcement = require('../models/Announcement');
const SystemSetting = require('../models/SystemSetting');
const { getSettingsMap, setSettingsBulk, DEFAULT_SYSTEM_SETTINGS } = require('../models/SystemSetting');
const AdminNotification = require('../models/AdminNotification');
const Notification = require('../models/Notification');
const FaqItem = require('../models/FaqItem');
const EmailLog = require('../models/EmailLog');
const BackupRecord = require('../models/BackupRecord');
const AdminAuditLog = require('../models/AdminAuditLog');
const AdminPermission = require('../models/AdminPermission');
const GuideConversation = require('../models/GuideConversation');
const GuideFeedback = require('../models/GuideFeedback');
const Memory = require('../models/Memory');
const JournalEntry = require('../models/JournalEntry');
const VoiceNote = require('../models/VoiceNote');
const ScheduledJob = require('../models/ScheduledJob');
const Report = require('../models/Report');
const { FAQ_CATEGORIES } = require('../utils/dearlyKnowledgeBase');
const { isSmtpConfigured, verifySmtpConnection } = require('../config/mailer');
const { isCloudinaryConfigured } = require('../config/cloudinary');
const { AppError, asyncHandler } = require('../utils/errors');
const { logAdminAudit } = require('../middleware/adminAuth');

const BACKUPS_DIR = path.join(__dirname, '..', 'backups');
const IS_VERCEL = process.env.VERCEL === '1';

// Only create local backup storage during local development.
if (!IS_VERCEL && !fs.existsSync(BACKUPS_DIR)) {
  fs.mkdirSync(BACKUPS_DIR, { recursive: true });
}

async function seedFaqsIfEmpty() {
  const count = await FaqItem.countDocuments({});
  if (count > 0) return;

  const docs = [];
  let order = 0;
  for (const cat of FAQ_CATEGORIES) {
    for (const item of cat.items) {
      order += 1;
      const firstNav = Array.isArray(item.actions) ? item.actions.find((a) => a.type === 'navigate') : null;
      docs.push({
        question: item.q,
        answer: item.a,
        category: cat.category,
        relatedFeature: firstNav ? firstNav.label : '',
        relatedRoute: firstNav ? firstNav.target : '',
        steps: Array.isArray(item.steps) ? item.steps : [],
        published: true,
        order,
      });
    }
  }
  if (docs.length > 0) {
    await FaqItem.insertMany(docs);
  }
}

// ======================== WEBSITE & THEME SETTINGS ========================

exports.getWebsiteSettings = asyncHandler(async (req, res) => {
  const settings = await getSettingsMap();
  res.json({
    success: true,
    settings,
    defaults: DEFAULT_SYSTEM_SETTINGS,
  });
});

exports.updateWebsiteSettings = asyncHandler(async (req, res) => {
  const allowedKeys = [
    'websiteName',
    'websiteTagline',
    'logoUrl',
    'faviconUrl',
    'contactEmail',
    'supportEmail',
    'termsUrl',
    'privacyUrl',
    'maintenanceMode',
    'maintenanceMessage',
    'registrationEnabled',
    'emailVerificationRequired',
    'announcementBanner',
  ];

  const patch = {};
  for (const k of allowedKeys) {
    if (req.body[k] !== undefined) patch[k] = req.body[k];
  }

  const settings = await setSettingsBulk(patch, req.user._id, 'website');

  await logAdminAudit({
    req,
    adminUser: req.user,
    action: 'WEBSITE_SETTINGS_UPDATED',
    resourceType: 'settings',
    reason: `Updated keys: ${Object.keys(patch).join(', ')}`,
    outcome: 'success',
  });

  res.json({
    success: true,
    settings,
    message: 'Website settings updated successfully.',
  });
});

exports.getThemeSettings = asyncHandler(async (req, res) => {
  const settings = await getSettingsMap();
  res.json({
    success: true,
    defaultTheme: settings.defaultTheme,
    disabledThemes: Array.isArray(settings.disabledThemes) ? settings.disabledThemes : [],
  });
});

exports.updateThemeSettings = asyncHandler(async (req, res) => {
  const { defaultTheme, disabledThemes } = req.body || {};
  const patch = {};
  if (defaultTheme !== undefined) patch.defaultTheme = String(defaultTheme);
  if (Array.isArray(disabledThemes)) patch.disabledThemes = disabledThemes;

  const settings = await setSettingsBulk(patch, req.user._id, 'themes');

  await logAdminAudit({
    req,
    adminUser: req.user,
    action: 'THEME_SETTINGS_UPDATED',
    resourceType: 'themes',
    reason: `Default theme=${settings.defaultTheme}`,
    outcome: 'success',
  });

  res.json({
    success: true,
    defaultTheme: settings.defaultTheme,
    disabledThemes: settings.disabledThemes,
    message: 'Theme availability updated (existing user preferences preserved).',
  });
});

// ======================== ANNOUNCEMENTS ========================

exports.listAnnouncements = asyncHandler(async (req, res) => {
  const announcements = await Announcement.find({})
    .populate('createdBy', 'username name')
    .sort({ createdAt: -1 })
    .lean();
  res.json({ success: true, announcements });
});

exports.createAnnouncement = asyncHandler(async (req, res) => {
  const { title, message, category, targetAudience, showBanner, startDate, expiryDate, status } = req.body || {};
  if (!title || !message) {
    throw new AppError('Announcement title and message are required.', 400);
  }

  const parsedStart = startDate ? new Date(startDate) : new Date();
  const computedStatus =
    status || (parsedStart.getTime() > Date.now() ? 'scheduled' : 'active');

  const doc = await Announcement.create({
    title: String(title).trim(),
    message: String(message).trim(),
    category: category || 'general',
    targetAudience: targetAudience || 'all',
    showBanner: Boolean(showBanner),
    startDate: parsedStart,
    expiryDate: expiryDate ? new Date(expiryDate) : null,
    status: computedStatus,
    createdBy: req.user._id,
  });

  await logAdminAudit({
    req,
    adminUser: req.user,
    action: 'ANNOUNCEMENT_CREATED',
    resourceType: 'announcement',
    resourceId: String(doc._id),
    reason: doc.title,
    outcome: 'success',
  });

  res.status(201).json({
    success: true,
    announcement: doc,
    message: 'Announcement saved.',
  });
});

exports.updateAnnouncement = asyncHandler(async (req, res) => {
  const doc = await Announcement.findById(req.params.id);
  if (!doc) throw new AppError('Announcement not found.', 404);

  const fields = ['title', 'message', 'category', 'targetAudience', 'showBanner', 'startDate', 'expiryDate', 'status'];
  for (const f of fields) {
    if (req.body[f] !== undefined) {
      doc[f] = req.body[f];
    }
  }
  await doc.save();

  await logAdminAudit({
    req,
    adminUser: req.user,
    action: 'ANNOUNCEMENT_UPDATED',
    resourceType: 'announcement',
    resourceId: String(doc._id),
    reason: doc.title,
    outcome: 'success',
  });

  res.json({ success: true, announcement: doc, message: 'Announcement updated.' });
});

exports.deleteAnnouncement = asyncHandler(async (req, res) => {
  const doc = await Announcement.findByIdAndDelete(req.params.id);
  if (!doc) throw new AppError('Announcement not found.', 404);

  await logAdminAudit({
    req,
    adminUser: req.user,
    action: 'ANNOUNCEMENT_DELETED',
    resourceType: 'announcement',
    resourceId: String(req.params.id),
    reason: doc.title,
    outcome: 'success',
  });

  res.json({ success: true, message: 'Announcement deleted.' });
});

// ======================== ADMIN NOTIFICATIONS ========================

async function deliverAdminNotification(record, senderAdminId) {
  const query = { accountStatus: 'active' };
  if (record.targetAudience === 'verified') query.isEmailVerified = true;
  if (record.targetAudience === 'new_users') {
    query.createdAt = { $gte: new Date(Date.now() - 14 * 24 * 60 * 60 * 1000) };
  }
  if (record.targetAudience === 'admins') {
    query.role = { $ne: 'user' };
  }

  const users = await User.find(query).select('_id preferences').lean();
  const typeMap = {
    general: 'announcement',
    feature: 'announcement',
    maintenance: 'maintenance',
    security: 'security_alert',
    account: 'admin_notice',
  };
  const notifType = typeMap[record.category] || 'announcement';

  let deliveredCount = 0;
  let failedCount = 0;
  const batch = [];

  for (const u of users) {
    // Respect notification preferences unless critical security/maintenance notice
    const allows = record.category === 'security' || record.category === 'maintenance' || u.preferences?.emailNotifications !== false;
    if (!allows) {
      failedCount += 1;
      continue;
    }
    batch.push({
      owner: u._id,
      sender: null, // System notice, never impersonates another user
      type: notifType,
      title: record.title,
      message: record.message,
      link: '/app/notifications',
      dedupeKey: `adminnotif:${record._id}:${u._id}`,
      metadata: { adminNotificationId: record._id, issuedByAdmin: senderAdminId },
    });
  }

  if (batch.length > 0) {
    try {
      await Notification.insertMany(batch, { ordered: false });
      deliveredCount = batch.length;
    } catch (err) {
      deliveredCount = Math.max(0, batch.length - (err.writeErrors?.length || 0));
      failedCount += err.writeErrors?.length || 0;
    }
  }

  record.totalTargeted = users.length;
  record.deliveredCount = deliveredCount;
  record.failedCount = failedCount;
  record.sentAt = new Date();
  record.status = deliveredCount > 0 ? (failedCount > 0 ? 'partial' : 'sent') : users.length === 0 ? 'sent' : 'failed';
  await record.save();
  return record;
}

exports.listAdminNotifications = asyncHandler(async (req, res) => {
  const notifications = await AdminNotification.find({})
    .populate('createdBy', 'username name')
    .sort({ createdAt: -1 })
    .limit(50)
    .lean();
  res.json({ success: true, notifications });
});

exports.createAdminNotification = asyncHandler(async (req, res) => {
  const { title, message, category = 'general', targetAudience = 'all', scheduledAt = null } = req.body || {};
  if (!title || !message) {
    throw new AppError('Notification title and message are required.', 400);
  }

  const isFuture = scheduledAt && new Date(scheduledAt).getTime() > Date.now();
  const record = await AdminNotification.create({
    title: String(title).trim(),
    message: String(message).trim(),
    category,
    targetAudience,
    scheduledAt: scheduledAt ? new Date(scheduledAt) : null,
    status: isFuture ? 'scheduled' : 'sent',
    createdBy: req.user._id,
  });

  if (!isFuture) {
    await deliverAdminNotification(record, req.user._id);
  }

  await logAdminAudit({
    req,
    adminUser: req.user,
    action: 'ADMIN_NOTIFICATION_SENT',
    resourceType: 'notification',
    resourceId: String(record._id),
    reason: `${record.title} -> ${record.targetAudience}`,
    outcome: 'success',
  });

  res.status(201).json({
    success: true,
    notification: record,
    message: isFuture ? 'System notification scheduled.' : `Delivered to ${record.deliveredCount} accounts.`,
  });
});

exports.retryAdminNotification = asyncHandler(async (req, res) => {
  const record = await AdminNotification.findById(req.params.id);
  if (!record) throw new AppError('Notification batch not found.', 404);

  await deliverAdminNotification(record, req.user._id);

  await logAdminAudit({
    req,
    adminUser: req.user,
    action: 'ADMIN_NOTIFICATION_RETRIED',
    resourceType: 'notification',
    resourceId: String(record._id),
    outcome: 'success',
  });

  res.json({
    success: true,
    notification: record,
    message: `Delivery updated (${record.deliveredCount} delivered).`,
  });
});

// ======================== EMAIL MONITORING ========================

exports.getEmailMonitoring = asyncHandler(async (req, res) => {
  const [logs, summaryAgg, smtpHealth] = await Promise.all([
    EmailLog.find({})
      .sort({ createdAt: -1 })
      .limit(50)
      .select('recipientMasked recipientDomain type status provider errorCode errorMessage createdAt')
      .lean(),
    EmailLog.aggregate([
      { $group: { _id: { type: '$type', status: '$status' }, count: { $sum: 1 } } },
    ]),
    verifySmtpConnection(),
  ]);

  res.json({
    success: true,
    smtp: {
      configured: isSmtpConfigured(),
      host: process.env.SMTP_HOST || (process.env.SMTP_SERVICE ? `service:${process.env.SMTP_SERVICE}` : 'not configured'),
      port: Number(process.env.SMTP_PORT) || 587,
      secure: process.env.SMTP_SECURE === 'true',
      hasFromAddress: Boolean(process.env.EMAIL_FROM || process.env.SMTP_USER),
      status: smtpHealth,
    },
    summary: summaryAgg,
    logs,
  });
});

// ======================== FAQ & DEARLY GUIDE AI MANAGEMENT ========================

exports.listAdminFaqs = asyncHandler(async (req, res) => {
  await seedFaqsIfEmpty();
  const faqs = await FaqItem.find({}).sort({ category: 1, order: 1, createdAt: 1 }).lean();
  res.json({ success: true, faqs });
});

exports.createAdminFaq = asyncHandler(async (req, res) => {
  const { question, answer, category = 'Getting Started', relatedFeature = '', relatedRoute = '', steps = [], published = true } =
    req.body || {};
  if (!question || !answer) {
    throw new AppError('Question and answer are required.', 400);
  }

  const faq = await FaqItem.create({
    question: String(question).trim(),
    answer: String(answer).trim(),
    category: String(category).trim(),
    relatedFeature: String(relatedFeature).trim(),
    relatedRoute: String(relatedRoute).trim(),
    steps: Array.isArray(steps) ? steps.filter(Boolean) : [],
    published: Boolean(published),
    createdBy: req.user._id,
    updatedBy: req.user._id,
  });

  await logAdminAudit({
    req,
    adminUser: req.user,
    action: 'FAQ_CREATED',
    resourceType: 'faq',
    resourceId: String(faq._id),
    reason: faq.question,
    outcome: 'success',
  });

  res.status(201).json({ success: true, faq, message: 'FAQ added.' });
});

exports.updateAdminFaq = asyncHandler(async (req, res) => {
  const faq = await FaqItem.findById(req.params.id);
  if (!faq) throw new AppError('FAQ not found.', 404);

  const fields = ['question', 'answer', 'category', 'relatedFeature', 'relatedRoute', 'steps', 'published', 'order'];
  for (const f of fields) {
    if (req.body[f] !== undefined) faq[f] = req.body[f];
  }
  faq.updatedBy = req.user._id;
  await faq.save();

  await logAdminAudit({
    req,
    adminUser: req.user,
    action: 'FAQ_UPDATED',
    resourceType: 'faq',
    resourceId: String(faq._id),
    reason: faq.question,
    outcome: 'success',
  });

  res.json({ success: true, faq, message: 'FAQ updated.' });
});

exports.deleteAdminFaq = asyncHandler(async (req, res) => {
  const faq = await FaqItem.findByIdAndDelete(req.params.id);
  if (!faq) throw new AppError('FAQ not found.', 404);

  await logAdminAudit({
    req,
    adminUser: req.user,
    action: 'FAQ_DELETED',
    resourceType: 'faq',
    resourceId: String(req.params.id),
    reason: faq.question,
    outcome: 'success',
  });

  res.json({ success: true, message: 'FAQ deleted.' });
});

exports.getAiOverview = asyncHandler(async (req, res) => {
  const [settings, totalConversations, feedbackAgg, recentFeedback, topTopics] = await Promise.all([
    getSettingsMap(),
    GuideConversation.countDocuments({ deletedAt: null }),
    GuideFeedback.aggregate([{ $group: { _id: '$rating', count: { $sum: 1 } } }]),
    GuideFeedback.find({})
      .sort({ createdAt: -1 })
      .limit(20)
      .select('rating comment promptContext createdAt')
      .lean(),
    GuideConversation.aggregate([
      { $match: { deletedAt: null, lastTopic: { $ne: '' } } },
      { $group: { _id: '$lastTopic', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 10 },
    ]),
  ]);

  res.json({
    success: true,
    config: {
      aiAssistantEnabled: settings.aiAssistantEnabled,
      aiWelcomeMessage: settings.aiWelcomeMessage,
      aiMaxResponseLength: settings.aiMaxResponseLength,
      aiRateLimitPer10Min: settings.aiRateLimitPer10Min,
      aiPersonalityGuidelines: settings.aiPersonalityGuidelines,
      aiSupportedLanguages: settings.aiSupportedLanguages,
      openaiConfigured: Boolean(process.env.OPENAI_API_KEY),
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
      activeModel: process.env.OPENAI_API_KEY
        ? process.env.OPENAI_MODEL || 'gpt-4o-mini'
        : process.env.GEMINI_API_KEY
          ? process.env.GEMINI_MODEL || 'gemini-2.5-flash'
          : 'Built-in Dearly Knowledge Base',
    },
    analytics: {
      totalConversations,
      feedbackSummary: feedbackAgg,
      recentFeedback,
      topTopics,
    },
  });
});

exports.updateAiSettings = asyncHandler(async (req, res) => {
  const allowed = [
    'aiAssistantEnabled',
    'aiWelcomeMessage',
    'aiMaxResponseLength',
    'aiRateLimitPer10Min',
    'aiPersonalityGuidelines',
    'aiSupportedLanguages',
  ];
  const patch = {};
  for (const k of allowed) {
    if (req.body[k] !== undefined) patch[k] = req.body[k];
  }
  const settings = await setSettingsBulk(patch, req.user._id, 'ai');

  await logAdminAudit({
    req,
    adminUser: req.user,
    action: 'AI_SETTINGS_UPDATED',
    resourceType: 'ai',
    reason: `Updated keys: ${Object.keys(patch).join(', ')}`,
    outcome: 'success',
  });

  res.json({
    success: true,
    config: settings,
    message: 'Dearly Guide settings updated.',
  });
});

// ======================== SYSTEM HEALTH, STORAGE, BACKUPS & AUDIT ========================

exports.getSystemHealth = asyncHandler(async (req, res) => {
  const dbReady = mongoose.connection.readyState === 1;
  const [smtpHealth, jobs] = await Promise.all([
    verifySmtpConnection(),
    ScheduledJob.find({}).sort({ updatedAt: -1 }).lean(),
  ]);

  const memUsage = process.memoryUsage();
  const failedJobs = jobs.filter((j) => j.status === 'failed');

  res.json({
    success: true,
    health: {
      backend: { status: 'operational', uptimeSeconds: Math.round(process.uptime()) },
      database: {
        status: dbReady ? 'operational' : 'error',
        readyState: mongoose.connection.readyState,
      },
      mediaStorage: {
        status: 'operational',
        provider: isCloudinaryConfigured() ? 'cloudinary' : 'local_uploads',
      },
      emailService: {
        status: !isSmtpConfigured() ? 'unavailable' : smtpHealth.ok ? 'operational' : 'error',
        detail: smtpHealth.message || (isSmtpConfigured() ? 'SMTP connected' : 'SMTP not configured'),
      },
      aiService: {
        status: process.env.OPENAI_API_KEY || process.env.GEMINI_API_KEY ? 'operational' : 'warning',
        detail:
          process.env.OPENAI_API_KEY || process.env.GEMINI_API_KEY
            ? 'External LLM configured'
            : 'Using built-in Dearly FAQ engine (no external API key configured)',
      },
      memoryRssMb: Math.round((memUsage.rss / (1024 * 1024)) * 10) / 10,
      jobs,
      failedJobsCount: failedJobs.length,
    },
  });
});

exports.getStorageOverview = asyncHandler(async (req, res) => {
  const [memoryStats, voiceStats, journalCounts, recentUploadErrors] = await Promise.all([
    Memory.aggregate([
      { $match: { deletedAt: null } },
      { $group: { _id: '$mediaType', count: { $sum: 1 }, bytes: { $sum: '$sizeBytes' } } },
    ]),
    VoiceNote.aggregate([
      { $match: { deletedAt: null } },
      { $group: { _id: null, count: { $sum: 1 }, bytes: { $sum: '$sizeBytes' } } },
    ]),
    JournalEntry.aggregate([
      { $match: { deletedAt: null } },
      {
        $project: {
          photoBytes: { $sum: '$photos.sizeBytes' },
          photoCount: { $size: '$photos' },
          videoBytes: { $sum: '$videos.sizeBytes' },
          videoCount: { $size: '$videos' },
          voiceBytes: { $sum: '$voiceNotes.sizeBytes' },
          voiceCount: { $size: '$voiceNotes' },
        },
      },
      {
        $group: {
          _id: null,
          photoBytes: { $sum: '$photoBytes' },
          photoCount: { $sum: '$photoCount' },
          videoBytes: { $sum: '$videoBytes' },
          videoCount: { $sum: '$videoCount' },
          voiceBytes: { $sum: '$voiceBytes' },
          voiceCount: { $sum: '$voiceCount' },
        },
      },
    ]),
    AdminAuditLog.find({ action: { $regex: /UPLOAD_ERROR|STORAGE/i } })
      .sort({ timestamp: -1 })
      .limit(10)
      .lean(),
  ]);

  const photoMem = memoryStats.find((m) => m._id === 'photo') || { count: 0, bytes: 0 };
  const videoMem = memoryStats.find((m) => m._id === 'video') || { count: 0, bytes: 0 };
  const vStandalone = voiceStats[0] || { count: 0, bytes: 0 };
  const jAtt = journalCounts[0] || {
    photoBytes: 0,
    photoCount: 0,
    videoBytes: 0,
    videoCount: 0,
    voiceBytes: 0,
    voiceCount: 0,
  };

  const imageBytes = (photoMem.bytes || 0) + (jAtt.photoBytes || 0);
  const videoBytes = (videoMem.bytes || 0) + (jAtt.videoBytes || 0);
  const voiceBytes = (vStandalone.bytes || 0) + (jAtt.voiceBytes || 0);
  const totalBytes = imageBytes + videoBytes + voiceBytes;
  const totalFiles =
    (photoMem.count || 0) +
    (videoMem.count || 0) +
    (vStandalone.count || 0) +
    (jAtt.photoCount || 0) +
    (jAtt.videoCount || 0) +
    (jAtt.voiceCount || 0);

  res.json({
    success: true,
    storage: {
      provider: isCloudinaryConfigured() ? 'Cloudinary Cloud Storage' : 'Local Private Server Storage (/uploads)',
      dbConnected: mongoose.connection.readyState === 1,
      totalBytes,
      totalFiles,
      imageBytes,
      videoBytes,
      voiceBytes,
      imageFiles: (photoMem.count || 0) + (jAtt.photoCount || 0),
      videoFiles: (videoMem.count || 0) + (jAtt.videoCount || 0),
      voiceFiles: (vStandalone.count || 0) + (jAtt.voiceCount || 0),
      recentUploadErrors,
    },
  });
});

exports.listBackups = asyncHandler(async (req, res) => {
  const backups = await BackupRecord.find({})
    .populate('initiatedBy', 'username name')
    .populate('restoredBy', 'username name')
    .sort({ createdAt: -1 })
    .limit(25)
    .lean();
  res.json({ success: true, backups });
});

exports.createBackup = asyncHandler(async (req, res) => {
  const notes = String(req.body?.notes || 'Manual platform configuration snapshot').slice(0, 300);
  const [settings, faqs, announcements, permissions, usersCount, memoriesCount] = await Promise.all([
    SystemSetting.find({}).select('settingKey settingValue category updatedAt').lean(),
    FaqItem.find({}).lean(),
    Announcement.find({}).lean(),
    AdminPermission.find({}).lean(),
    User.countDocuments({}),
    Memory.countDocuments({ deletedAt: null }),
  ]);

  const snapshot = {
    createdAt: new Date().toISOString(),
    createdBy: req.user.username,
    summaryCounts: { usersCount, memoriesCount },
    settings,
    faqs,
    announcements,
    permissions,
  };

  if (IS_VERCEL) {
  throw new AppError(
    'Local file backups are unavailable in production. Please configure cloud backup storage.',
    503
  );
}

  const fileName = `dearly-backup-${Date.now()}.json`;
  const filePath = path.join(BACKUPS_DIR, fileName);
  const json = JSON.stringify(snapshot, null, 2);

  fs.writeFileSync(filePath, json, 'utf8');

  const record = await BackupRecord.create({
    backupName: fileName,
    filePath: `backups/${fileName}`,
    initiatedBy: req.user._id,
    status: 'completed',
    collectionsIncluded: ['SystemSetting', 'FaqItem', 'Announcement', 'AdminPermission'],
    totalDocuments: settings.length + faqs.length + announcements.length + permissions.length,
    sizeBytes: Buffer.byteLength(json, 'utf8'),
    notes,
  });

  await logAdminAudit({
    req,
    adminUser: req.user,
    action: 'BACKUP_CREATED',
    resourceType: 'backup',
    resourceId: String(record._id),
    reason: notes,
    outcome: 'success',
  });

  res.status(201).json({
    success: true,
    backup: record,
    message: 'Platform configuration backup snapshot created safely.',
  });
});

exports.restoreBackup = asyncHandler(async (req, res) => {
    if (IS_VERCEL) {
    throw new AppError(
      'Local file backup restoration is unavailable in production. Please configure cloud backup storage.',
      503
    );
  }
  const record = await BackupRecord.findById(req.params.id);
  if (!record) throw new AppError('Backup record not found.', 404);

  const absPath = path.join(__dirname, '..', record.filePath);
  if (!fs.existsSync(absPath)) {
    throw new AppError('Backup snapshot file could not be located on disk.', 404);
  }

  const parsed = JSON.parse(fs.readFileSync(absPath, 'utf8'));
  if (Array.isArray(parsed.settings)) {
    for (const s of parsed.settings) {
      await SystemSetting.findOneAndUpdate(
        { settingKey: s.settingKey },
        { $set: { settingValue: s.settingValue, category: s.category || 'website', updatedBy: req.user._id, updatedAt: new Date() } },
        { upsert: true }
      );
    }
  }
  if (Array.isArray(parsed.permissions)) {
    for (const p of parsed.permissions) {
      if (p.roleName && p.roleName !== 'super_admin') {
        await AdminPermission.findOneAndUpdate(
          { roleName: p.roleName },
          { $set: { permissions: p.permissions || [], updatedBy: req.user._id } }
        );
      }
    }
  }

  record.restoredAt = new Date();
  record.restoredBy = req.user._id;
  await record.save();

  await logAdminAudit({
    req,
    adminUser: req.user,
    action: 'BACKUP_RESTORED',
    resourceType: 'backup',
    resourceId: String(record._id),
    reason: `Restored ${record.backupName}`,
    outcome: 'success',
  });

  res.json({
    success: true,
    backup: record,
    message: 'Platform settings & permissions restored from backup snapshot.',
  });
});

exports.listAuditLogs = asyncHandler(async (req, res) => {
  const { action = '', outcome = '', role = '', page = 1, limit = 30 } = req.query;
  const pageNum = Math.max(1, Number(page) || 1);
  const pageSize = Math.min(100, Math.max(1, Number(limit) || 30));
  const query = {};

  if (action && String(action).trim()) {
    query.action = new RegExp(String(action).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  }
  if (outcome && outcome !== 'all') query.outcome = outcome;
  if (role && role !== 'all') query.adminRole = role;

  const [logs, total] = await Promise.all([
    AdminAuditLog.find(query)
      .sort({ timestamp: -1 })
      .skip((pageNum - 1) * pageSize)
      .limit(pageSize)
      .lean(),
    AdminAuditLog.countDocuments(query),
  ]);

  res.json({
    success: true,
    logs,
    pagination: {
      page: pageNum,
      limit: pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    },
  });
});

exports.getSecuritySummary = asyncHandler(async (req, res) => {
  const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const [failedAdminLogins, deniedRequests, recentSecurityLogs, suspendedCount, escalatedReports] =
    await Promise.all([
      AdminAuditLog.countDocuments({ action: 'ADMIN_LOGIN_FAILED', timestamp: { $gte: weekAgo } }),
      AdminAuditLog.countDocuments({ outcome: 'denied', timestamp: { $gte: weekAgo } }),
      AdminAuditLog.find({
        $or: [{ outcome: { $in: ['failure', 'denied'] } }, { action: /ADMIN_LOGIN|ROLE|PASSWORD|STATUS/ }],
      })
        .sort({ timestamp: -1 })
        .limit(25)
        .lean(),
      User.countDocuments({ accountStatus: { $in: ['suspended', 'disabled'] } }),
      Report.countDocuments({ status: 'escalated' }),
    ]);

  res.json({
    success: true,
    security: {
      failedAdminLogins7d: failedAdminLogins,
      deniedRequests7d: deniedRequests,
      suspendedOrDisabledUsers: suspendedCount,
      escalatedReports,
      recentSecurityLogs,
    },
  });
});
