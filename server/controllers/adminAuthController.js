const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const RefreshToken = require('../models/RefreshToken');
const AdminAuditLog = require('../models/AdminAuditLog');
const { AppError, asyncHandler } = require('../utils/errors');
const { isAdminRole, getEffectivePermissions, logAdminAudit } = require('../middleware/adminAuth');
const { verifyTotpCode } = require('../utils/totp');
const { uploadBuffer, deleteMedia } = require('../services/storageService');

function signAccessToken(user) {
  return jwt.sign(
    { id: user._id, sv: user.sessionVersion || 0, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
}

function signAdmin2FAToken(userId, rememberMe = false) {
  return jwt.sign(
    { id: userId, purpose: 'admin_2fa', rememberMe },
    process.env.JWT_SECRET,
    { expiresIn: '10m' }
  );
}

function hashToken(raw) {
  return crypto.createHash('sha256').update(String(raw)).digest('hex');
}

async function issueAdminSession(req, res, user, rememberMe = false) {
  const token = signAccessToken(user);
  const rawRefresh = crypto.randomBytes(40).toString('hex');
  const ttlMs = rememberMe ? 14 * 24 * 60 * 60 * 1000 : 12 * 60 * 60 * 1000;

  await RefreshToken.create({
    user: user._id,
    tokenHash: hashToken(rawRefresh),
    rememberMe: Boolean(rememberMe),
    userAgent: `ADMIN: ${req.headers['user-agent'] || ''}`.slice(0, 220),
    expiresAt: new Date(Date.now() + ttlMs),
  });

  const now = new Date();
  user.lastLoginAt = now;
  user.lastActiveAt = now;
  await User.updateOne({ _id: user._id }, { $set: { lastLoginAt: now, lastActiveAt: now } });

  const isProd = process.env.NODE_ENV === 'production';
  res.cookie('dearly_token', token, {
    httpOnly: true,
    sameSite: isProd ? 'none' : 'lax',
    secure: isProd,
    maxAge: ttlMs,
  });
  res.cookie('dearly_refresh', rawRefresh, {
    httpOnly: true,
    sameSite: isProd ? 'none' : 'lax',
    secure: isProd,
    maxAge: ttlMs,
  });

  return token;
}

exports.adminLogin = asyncHandler(async (req, res) => {
  const { login, identifier, email, password, rememberMe } = req.body || {};
  const rawLogin = String(login || identifier || email || '').toLowerCase().trim();

  if (!rawLogin || !password) {
    throw new AppError('Administrator email or username and password are required.', 400);
  }

  const user = await User.findOne({
    $or: [{ email: rawLogin }, { username: rawLogin }],
  }).select('+password +twoFactor.secret');

  if (!user || !user.password || !(await user.comparePassword(password))) {
    await logAdminAudit({
      req,
      adminUser: user || { username: rawLogin, role: 'unknown' },
      action: 'ADMIN_LOGIN_FAILED',
      resourceType: 'auth',
      reason: 'Invalid administrator credentials.',
      outcome: 'failure',
    });
    throw new AppError('Invalid administrator credentials.', 401);
  }

  if (!isAdminRole(user.role)) {
    await logAdminAudit({
      req,
      adminUser: user,
      action: 'ADMIN_LOGIN_DENIED',
      resourceType: 'auth',
      resourceId: String(user._id),
      reason: 'Ordinary user attempted to sign in via Admin Portal.',
      outcome: 'denied',
    });
    throw new AppError('Access denied. This portal is restricted to authorised administrators.', 403);
  }

  if (user.accountStatus === 'suspended' || user.accountStatus === 'disabled') {
    await logAdminAudit({
      req,
      adminUser: user,
      action: 'ADMIN_LOGIN_BLOCKED',
      resourceType: 'auth',
      resourceId: String(user._id),
      reason: `Administrator account status is ${user.accountStatus}.`,
      outcome: 'denied',
    });
    throw new AppError(`Administrator account is ${user.accountStatus}.`, 403);
  }

  if (!user.isEmailVerified) {
    throw new AppError('Administrator email must be verified before signing in.', 403);
  }

  if (user.twoFactor?.enabled) {
    return res.json({
      success: true,
      requiresTwoFactor: true,
      tempToken: signAdmin2FAToken(user._id, Boolean(rememberMe)),
      message: 'Enter your 6-digit authenticator code to access the Admin Dashboard.',
    });
  }

  const token = await issueAdminSession(req, res, user, Boolean(rememberMe));
  const permissions = await getEffectivePermissions(user);

  await logAdminAudit({
    req,
    adminUser: user,
    action: 'ADMIN_LOGIN_SUCCESS',
    resourceType: 'auth',
    resourceId: String(user._id),
    outcome: 'success',
  });

  res.json({
    success: true,
    token,
    user: user.toSafeJSON(),
    permissions,
  });
});

exports.adminVerifyTwoFactor = asyncHandler(async (req, res) => {
  const { tempToken, code } = req.body || {};
  if (!tempToken || !code) {
    throw new AppError('Verification token and 6-digit code are required.', 400);
  }

  let decoded;
  try {
    decoded = jwt.verify(tempToken, process.env.JWT_SECRET);
  } catch {
    throw new AppError('Two-factor session expired. Please sign in again.', 401);
  }

  if (decoded.purpose !== 'admin_2fa') {
    throw new AppError('Invalid two-factor token.', 401);
  }

  const user = await User.findById(decoded.id).select('+password +twoFactor.secret');
  if (!user || !isAdminRole(user.role) || user.accountStatus !== 'active') {
    throw new AppError('Administrator access denied.', 403);
  }
  if (!user.twoFactor?.enabled || !verifyTotpCode(user.twoFactor.secret, code)) {
    await logAdminAudit({
      req,
      adminUser: user,
      action: 'ADMIN_2FA_FAILED',
      resourceType: 'auth',
      resourceId: String(user._id),
      outcome: 'failure',
    });
    throw new AppError('Invalid authenticator code.', 401);
  }

  const token = await issueAdminSession(req, res, user, Boolean(decoded.rememberMe));
  const permissions = await getEffectivePermissions(user);

  await logAdminAudit({
    req,
    adminUser: user,
    action: 'ADMIN_LOGIN_SUCCESS',
    resourceType: 'auth',
    resourceId: String(user._id),
    metadata: { via2FA: true },
    outcome: 'success',
  });

  res.json({
    success: true,
    token,
    user: user.toSafeJSON(),
    permissions,
  });
});

exports.adminLogout = asyncHandler(async (req, res) => {
  const rawRefresh = req.cookies?.dearly_refresh;
  if (rawRefresh) {
    await RefreshToken.updateOne(
      { tokenHash: hashToken(rawRefresh) },
      { $set: { revokedAt: new Date() } }
    ).catch(() => null);
  }

  await logAdminAudit({
    req,
    adminUser: req.user,
    action: 'ADMIN_LOGOUT',
    resourceType: 'auth',
    resourceId: String(req.user._id),
    outcome: 'success',
  });

  const isProd = process.env.NODE_ENV === 'production';
  res.clearCookie('dearly_token', { httpOnly: true, sameSite: isProd ? 'none' : 'lax', secure: isProd });
  res.clearCookie('dearly_refresh', { httpOnly: true, sameSite: isProd ? 'none' : 'lax', secure: isProd });
  res.json({ success: true, message: 'Signed out of Dearly Admin Studio.' });
});

exports.adminMe = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).select('+password');
  const [recentLoginLogs, activeSessions] = await Promise.all([
    AdminAuditLog.find({
      adminId: req.user._id,
      action: { $in: ['ADMIN_LOGIN_SUCCESS', 'ADMIN_LOGIN_FAILED', 'ADMIN_LOGOUT'] },
    })
      .sort({ timestamp: -1 })
      .limit(12)
      .lean(),
    RefreshToken.find({
      user: req.user._id,
      revokedAt: null,
      expiresAt: { $gt: new Date() },
    })
      .sort({ createdAt: -1 })
      .select('userAgent createdAt expiresAt rememberMe')
      .lean(),
  ]);

  res.json({
    success: true,
    user: user.toSafeJSON(),
    permissions: req.adminPermissions || [],
    recentLoginLogs,
    activeSessions,
  });
});

exports.adminUpdateProfile = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).select('+password');
  const { name, username, adminDashboardTheme } = req.body || {};

  if (name !== undefined && String(name).trim()) {
    user.name = String(name).trim().slice(0, 80);
  }
  if (username !== undefined) {
    const clean = String(username).toLowerCase().trim();
    if (!/^[a-z0-9_.-]{3,30}$/.test(clean)) {
      throw new AppError('Username must be 3-30 characters.', 400);
    }
    const exists = await User.exists({ username: clean, _id: { $ne: user._id } });
    if (exists) throw new AppError('Username is already in use.', 409);
    user.username = clean;
  }
  if (adminDashboardTheme && ['light', 'dark'].includes(adminDashboardTheme)) {
    user.adminDashboardTheme = adminDashboardTheme;
  }

  if (req.file) {
    if (user.avatarPublicId) {
      await deleteMedia(user.avatarPublicId).catch(() => null);
    }
    const uploaded = await uploadBuffer(req.file, 'dearly/avatars');
    user.avatarUrl = uploaded.url;
    user.avatarPublicId = uploaded.publicId;
  }

  await user.save();
  await logAdminAudit({
    req,
    adminUser: req.user,
    action: 'ADMIN_PROFILE_UPDATED',
    resourceType: 'admin',
    resourceId: String(user._id),
    outcome: 'success',
  });

  res.json({
    success: true,
    user: user.toSafeJSON(),
    message: 'Administrator profile updated.',
  });
});

exports.adminChangePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body || {};
  if (!currentPassword || !newPassword) {
    throw new AppError('Current password and new password are required.', 400);
  }
  if (
    String(newPassword).length < 8 ||
    !/[A-Z]/.test(newPassword) ||
    !/[a-z]/.test(newPassword) ||
    !/[0-9]/.test(newPassword)
  ) {
    throw new AppError('New administrator password must be at least 8 characters with uppercase, lowercase, and numbers.', 400);
  }

  const user = await User.findById(req.user._id).select('+password');
  if (!user.password || !(await user.comparePassword(currentPassword))) {
    throw new AppError('Current password is incorrect.', 401);
  }

  user.password = newPassword;
  user.sessionVersion = (user.sessionVersion || 0) + 1;
  await user.save();

  const token = await issueAdminSession(req, res, user, false);
  await logAdminAudit({
    req,
    adminUser: user,
    action: 'ADMIN_PASSWORD_CHANGED',
    resourceType: 'admin',
    resourceId: String(user._id),
    outcome: 'success',
  });

  res.json({
    success: true,
    token,
    message: 'Administrator password updated safely.',
  });
});
