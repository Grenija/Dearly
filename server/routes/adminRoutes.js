const express = require('express');
const rateLimit = require('express-rate-limit');
const { protect } = require('../middleware/auth');
const { requireAdmin, requirePermission } = require('../middleware/adminAuth');
const adminAuthController = require('../controllers/adminAuthController');
const adminDashboardController = require('../controllers/adminDashboardController');
const adminUsersController = require('../controllers/adminUsersController');
const adminModerationController = require('../controllers/adminModerationController');
const adminPlatformController = require('../controllers/adminPlatformController');
const { uploadImageOnly } = require('../middleware/upload');

const router = express.Router();

const adminLoginLimiter =
  process.env.NODE_ENV === 'test'
    ? (req, res, next) => next()
    : rateLimit({
        windowMs: 15 * 60 * 1000,
        max: 25,
        standardHeaders: true,
        legacyHeaders: false,
        message: { success: false, message: 'Too many administrator login attempts. Please wait before trying again.' },
      });

// ======================== ADMIN AUTH (NO PUBLIC SIGNUP) ========================
router.post('/auth/login', adminLoginLimiter, adminAuthController.adminLogin);
router.post('/auth/2fa/verify', adminLoginLimiter, adminAuthController.adminVerifyTwoFactor);
router.post('/auth/logout', protect, requireAdmin, adminAuthController.adminLogout);
router.get('/auth/me', protect, requireAdmin, adminAuthController.adminMe);
router.put('/auth/profile', protect, requireAdmin, uploadImageOnly.single('avatar'), adminAuthController.adminUpdateProfile);
router.put('/auth/password', protect, requireAdmin, adminAuthController.adminChangePassword);

// ======================== DASHBOARD & ANALYTICS ========================
router.get('/dashboard/stats', protect, requireAdmin, requirePermission('dashboard:view'), adminDashboardController.getDashboardStats);
router.get('/dashboard/analytics', protect, requireAdmin, requirePermission('analytics:view', 'dashboard:view'), adminDashboardController.getDashboardAnalytics);
router.get('/dashboard/analytics/export', protect, requireAdmin, requirePermission('analytics:export'), adminDashboardController.exportAnalytics);
router.get('/dashboard/activity', protect, requireAdmin, requirePermission('dashboard:view'), adminDashboardController.getRecentActivity);

// ======================== USER MANAGEMENT ========================
router.get('/users', protect, requireAdmin, requirePermission('users:view'), adminUsersController.listUsers);
router.get('/users/:id', protect, requireAdmin, requirePermission('users:view'), adminUsersController.getUserDetails);
router.patch('/users/:id', protect, requireAdmin, requirePermission('users:edit', 'users:verify'), adminUsersController.updateUser);
router.patch('/users/:id/status', protect, requireAdmin, requirePermission('users:suspend'), adminUsersController.updateUserStatus);
router.post('/users/:id/reset-session', protect, requireAdmin, requirePermission('users:reset_session'), adminUsersController.resetUserSession);
router.post('/users/:id/resend-verification', protect, requireAdmin, requirePermission('emails:trigger', 'users:verify'), adminUsersController.triggerUserVerification);
router.post('/users/:id/warn', protect, requireAdmin, requirePermission('users:warn', 'reports:resolve'), adminUsersController.warnUser);

// ======================== ADMIN ACCOUNTS & PERMISSIONS (SUPER ADMIN) ========================
router.get('/admins', protect, requireAdmin, requirePermission('admins:manage', 'roles:manage'), adminUsersController.listAdminsAndRoles);
router.post('/admins', protect, requireAdmin, requirePermission('admins:manage'), adminUsersController.createOrPromoteAdmin);
router.patch('/admins/:id', protect, requireAdmin, requirePermission('admins:manage'), adminUsersController.updateAdminRole);
router.delete('/admins/:id', protect, requireAdmin, requirePermission('admins:manage'), adminUsersController.revokeAdminRole);
router.patch('/roles/:roleName', protect, requireAdmin, requirePermission('roles:manage'), adminUsersController.updateRolePermissions);

// ======================== REPORTS, CONTENT MODERATION & COMMUNITY ========================
router.get('/reports', protect, requireAdmin, requirePermission('reports:view'), adminModerationController.listReports);
router.get('/reports/:id', protect, requireAdmin, requirePermission('reports:view'), adminModerationController.getReportById);
router.patch('/reports/:id', protect, requireAdmin, requirePermission('reports:resolve', 'reports:escalate'), adminModerationController.updateReport);

router.get('/content', protect, requireAdmin, requirePermission('content:moderate'), adminModerationController.listPublicContent);
router.patch('/content/:id/moderate', protect, requireAdmin, requirePermission('content:moderate'), adminModerationController.moderateContent);

router.get('/community', protect, requireAdmin, requirePermission('community:manage', 'reports:view'), adminModerationController.getCommunityOverview);

// ======================== WEBSITE, THEMES, ANNOUNCEMENTS, NOTIFICATIONS ========================
router.get('/settings', protect, requireAdmin, requirePermission('website:settings'), adminPlatformController.getWebsiteSettings);
router.patch('/settings', protect, requireAdmin, requirePermission('website:settings'), adminPlatformController.updateWebsiteSettings);

router.get('/themes', protect, requireAdmin, requirePermission('themes:manage', 'website:settings'), adminPlatformController.getThemeSettings);
router.patch('/themes', protect, requireAdmin, requirePermission('themes:manage'), adminPlatformController.updateThemeSettings);

router.get('/announcements', protect, requireAdmin, requirePermission('announcements:manage', 'dashboard:view'), adminPlatformController.listAnnouncements);
router.post('/announcements', protect, requireAdmin, requirePermission('announcements:manage'), adminPlatformController.createAnnouncement);
router.patch('/announcements/:id', protect, requireAdmin, requirePermission('announcements:manage'), adminPlatformController.updateAnnouncement);
router.delete('/announcements/:id', protect, requireAdmin, requirePermission('announcements:manage'), adminPlatformController.deleteAnnouncement);

router.get('/notifications', protect, requireAdmin, requirePermission('notifications:manage'), adminPlatformController.listAdminNotifications);
router.post('/notifications', protect, requireAdmin, requirePermission('notifications:manage'), adminPlatformController.createAdminNotification);
router.post('/notifications/:id/retry', protect, requireAdmin, requirePermission('notifications:manage'), adminPlatformController.retryAdminNotification);

// ======================== EMAIL MONITORING, FAQS & DEARLY GUIDE AI ========================
router.get('/emails', protect, requireAdmin, requirePermission('emails:view'), adminPlatformController.getEmailMonitoring);

router.get('/faqs', protect, requireAdmin, requirePermission('faqs:manage', 'ai:view'), adminPlatformController.listAdminFaqs);
router.post('/faqs', protect, requireAdmin, requirePermission('faqs:manage'), adminPlatformController.createAdminFaq);
router.patch('/faqs/:id', protect, requireAdmin, requirePermission('faqs:manage'), adminPlatformController.updateAdminFaq);
router.delete('/faqs/:id', protect, requireAdmin, requirePermission('faqs:manage'), adminPlatformController.deleteAdminFaq);

router.get('/ai/analytics', protect, requireAdmin, requirePermission('ai:view', 'ai:manage'), adminPlatformController.getAiOverview);
router.patch('/ai/settings', protect, requireAdmin, requirePermission('ai:manage'), adminPlatformController.updateAiSettings);

// ======================== SYSTEM HEALTH, STORAGE, BACKUPS, AUDIT & SECURITY ========================
router.get('/system/health', protect, requireAdmin, requirePermission('health:view', 'dashboard:view'), adminPlatformController.getSystemHealth);
router.get('/system/storage', protect, requireAdmin, requirePermission('storage:view'), adminPlatformController.getStorageOverview);
router.get('/system/backups', protect, requireAdmin, requirePermission('backups:create', 'backups:restore'), adminPlatformController.listBackups);
router.post('/system/backups', protect, requireAdmin, requirePermission('backups:create'), adminPlatformController.createBackup);
router.post('/system/backups/:id/restore', protect, requireAdmin, requirePermission('backups:restore'), adminPlatformController.restoreBackup);
router.get('/audit-logs', protect, requireAdmin, requirePermission('audit:view', 'security:view'), adminPlatformController.listAuditLogs);
router.get('/security/summary', protect, requireAdmin, requirePermission('security:view', 'audit:view'), adminPlatformController.getSecuritySummary);

module.exports = router;
