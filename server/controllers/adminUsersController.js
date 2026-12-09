const User = require('../models/User');
const RefreshToken = require('../models/RefreshToken');
const Report = require('../models/Report');
const Notification = require('../models/Notification');
const JournalEntry = require('../models/JournalEntry');
const Memory = require('../models/Memory');
const AdminPermission = require('../models/AdminPermission');
const { ALL_PERMISSIONS, ensureDefaultRoles } = require('../models/AdminPermission');
const { AppError, asyncHandler } = require('../utils/errors');
const { isAdminRole, logAdminAudit } = require('../middleware/adminAuth');
const { isStrongAdminPassword } = require('../utils/adminSetup');
const { sendVerificationEmail } = require('../services/emailService');
const crypto = require('crypto');
const Verification = require('../models/Verification');

function hashToken(raw) {
  return crypto.createHash('sha256').update(String(raw)).digest('hex');
}

exports.listUsers = asyncHandler(async (req, res) => {
  const {
    q = '',
    filter = 'all',
    page = 1,
    limit = 20,
  } = req.query;

  const pageNum = Math.max(1, Number(page) || 1);
  const pageSize = Math.min(50, Math.max(1, Number(limit) || 20));
  const query = {};

  if (q && String(q).trim()) {
    const safeRegex = new RegExp(String(q).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    query.$or = [{ name: safeRegex }, { username: safeRegex }, { email: safeRegex }];
  }

  switch (filter) {
    case 'active':
      query.accountStatus = 'active';
      break;
    case 'suspended':
      query.accountStatus = 'suspended';
      break;
    case 'disabled':
      query.accountStatus = 'disabled';
      break;
    case 'verified':
      query.isEmailVerified = true;
      break;
    case 'unverified':
      query.isEmailVerified = false;
      break;
    case 'admins':
      query.role = { $ne: 'user' };
      break;
    default:
      break;
  }

  const [users, total] = await Promise.all([
    User.find(query)
      .sort({ createdAt: -1 })
      .skip((pageNum - 1) * pageSize)
      .limit(pageSize)
      .select('name username email avatarUrl role accountStatus accountPrivacy isEmailVerified createdAt lastLoginAt lastActiveAt warningCount'),
    User.countDocuments(query),
  ]);

  res.json({
    success: true,
    users: users.map((u) => u.toSafeJSON()),
    pagination: {
      page: pageNum,
      limit: pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    },
  });
});

exports.getUserDetails = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) throw new AppError('User not found.', 404);

  const [publicMemoriesCount, publicJournalsCount, reportsAgainst, activeSessionsCount] =
    await Promise.all([
      Memory.countDocuments({ owner: user._id, visibility: 'public', deletedAt: null }),
      JournalEntry.countDocuments({ owner: user._id, visibility: 'public', deletedAt: null }),
      Report.find({ targetUser: user._id })
        .sort({ createdAt: -1 })
        .limit(20)
        .select('targetType reason status createdAt resolutionNote')
        .lean(),
      RefreshToken.countDocuments({
        user: user._id,
        revokedAt: null,
        expiresAt: { $gt: new Date() },
      }),
    ]);

  res.json({
    success: true,
    user: user.toSafeJSON(),
    summary: {
      publicMemoriesCount,
      publicJournalsCount,
      activeSessionsCount,
      reportsAgainstCount: reportsAgainst.length,
    },
    reportsAgainst,
  });
});

exports.updateUser = asyncHandler(async (req, res) => {
  const target = await User.findById(req.params.id);
  if (!target) throw new AppError('User not found.', 404);

  const { name, accountPrivacy, verifyEmail } = req.body || {};

  // Never allow silently updating email or setting role through general user endpoint
  if (req.body.email !== undefined || req.body.role !== undefined || req.body.password !== undefined) {
    throw new AppError('Email, password, and role cannot be changed from this endpoint.', 400);
  }

  if (name !== undefined && String(name).trim()) {
    target.name = String(name).trim().slice(0, 80);
  }
  if (accountPrivacy && ['public', 'private'].includes(accountPrivacy)) {
    target.accountPrivacy = accountPrivacy;
  }
  if (verifyEmail === true && !target.isEmailVerified) {
    target.isEmailVerified = true;
    await logAdminAudit({
      req,
      adminUser: req.user,
      action: 'ADMIN_USER_EMAIL_VERIFIED',
      resourceType: 'user',
      resourceId: String(target._id),
      reason: 'Manually verified by authorised administrator/support.',
      outcome: 'success',
    });
  }

  await target.save();
  await logAdminAudit({
    req,
    adminUser: req.user,
    action: 'ADMIN_USER_UPDATED',
    resourceType: 'user',
    resourceId: String(target._id),
    outcome: 'success',
  });

  res.json({
    success: true,
    user: target.toSafeJSON(),
    message: 'Account details updated.',
  });
});

exports.updateUserStatus = asyncHandler(async (req, res) => {
  const { status, reason = '' } = req.body || {};
  if (!['active', 'suspended', 'disabled'].includes(status)) {
    throw new AppError('Invalid account status.', 400);
  }

  const target = await User.findById(req.params.id);
  if (!target) throw new AppError('User not found.', 404);

  if (String(target._id) === String(req.user._id)) {
    throw new AppError('You cannot suspend or disable your own administrator account.', 400);
  }

  if (isAdminRole(target.role) && req.user.role !== 'super_admin') {
    await logAdminAudit({
      req,
      adminUser: req.user,
      action: 'ADMIN_STATUS_CHANGE_DENIED',
      resourceType: 'user',
      resourceId: String(target._id),
      reason: 'Non-Super Admin attempted to suspend or alter an administrator account.',
      outcome: 'denied',
    });
    throw new AppError('Only a Super Admin can change the status of an administrator account.', 403);
  }

  if (target.role === 'super_admin' && status !== 'active') {
    const activeSuperAdmins = await User.countDocuments({ role: 'super_admin', accountStatus: 'active' });
    if (activeSuperAdmins <= 1) {
      throw new AppError('Cannot deactivate the last active Super Admin.', 400);
    }
  }

  if ((status === 'suspended' || status === 'disabled') && !String(reason).trim()) {
    throw new AppError('A moderation or administrative reason is required when suspending or disabling an account.', 400);
  }

  target.accountStatus = status;
  target.statusReason = String(reason || '').trim().slice(0, 300);
  target.statusUpdatedAt = new Date();
  target.statusUpdatedBy = req.user._id;

  if (status !== 'active') {
    target.sessionVersion = (target.sessionVersion || 0) + 1;
    await RefreshToken.updateMany(
      { user: target._id, revokedAt: null },
      { $set: { revokedAt: new Date() } }
    );
  }

  await target.save();

  await logAdminAudit({
    req,
    adminUser: req.user,
    action: `ADMIN_USER_${status.toUpperCase()}`,
    resourceType: 'user',
    resourceId: String(target._id),
    reason: target.statusReason || `Status updated to ${status}`,
    outcome: 'success',
  });

  res.json({
    success: true,
    user: target.toSafeJSON(),
    message: `Account status changed to ${status}.`,
  });
});

exports.resetUserSession = asyncHandler(async (req, res) => {
  const target = await User.findById(req.params.id);
  if (!target) throw new AppError('User not found.', 404);

  target.sessionVersion = (target.sessionVersion || 0) + 1;
  await target.save();
  await RefreshToken.updateMany(
    { user: target._id, revokedAt: null },
    { $set: { revokedAt: new Date() } }
  );

  await logAdminAudit({
    req,
    adminUser: req.user,
    action: 'ADMIN_USER_SESSION_RESET',
    resourceType: 'user',
    resourceId: String(target._id),
    reason: String(req.body?.reason || 'Administrator session reset'),
    outcome: 'success',
  });

  res.json({
    success: true,
    message: `All active authentication sessions reset for @${target.username}.`,
  });
});

exports.triggerUserVerification = asyncHandler(async (req, res) => {
  const target = await User.findById(req.params.id);
  if (!target) throw new AppError('User not found.', 404);
  if (target.isEmailVerified) {
    return res.json({ success: true, message: 'User email is already verified.' });
  }

  const rawToken = crypto.randomBytes(32).toString('hex');
  const code = String(crypto.randomInt(100000, 999999));
  const expiresAt = new Date(Date.now() + 30 * 60 * 1000);

  target.emailVerificationToken = hashToken(rawToken);
  target.emailVerificationCodeHash = hashToken(code);
  target.emailVerificationExpires = expiresAt;
  await target.save({ validateBeforeSave: false });

  await Verification.updateMany(
    { email: target.email, verifiedAt: null, invalidatedAt: null },
    { $set: { invalidatedAt: new Date() } }
  );
  await Verification.create({
    user: target._id,
    email: target.email,
    purpose: 'resend',
    tokenHash: hashToken(rawToken),
    codeHash: hashToken(code),
    expiresAt,
    resendCount: 1,
    lastSentAt: new Date(),
  });

  await sendVerificationEmail(target, rawToken, code);

  await logAdminAudit({
    req,
    adminUser: req.user,
    action: 'ADMIN_VERIFICATION_EMAIL_TRIGGERED',
    resourceType: 'user',
    resourceId: String(target._id),
    outcome: 'success',
  });

  // Never expose verification codes to administrators in response!
  res.json({
    success: true,
    message: `A fresh verification email has been dispatched to @${target.username}.`,
  });
});

exports.warnUser = asyncHandler(async (req, res) => {
  const { message } = req.body || {};
  if (!message || !String(message).trim()) {
    throw new AppError('Warning message is required.', 400);
  }

  const target = await User.findById(req.params.id);
  if (!target) throw new AppError('User not found.', 404);

  const cleanMsg = String(message).trim().slice(0, 400);
  target.warningCount = (target.warningCount || 0) + 1;
  target.warnings.push({ message: cleanMsg, issuedBy: req.user._id, createdAt: new Date() });
  await target.save();

  await Notification.create({
    owner: target._id,
    sender: req.user._id,
    type: 'moderation_warning',
    title: 'Community Guidelines Notice',
    message: cleanMsg,
    link: '/app/notifications',
  });

  await logAdminAudit({
    req,
    adminUser: req.user,
    action: 'ADMIN_USER_WARNED',
    resourceType: 'user',
    resourceId: String(target._id),
    reason: cleanMsg,
    outcome: 'success',
  });

  res.json({
    success: true,
    warningCount: target.warningCount,
    message: `Warning recorded and sent to @${target.username}.`,
  });
});

// ======================== ADMIN & ROLE MANAGEMENT (SUPER ADMIN) ========================

exports.listAdminsAndRoles = asyncHandler(async (req, res) => {
  await ensureDefaultRoles();
  const [admins, roles] = await Promise.all([
    User.find({ role: { $ne: 'user' } })
      .sort({ role: 1, createdAt: 1 })
      .select('name username email avatarUrl role accountStatus adminPermissionsOverride lastLoginAt createdAt'),
    AdminPermission.find({}).sort({ roleName: 1 }).lean(),
  ]);

  res.json({
    success: true,
    admins: admins.map((a) => a.toSafeJSON()),
    roles,
    allPermissions: ALL_PERMISSIONS,
  });
});

exports.createOrPromoteAdmin = asyncHandler(async (req, res) => {
  const { existingUserId, name, username, email, password, role = 'moderator', permissionsOverride } =
    req.body || {};

  if (!isAdminRole(role)) {
    throw new AppError('Role must be super_admin, admin, moderator, or support_admin.', 400);
  }

  let target;
  if (existingUserId) {
    target = await User.findById(existingUserId);
    if (!target) throw new AppError('Selected user not found.', 404);
    target.role = role;
    if (Array.isArray(permissionsOverride)) {
      target.adminPermissionsOverride = permissionsOverride;
    }
    target.isEmailVerified = true;
    await target.save();
  } else {
    const cleanEmail = String(email || '').toLowerCase().trim();
    const cleanUsername = String(username || '').toLowerCase().trim();
    if (!name || !cleanEmail || !cleanUsername || !password) {
      throw new AppError('Name, username, email, and strong password are required.', 400);
    }
    if (!isStrongAdminPassword(password)) {
      throw new AppError('Administrator password must be at least 10 chars with upper, lower, and a number.', 400);
    }
    const conflict = await User.exists({ $or: [{ email: cleanEmail }, { username: cleanUsername }] });
    if (conflict) {
      throw new AppError('An account with that email or username already exists.', 409);
    }
    target = await User.create({
      name: String(name).trim(),
      username: cleanUsername,
      email: cleanEmail,
      password,
      role,
      accountStatus: 'active',
      isEmailVerified: true,
      hasSeenOnboarding: true,
      adminPermissionsOverride: Array.isArray(permissionsOverride) ? permissionsOverride : undefined,
      authProviders: { local: { enabled: true, linkedAt: new Date() } },
    });
  }

  await logAdminAudit({
    req,
    adminUser: req.user,
    action: 'ADMIN_ACCOUNT_CREATED',
    resourceType: 'admin',
    resourceId: String(target._id),
    reason: `Assigned role ${role}`,
    outcome: 'success',
  });

  res.status(201).json({
    success: true,
    admin: target.toSafeJSON(),
    message: `Administrator role (${role}) assigned to @${target.username}.`,
  });
});

exports.updateAdminRole = asyncHandler(async (req, res) => {
  const { role, permissionsOverride, accountStatus } = req.body || {};
  const target = await User.findById(req.params.id);
  if (!target) throw new AppError('Administrator account not found.', 404);

  if (target.role === 'super_admin' && ((role && role !== 'super_admin') || (accountStatus && accountStatus !== 'active'))) {
    const activeSupers = await User.countDocuments({ role: 'super_admin', accountStatus: 'active' });
    if (activeSupers <= 1) {
      throw new AppError('Cannot demote or deactivate the last active Super Admin.', 400);
    }
    if (String(target._id) === String(req.user._id)) {
      throw new AppError('You cannot remove your own active Super Admin role.', 400);
    }
  }

  if (role !== undefined) {
    if (role !== 'user' && !isAdminRole(role)) {
      throw new AppError('Invalid role specified.', 400);
    }
    target.role = role;
  }
  if (permissionsOverride !== undefined) {
    target.adminPermissionsOverride = Array.isArray(permissionsOverride) ? permissionsOverride : undefined;
  }
  if (accountStatus && ['active', 'suspended', 'disabled'].includes(accountStatus)) {
    target.accountStatus = accountStatus;
  }

  await target.save();
  await logAdminAudit({
    req,
    adminUser: req.user,
    action: 'ADMIN_ROLE_UPDATED',
    resourceType: 'admin',
    resourceId: String(target._id),
    reason: `Updated role=${target.role}, status=${target.accountStatus}`,
    outcome: 'success',
  });

  res.json({
    success: true,
    admin: target.toSafeJSON(),
    message: 'Administrator role & permissions updated.',
  });
});

exports.revokeAdminRole = asyncHandler(async (req, res) => {
  const target = await User.findById(req.params.id);
  if (!target) throw new AppError('Administrator not found.', 404);

  if (String(target._id) === String(req.user._id)) {
    throw new AppError('You cannot revoke your own administrator access.', 400);
  }
  if (target.role === 'super_admin') {
    const activeSupers = await User.countDocuments({ role: 'super_admin', accountStatus: 'active' });
    if (activeSupers <= 1) {
      throw new AppError('Cannot revoke the last active Super Admin.', 400);
    }
  }

  target.role = 'user';
  target.adminPermissionsOverride = undefined;
  target.sessionVersion = (target.sessionVersion || 0) + 1;
  await target.save();

  await logAdminAudit({
    req,
    adminUser: req.user,
    action: 'ADMIN_ROLE_REVOKED',
    resourceType: 'admin',
    resourceId: String(target._id),
    reason: 'Administrator privileges revoked',
    outcome: 'success',
  });

  res.json({
    success: true,
    message: `Administrator privileges revoked for @${target.username}.`,
  });
});

exports.updateRolePermissions = asyncHandler(async (req, res) => {
  const { roleName } = req.params;
  const { permissions, description } = req.body || {};

  if (!['admin', 'moderator', 'support_admin'].includes(roleName)) {
    throw new AppError('Customizing Super Admin wildcard permissions is restricted.', 400);
  }
  if (!Array.isArray(permissions)) {
    throw new AppError('Permissions array is required.', 400);
  }

  const validSet = new Set(ALL_PERMISSIONS);
  const filtered = permissions.filter((p) => validSet.has(p));

  const updated = await AdminPermission.findOneAndUpdate(
    { roleName },
    {
      $set: {
        permissions: filtered,
        ...(description !== undefined ? { description: String(description).slice(0, 300) } : {}),
        updatedBy: req.user._id,
      },
    },
    { new: true }
  );

  await logAdminAudit({
    req,
    adminUser: req.user,
    action: 'ROLE_PERMISSIONS_UPDATED',
    resourceType: 'role',
    resourceId: roleName,
    reason: `Assigned ${filtered.length} permissions to ${roleName}`,
    outcome: 'success',
  });

  res.json({
    success: true,
    role: updated,
    message: `Permissions updated for ${roleName}.`,
  });
});
