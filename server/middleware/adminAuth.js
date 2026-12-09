const User = require('../models/User');
const AdminPermission = require('../models/AdminPermission');
const { ROLE_DEFAULT_PERMISSIONS, ensureDefaultRoles } = require('../models/AdminPermission');
const AdminAuditLog = require('../models/AdminAuditLog');
const { AppError, asyncHandler } = require('../utils/errors');

const ADMIN_ROLES = ['support_admin', 'moderator', 'admin', 'super_admin'];

function isAdminRole(role = '') {
  return ADMIN_ROLES.includes(role);
}

async function getEffectivePermissions(user) {
  if (!user || !isAdminRole(user.role)) return [];
  if (user.role === 'super_admin') return ['*'];

  if (Array.isArray(user.adminPermissionsOverride) && user.adminPermissionsOverride.length > 0) {
    return user.adminPermissionsOverride;
  }

  const roleDoc = await AdminPermission.findOne({ roleName: user.role }).lean();
  if (roleDoc && Array.isArray(roleDoc.permissions)) {
    return roleDoc.permissions;
  }
  return ROLE_DEFAULT_PERMISSIONS[user.role]?.permissions || [];
}

function hasAnyPermission(userPerms = [], required = []) {
  if (userPerms.includes('*')) return true;
  return required.some((perm) => userPerms.includes(perm));
}

async function logAdminAudit({
  req = null,
  adminUser = null,
  action,
  resourceType = 'system',
  resourceId = '',
  reason = '',
  outcome = 'success',
  metadata = {},
}) {
  try {
    const safeMetadata = { ...(metadata || {}) };
    delete safeMetadata.password;
    delete safeMetadata.token;
    delete safeMetadata.verificationCode;

    if (req) {
      safeMetadata.ip = req.ip || req.headers?.['x-forwarded-for'] || '';
      safeMetadata.method = req.method;
      safeMetadata.path = req.originalUrl?.split('?')[0] || '';
    }

    await AdminAuditLog.create({
      adminId: adminUser?._id || req?.user?._id || null,
      adminUsername: adminUser?.username || req?.user?.username || 'anonymous',
      adminRole: adminUser?.role || req?.user?.role || 'guest',
      action,
      resourceType,
      resourceId: resourceId ? String(resourceId) : '',
      reason: String(reason || '').slice(0, 500),
      outcome,
      metadata: safeMetadata,
      timestamp: new Date(),
    });
  } catch {
    // Never let audit logging break the primary response, though fail-safe in prod
  }
}

const requireAdmin = asyncHandler(async (req, res, next) => {
  if (!req.user) {
    throw new AppError('Administrator authentication required.', 401);
  }
  if (!isAdminRole(req.user.role)) {
    await logAdminAudit({
      req,
      adminUser: req.user,
      action: 'ADMIN_ACCESS_DENIED',
      resourceType: 'admin_route',
      reason: 'Ordinary user attempted to access protected admin endpoint.',
      outcome: 'denied',
    });
    throw new AppError('Access denied. Administrator privileges are required.', 403);
  }
  if (req.user.accountStatus !== 'active') {
    throw new AppError('Administrator account is not active.', 403);
  }

  await ensureDefaultRoles();
  req.adminPermissions = await getEffectivePermissions(req.user);

  // Update lastActiveAt silently
  User.updateOne({ _id: req.user._id }, { $set: { lastActiveAt: new Date() } }).catch(() => null);
  next();
});

function requirePermission(...requiredPerms) {
  return asyncHandler(async (req, res, next) => {
    if (!req.user || !isAdminRole(req.user.role)) {
      throw new AppError('Administrator privileges required.', 403);
    }
    const perms = req.adminPermissions || (await getEffectivePermissions(req.user));
    if (!hasAnyPermission(perms, requiredPerms)) {
      await logAdminAudit({
        req,
        adminUser: req.user,
        action: 'ADMIN_PERMISSION_DENIED',
        resourceType: 'permission',
        reason: `Missing required permission: ${requiredPerms.join(' | ')}`,
        outcome: 'denied',
      });
      throw new AppError('You do not have permission to perform this administrative action.', 403);
    }
    next();
  });
}

module.exports = {
  ADMIN_ROLES,
  isAdminRole,
  getEffectivePermissions,
  hasAnyPermission,
  logAdminAudit,
  requireAdmin,
  requirePermission,
};
