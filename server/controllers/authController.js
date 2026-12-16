const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { OAuth2Client } = require('google-auth-library');
const User = require('../models/User');
const RefreshToken = require('../models/RefreshToken');
const Verification = require('../models/Verification');
const JournalEntry = require('../models/JournalEntry');
const Memory = require('../models/Memory');
const Album = require('../models/Album');
const Book = require('../models/Book');
const MediaItem = require('../models/MediaItem');
const Milestone = require('../models/Milestone');
const FutureLetter = require('../models/FutureLetter');
const Timeline = require('../models/Timeline');
const TimelineItem = require('../models/TimelineItem');
const MonthlyRecap = require('../models/MonthlyRecap');
const YearlyRecap = require('../models/YearlyRecap');
const Yearbook = require('../models/Yearbook');
const Notification = require('../models/Notification');
const VoiceNote = require('../models/VoiceNote');
const { getSettingsMap } = require('../models/SystemSetting');
const { AppError, asyncHandler } = require('../utils/errors');
const { validateEmailDeliverability } = require('../utils/emailDomainCheck');
const { verifySmtpConnection } = require('../config/mailer');
const { sendVerificationEmail, sendPasswordResetEmail } = require('../services/emailService');
const { uploadBuffer, deleteMedia } = require('../services/storageService');
const { generateTotpSecret, verifyTotpCode, buildOtpAuthUrl } = require('../utils/totp');

const RESERVED_USERNAMES = new Set([
  'admin',
  'administrator',
  'support',
  'dearly',
  'root',
  'api',
  'system',
  'moderator',
  'help',
  'security',
  'null',
  'undefined',
  'me',
  'profile',
  'settings',
]);

const VERIFY_RESEND_COOLDOWN_MS = 60 * 1000;
const VERIFY_MAX_RESENDS = 5;
const VERIFY_CODE_TTL_MS = 10 * 60 * 1000;

let googleClient = null;
function getGoogleClient() {
  if (!googleClient && process.env.GOOGLE_CLIENT_ID) {
    googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);
  }
  return googleClient;
}

function isValidUsername(raw = '') {
  const clean = String(raw || '').toLowerCase().trim();
  if (!/^[a-z0-9_.-]{3,30}$/.test(clean)) return false;
  if (RESERVED_USERNAMES.has(clean)) return false;
  return true;
}

async function verifyGoogleIdToken(credential) {
  const expectedClientId = process.env.GOOGLE_CLIENT_ID;
  if (!expectedClientId) {
    throw new AppError('Google sign-in is temporarily unavailable.', 503);
  }

  let payload = null;
  const looksLikeJwt = typeof credential === 'string' && credential.split('.').length === 3;

  if (looksLikeJwt) {
    try {
      const client = getGoogleClient();
      const ticket = await client.verifyIdToken({
        idToken: credential,
        audience: expectedClientId,
      });
      payload = ticket.getPayload();
    } catch {
      throw new AppError('Unable to verify your Google account.', 401);
    }
  } else if (process.env.NODE_ENV === 'test') {
    const googleRes = await fetch(
      `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`
    );
    if (!googleRes.ok) {
      throw new AppError('Unable to verify your Google account.', 401);
    }
    payload = await googleRes.json();
  } else {
    throw new AppError('Unable to verify your Google account.', 401);
  }

  if (!payload || payload.aud !== expectedClientId) {
    throw new AppError('Unable to verify your Google account.', 401);
  }
  if (
    payload.iss &&
    payload.iss !== 'accounts.google.com' &&
    payload.iss !== 'https://accounts.google.com'
  ) {
    throw new AppError('Unable to verify your Google account.', 401);
  }
  if (payload.exp && Number(payload.exp) * 1000 < Date.now()) {
    throw new AppError('Your Google sign-in session expired. Please try again.', 401);
  }
  const emailVerified = payload.email_verified === true || payload.email_verified === 'true';
  if (!emailVerified || !payload.email || !payload.sub) {
    throw new AppError('Your Google account email must be verified.', 401);
  }
  return payload;
}

function signAccessToken(userId, sessionVersion = 0) {
  return jwt.sign({ id: userId, sv: sessionVersion }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });
}

function signTemp2FAToken(userId, rememberMe = false) {
  return jwt.sign({ id: userId, purpose: '2fa', rememberMe }, process.env.JWT_SECRET, {
    expiresIn: '10m',
  });
}

function hashToken(rawToken) {
  return crypto.createHash('sha256').update(String(rawToken)).digest('hex');
}

function generateSixDigitCode() {
  return String(crypto.randomInt(100000, 999999));
}

function isStrongPassword(password = '') {
  return (
    typeof password === 'string' &&
    password.length >= 8 &&
    /[A-Za-z]/.test(password) &&
    /[0-9]/.test(password)
  );
}

function setAuthCookies(res, accessToken, refreshTokenRaw, rememberMe = false) {
  const isProd = process.env.NODE_ENV === 'production';
  res.cookie('dearly_token', accessToken, {
    httpOnly: true,
    sameSite: isProd ? 'none' : 'lax',
    secure: isProd,
    maxAge: rememberMe ? 30 * 24 * 60 * 60 * 1000 : 7 * 24 * 60 * 60 * 1000,
  });

  if (refreshTokenRaw) {
    res.cookie('dearly_refresh', refreshTokenRaw, {
      httpOnly: true,
      sameSite: isProd ? 'none' : 'lax',
      secure: isProd,
      maxAge: rememberMe ? 30 * 24 * 60 * 60 * 1000 : 24 * 60 * 60 * 1000,
    });
  }
}

async function issueSession(req, res, user, rememberMe = false) {
  const token = signAccessToken(user._id, user.sessionVersion || 0);
  const rawRefresh = crypto.randomBytes(40).toString('hex');
  const ttlMs = rememberMe ? 30 * 24 * 60 * 60 * 1000 : 24 * 60 * 60 * 1000;

  await RefreshToken.create({
    user: user._id,
    tokenHash: hashToken(rawRefresh),
    rememberMe: Boolean(rememberMe),
    userAgent: req.headers['user-agent'] || '',
    expiresAt: new Date(Date.now() + ttlMs),
  });

  const now = new Date();
  user.lastLoginAt = now;
  user.lastActiveAt = now;
  await User.updateOne({ _id: user._id }, { $set: { lastLoginAt: now, lastActiveAt: now } });

  setAuthCookies(res, token, rawRefresh, rememberMe);
  return { token, refreshToken: rawRefresh };
}

async function generateUniqueUsername(baseName) {
  const clean = (baseName || 'dearly_user')
    .toLowerCase()
    .replace(/[^a-z0-9_.-]/g, '_')
    .replace(/_{2,}/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 22);
  const seedBase = clean.length >= 3 ? clean : `dearly_${clean || 'user'}`;
  let candidate = seedBase;
  let counter = 1;
  while (await User.exists({ username: candidate })) {
    candidate = `${seedBase.slice(0, 22)}_${counter}`;
    counter += 1;
  }
  return candidate;
}

exports.checkUsernameAvailability = asyncHandler(async (req, res) => {
  const raw = String(req.query.username || '').toLowerCase().trim();
  if (!isValidUsername(raw)) {
    return res.json({
      success: true,
      available: false,
      message: RESERVED_USERNAMES.has(raw)
        ? 'That username is reserved.'
        : 'Username must be 3-30 characters (letters, numbers, _, ., -).',
    });
  }
  const existing = await User.exists({ username: raw });
  res.json({
    success: true,
    available: !existing,
    message: existing ? 'This username is already taken.' : 'Username is available ♡',
  });
});

exports.getEmailHealth = asyncHandler(async (req, res) => {
  const status = await verifySmtpConnection();
  res.json({
    success: true,
    ...status,
  });
});

exports.register = asyncHandler(async (req, res) => {
  throw new AppError(
    'New user registration uses Google Sign-In only. Existing members can sign in on the Login page and connect Google in Account Settings.',
    403
  );
  // Legacy flow disabled for new accounts; existing accounts continue using /api/auth/login & /api/auth/link-google.
  const sysSettings = await getSettingsMap();
  if (sysSettings.registrationEnabled === false) {
    throw new AppError('New account registrations are temporarily paused. Please check back later.', 403);
  }
  const { name, username, email, password, confirmPassword, birthday, termsAccepted } = req.body;

  if (confirmPassword !== undefined && password !== confirmPassword) {
    throw new AppError('Passwords do not match.', 400);
  }
  if (!isStrongPassword(password)) {
    throw new AppError('Your password does not meet the requirements (8+ characters with letters and numbers).', 400);
  }
  if (termsAccepted === false || termsAccepted === 'false') {
    throw new AppError('Please accept the Terms and Conditions.', 400);
  }

  const normalizedEmail = String(email || '').toLowerCase().trim();
  const normalizedUsername = String(username || '').toLowerCase().trim();

  if (!isValidUsername(normalizedUsername)) {
    throw new AppError('Please choose a valid, non-reserved username (3-30 characters).', 400);
  }

  const deliverability = await validateEmailDeliverability(normalizedEmail);
  if (!deliverability.valid) {
    throw new AppError(deliverability.message, 400);
  }

  const existingEmail = await User.findOne({ email: normalizedEmail }).select('+password');
  if (existingEmail && existingEmail.isEmailVerified) {
    throw new AppError('This email address is already registered.', 409);
  }

  const usernameOwnerQuery = existingEmail
    ? { username: normalizedUsername, _id: { $ne: existingEmail._id } }
    : { username: normalizedUsername };
  const existingUsername = await User.findOne(usernameOwnerQuery);
  if (existingUsername) {
    throw new AppError('This username is already taken.', 409);
  }

  let avatarUrl = existingEmail?.avatarUrl || '';
  let avatarPublicId = existingEmail?.avatarPublicId || '';
  if (req.file) {
    const uploaded = await uploadBuffer(req.file, 'dearly/avatars');
    avatarUrl = uploaded.url;
    avatarPublicId = uploaded.publicId;
  }

  const emailVerificationRequired = sysSettings.emailVerificationRequired !== false;
  const rawVerifyToken = crypto.randomBytes(32).toString('hex');
  const verificationCode = generateSixDigitCode();
  const expiresAt = new Date(Date.now() + VERIFY_CODE_TTL_MS);

  let user = existingEmail;
  const isRetryUnverified = Boolean(existingEmail && !existingEmail.isEmailVerified);

  if (isRetryUnverified) {
    const latestPending = await Verification.findOne({
      email: normalizedEmail,
      verifiedAt: null,
    }).sort({ createdAt: -1 });
    if (
      latestPending &&
      Date.now() - new Date(latestPending.lastSentAt).getTime() < VERIFY_RESEND_COOLDOWN_MS
    ) {
      throw new AppError('Too many requests. Please wait before requesting another code.', 429);
    }

    user.name = name;
    user.username = normalizedUsername;
    user.password = password;
    user.birthday = birthday ? new Date(birthday) : null;
    user.avatarUrl = avatarUrl;
    user.avatarPublicId = avatarPublicId;
    user.termsAcceptedAt = new Date();
    if (emailVerificationRequired) {
      user.emailVerificationToken = hashToken(rawVerifyToken);
      user.emailVerificationCodeHash = hashToken(verificationCode);
      user.emailVerificationExpires = expiresAt;
    } else {
      user.isEmailVerified = true;
    }
    await user.save();
  } else {
    user = await User.create({
      name,
      username: normalizedUsername,
      email: normalizedEmail,
      password,
      role: 'user',
      bio: '',
      birthday: birthday ? new Date(birthday) : null,
      avatarUrl,
      avatarPublicId,
      isEmailVerified: !emailVerificationRequired,
      termsAcceptedAt: new Date(),
      authProviders: {
        local: { enabled: true, linkedAt: new Date() },
      },
      ...(emailVerificationRequired
        ? {
            emailVerificationToken: hashToken(rawVerifyToken),
            emailVerificationCodeHash: hashToken(verificationCode),
            emailVerificationExpires: expiresAt,
          }
        : {}),
    });
  }

  if (!emailVerificationRequired) {
    const { token } = await issueSession(req, res, user, true);
    return res.status(201).json({
      success: true,
      requiresVerification: false,
      token,
      user: user.toSafeJSON(),
      message: 'Your Dearly sanctuary has been created ♡',
    });
  }

  await Verification.updateMany(
    { email: normalizedEmail, verifiedAt: null, invalidatedAt: null },
    { $set: { invalidatedAt: new Date() } }
  );

  const verificationDoc = await Verification.create({
    user: user._id,
    email: normalizedEmail,
    purpose: 'register',
    tokenHash: hashToken(rawVerifyToken),
    codeHash: hashToken(verificationCode),
    expiresAt,
    attempts: 0,
    resendCount: 1,
    lastSentAt: new Date(),
  });

  try {
    await sendVerificationEmail(user, rawVerifyToken, verificationCode);
  } catch (err) {
    await Verification.deleteOne({ _id: verificationDoc._id });
    if (!isRetryUnverified) {
      await User.deleteOne({ _id: user._id, isEmailVerified: false });
    }
    throw err;
  }

  res.status(201).json({
    success: true,
    requiresVerification: true,
    email: user.email,
    message: 'Verification email sent! Please check your inbox.',
    ...(process.env.NODE_ENV === 'test' ? { verificationCode, verificationToken: rawVerifyToken } : {}),
  });
});

/**
 * Option 2: Email-first sign up step 1 — checks deliverability, creates pending user, sends code/link.
 */
exports.startEmailSignup = asyncHandler(async (req, res) => {
  throw new AppError(
    'New user registration uses Google Sign-In only. Existing members can sign in on the Login page and connect Google in Account Settings.',
    403
  );
  const sysSettings = await getSettingsMap();
  if (sysSettings.registrationEnabled === false) {
    throw new AppError('New account registrations are temporarily paused. Please check back later.', 403);
  }
  const { email, name } = req.body;
  const normalizedEmail = (email || '').toLowerCase().trim();

  const deliverability = await validateEmailDeliverability(normalizedEmail);
  if (!deliverability.valid) {
    throw new AppError(deliverability.message, 400);
  }

  let user = await User.findOne({ email: normalizedEmail }).select('+password');
  if (user && user.isEmailVerified) {
    throw new AppError('This email address is already registered.', 409);
  }

  const latestVerification = await Verification.findOne({
    email: normalizedEmail,
    verifiedAt: null,
  }).sort({ createdAt: -1 });

  if (latestVerification && Date.now() - new Date(latestVerification.lastSentAt).getTime() < VERIFY_RESEND_COOLDOWN_MS) {
    throw new AppError('Too many requests. Please wait before requesting another code.', 429);
  }
  if (latestVerification && latestVerification.resendCount >= VERIFY_MAX_RESENDS) {
    throw new AppError('Too many requests. Please wait before requesting another code.', 429);
  }

  const rawVerifyToken = crypto.randomBytes(32).toString('hex');
  const verificationCode = generateSixDigitCode();
  const expiresAt = new Date(Date.now() + VERIFY_CODE_TTL_MS);
  let isNewPendingUser = false;

  if (!user) {
    isNewPendingUser = true;
    const fallbackName = (name || normalizedEmail.split('@')[0]).trim();
    const generatedUsername = await generateUniqueUsername(fallbackName);
    user = await User.create({
      name: fallbackName,
      username: generatedUsername,
      email: normalizedEmail,
      role: 'user',
      bio: '',
      isEmailVerified: false,
      authProviders: { local: { enabled: false } },
      emailVerificationToken: hashToken(rawVerifyToken),
      emailVerificationCodeHash: hashToken(verificationCode),
      emailVerificationExpires: expiresAt,
    });
  } else {
    user.emailVerificationToken = hashToken(rawVerifyToken);
    user.emailVerificationCodeHash = hashToken(verificationCode);
    user.emailVerificationExpires = expiresAt;
    await user.save({ validateBeforeSave: false });
  }

  await Verification.updateMany(
    { email: normalizedEmail, verifiedAt: null, invalidatedAt: null },
    { $set: { invalidatedAt: new Date() } }
  );

  const verificationDoc = await Verification.create({
    user: user._id,
    email: normalizedEmail,
    purpose: 'email_signup',
    tokenHash: hashToken(rawVerifyToken),
    codeHash: hashToken(verificationCode),
    expiresAt,
    attempts: 0,
    resendCount: latestVerification ? latestVerification.resendCount + 1 : 1,
    lastSentAt: new Date(),
  });

  try {
    await sendVerificationEmail(user, rawVerifyToken, verificationCode);
  } catch (err) {
    await Verification.deleteOne({ _id: verificationDoc._id });
    if (isNewPendingUser) {
      await User.deleteOne({ _id: user._id, isEmailVerified: false });
    }
    throw err;
  }

  res.json({
    success: true,
    requiresVerification: true,
    email: normalizedEmail,
    message: 'Verification email sent! Please check your inbox.',
    ...(process.env.NODE_ENV === 'test' ? { verificationCode, verificationToken: rawVerifyToken } : {}),
  });
});

/**
 * Option 2: Email-first sign up step 2 — verify code/token, set password, activate account.
 */
exports.completeEmailSignup = asyncHandler(async (req, res) => {
  throw new AppError(
    'New user registration uses Google Sign-In only. Existing members can sign in on the Login page.',
    403
  );
  const { email, code, token: verifyToken, password, confirmPassword, name } = req.body;

  if (confirmPassword !== undefined && password !== confirmPassword) {
    throw new AppError('Passwords do not match.', 400);
  }
  if (!isStrongPassword(password)) {
    throw new AppError('Password must be at least 8 characters and include letters and numbers.', 400);
  }

  let verification = null;
  if (verifyToken) {
    verification = await Verification.findOne({
      tokenHash: hashToken(verifyToken),
      verifiedAt: null,
      invalidatedAt: null,
    });
  } else if (email && code) {
    const normalizedEmail = email.toLowerCase().trim();
    verification = await Verification.findOne({
      email: normalizedEmail,
      verifiedAt: null,
      invalidatedAt: null,
    }).sort({ createdAt: -1 });
    if (verification) {
      if (verification.attempts >= verification.maxAttempts) {
        throw new AppError('Too many verification attempts. Please request a new code.', 429);
      }
      if (verification.codeHash !== hashToken(String(code).trim())) {
        verification.attempts += 1;
        await verification.save();
        throw new AppError('Incorrect verification code. Please try again.', 400);
      }
    }
  } else {
    throw new AppError('Email and verification code (or link token) are required.', 400);
  }

  if (!verification) {
    throw new AppError('Incorrect verification code. Please try again.', 400);
  }
  if (verification.expiresAt <= new Date()) {
    throw new AppError('Your verification code has expired. Please request a new one.', 400);
  }

  const user = await User.findById(verification.user).select('+password');
  if (!user) {
    throw new AppError('Account no longer exists.', 404);
  }

  if (name && name.trim()) user.name = name.trim();
  user.password = password;
  user.isEmailVerified = true;
  user.termsAcceptedAt = new Date();
  user.authProviders = {
    ...(user.authProviders?.toObject ? user.authProviders.toObject() : user.authProviders || {}),
    local: { enabled: true, linkedAt: new Date() },
  };
  user.emailVerificationToken = undefined;
  user.emailVerificationCodeHash = undefined;
  user.emailVerificationExpires = undefined;
  await user.save();

  verification.verifiedAt = new Date();
  await verification.save();

  await Notification.create({
    owner: user._id,
    type: 'account',
    title: 'Your email has been verified successfully ♡',
    message: 'Welcome to Dearly! Your email account has been verified and activated.',
    link: '/app',
  });

  const { token } = await issueSession(req, res, user, true);
  res.json({
    success: true,
    message: 'Your email has been verified successfully.',
    token,
    user: user.toSafeJSON(),
  });
});

exports.resendVerification = asyncHandler(async (req, res) => {
  const normalizedEmail = String(req.body.email || '').toLowerCase().trim();
  if (!normalizedEmail) {
    throw new AppError('Please provide your email address.', 400);
  }

  const deliverability = await validateEmailDeliverability(normalizedEmail);
  if (!deliverability.valid) {
    throw new AppError(deliverability.message, 400);
  }

  const user = await User.findOne({ email: normalizedEmail });
  if (!user) {
    throw new AppError('No pending registration found for that email address.', 404);
  }
  if (user.isEmailVerified) {
    throw new AppError('Your email address is already verified. Please sign in.', 400);
  }

  const latest = await Verification.findOne({ email: normalizedEmail, verifiedAt: null }).sort({ createdAt: -1 });
  if (latest && Date.now() - new Date(latest.lastSentAt).getTime() < VERIFY_RESEND_COOLDOWN_MS) {
    throw new AppError('Too many requests. Please wait before requesting another code.', 429);
  }
  if (latest && latest.resendCount >= VERIFY_MAX_RESENDS) {
    throw new AppError('Too many requests. Please wait before requesting another code.', 429);
  }

  const rawVerifyToken = crypto.randomBytes(32).toString('hex');
  const verificationCode = generateSixDigitCode();
  const expiresAt = new Date(Date.now() + VERIFY_CODE_TTL_MS);

  user.emailVerificationToken = hashToken(rawVerifyToken);
  user.emailVerificationCodeHash = hashToken(verificationCode);
  user.emailVerificationExpires = expiresAt;
  await user.save({ validateBeforeSave: false });

  await Verification.updateMany(
    { email: normalizedEmail, verifiedAt: null, invalidatedAt: null },
    { $set: { invalidatedAt: new Date() } }
  );

  const verificationDoc = await Verification.create({
    user: user._id,
    email: normalizedEmail,
    purpose: 'verify_email',
    tokenHash: hashToken(rawVerifyToken),
    codeHash: hashToken(verificationCode),
    expiresAt,
    attempts: 0,
    resendCount: latest ? latest.resendCount + 1 : 1,
    lastSentAt: new Date(),
  });

  try {
    await sendVerificationEmail(user, rawVerifyToken, verificationCode);
  } catch (err) {
    await Verification.deleteOne({ _id: verificationDoc._id });
    throw err;
  }

  res.json({
    success: true,
    message: 'Verification email sent! Please check your inbox.',
    ...(process.env.NODE_ENV === 'test' ? { verificationCode, verificationToken: rawVerifyToken } : {}),
  });
});

exports.getGoogleConfig = asyncHandler(async (req, res) => {
  const clientId = process.env.GOOGLE_CLIENT_ID || '';
  res.json({
    success: true,
    enabled: Boolean(clientId),
    clientId,
  });
});

/**
 * Option 1: Continue with Google — verifies Google ID token claims (aud, iss, exp, email_verified).
 * Never silently merges accounts purely because email strings match.
 */
exports.googleAuth = asyncHandler(async (req, res) => {
  const { credential } = req.body;
  if (!credential) {
    throw new AppError('Google credential token is required.', 400);
  }

  const payload = await verifyGoogleIdToken(credential);
  const googleId = String(payload.sub);
  const googleEmail = String(payload.email).toLowerCase().trim();

  // 1. Existing user already linked by Google ID
  let user = await User.findOne({ 'authProviders.google.id': googleId }).select('+password +twoFactor.secret');

  // 2. Never silently merge by email string alone — prevent account takeover or duplicate merge!
  if (!user) {
    const emailUser = await User.findOne({ email: googleEmail });
    if (emailUser) {
      throw new AppError(
        'An account with this email already exists. Please sign in with your password first and link your Google Account securely in Account Settings.',
        409
      );
    }
  }

  // 3. Create new user linked to Google (empty bio by default + one-time Lumi personality)
  let isNewUser = false;
  if (!user) {
    isNewUser = true;
    const generatedUsername = await generateUniqueUsername(payload.name || googleEmail.split('@')[0]);
    const lumiPersonalities = ['Sweetheart', 'Playful', 'Calm', 'Curious', 'Elegant'];
    const initialPersonality = lumiPersonalities[crypto.randomInt(0, lumiPersonalities.length)];
    user = await User.create({
      name: payload.name || 'Dearly Member',
      username: generatedUsername,
      email: googleEmail,
      bio: '',
      avatarUrl: payload.picture || '',
      isEmailVerified: true,
      termsAcceptedAt: new Date(),
      preferences: {
        lumi: {
          personality: initialPersonality,
          randomExpressionsEnabled: true,
          idleAnimationsEnabled: true,
          reducedMotion: false,
          soundEnabled: false,
        },
      },
      authProviders: {
        google: { id: googleId, email: googleEmail, linkedAt: new Date() },
        local: { enabled: false },
      },
    });

    await Notification.create({
      owner: user._id,
      type: 'account',
      title: 'Welcome to Your Dearly Sanctuary ♡',
      message: 'Signed in with Google. You can also set a password anytime in Account Settings.',
      link: '/app/settings',
    });

    const LumiCompanionPreference = require('../models/LumiCompanionPreference');
    await LumiCompanionPreference.create({
      user: user._id,
      personality: initialPersonality,
      randomExpressionsEnabled: true,
      idleAnimationsEnabled: true,
      reducedMotion: false,
      soundEnabled: false,
    }).catch(() => null);
  }

  if (user.accountStatus === 'suspended') {
    throw new AppError('This account has been suspended.', 403);
  }
  if (user.accountStatus === 'disabled') {
    throw new AppError('This account has been disabled.', 403);
  }

  if (user.twoFactor?.enabled) {
    return res.json({
      success: true,
      requiresTwoFactor: true,
      tempToken: signTemp2FAToken(user._id, true),
      message: 'Please enter your 2FA authenticator code to finish signing in.',
    });
  }

  const { token } = await issueSession(req, res, user, true);
  return res.json({
    success: true,
    isNewUser,
    token,
    user: user.toSafeJSON(),
  });
});

/**
 * Login supporting Email OR Username (Dearly Account) + Remember Me + 2FA challenge.
 * Blocks unverified local accounts until email verification completes.
 */
exports.login = asyncHandler(async (req, res) => {
  const { identifier, email, password, rememberMe = false } = req.body;
  const rawLogin = (identifier || email || '').toLowerCase().trim();

  if (!rawLogin || !password) {
    throw new AppError('Email or username and password are required.', 400);
  }

  const user = await User.findOne({
    $or: [{ email: rawLogin }, { username: rawLogin }],
  }).select('+password +twoFactor.secret');

  if (!user) {
    throw new AppError('Invalid credentials.', 401);
  }
  if (!user.password) {
    throw new AppError('This account uses Google Sign-In. Please continue with Google or link a password first.', 401);
  }
  if (!(await user.comparePassword(password))) {
    throw new AppError('Invalid credentials.', 401);
  }
  if (user.accountStatus === 'suspended') {
    throw new AppError('This account has been suspended.', 403);
  }
  if (user.accountStatus === 'disabled') {
    throw new AppError('This account has been disabled.', 403);
  }
  if (!user.isEmailVerified) {
    return res.status(403).json({
      success: false,
      requiresVerification: true,
      email: user.email,
      message: 'Please verify your email address before signing in. Please check your inbox or spam folder.',
    });
  }

  if (user.twoFactor?.enabled) {
    return res.json({
      success: true,
      requiresTwoFactor: true,
      tempToken: signTemp2FAToken(user._id, Boolean(rememberMe)),
      message: 'Two-factor authentication code required.',
    });
  }

  const { token } = await issueSession(req, res, user, Boolean(rememberMe));
  res.json({
    success: true,
    token,
    user: user.toSafeJSON(),
  });
});

exports.verifyTwoFactorLogin = asyncHandler(async (req, res) => {
  const { tempToken, code } = req.body;
  if (!tempToken || !code) {
    throw new AppError('Verification token and 6-digit code are required.', 400);
  }

  let decoded;
  try {
    decoded = jwt.verify(tempToken, process.env.JWT_SECRET);
  } catch {
    throw new AppError('Two-factor session expired. Please sign in again.', 401);
  }

  if (decoded.purpose !== '2fa') {
    throw new AppError('Invalid two-factor token.', 401);
  }

  const user = await User.findById(decoded.id).select('+password +twoFactor.secret');
  if (!user || !user.twoFactor?.enabled || !verifyTotpCode(user.twoFactor.secret, code)) {
    throw new AppError('Invalid two-factor authentication code.', 401);
  }

  const { token } = await issueSession(req, res, user, Boolean(decoded.rememberMe));
  res.json({
    success: true,
    token,
    user: user.toSafeJSON(),
  });
});

exports.refreshSession = asyncHandler(async (req, res) => {
  const rawRefresh = req.cookies?.dearly_refresh || req.body?.refreshToken;
  if (!rawRefresh) {
    throw new AppError('Refresh token missing.', 401);
  }

  const existing = await RefreshToken.findOne({
    tokenHash: hashToken(rawRefresh),
    revokedAt: null,
    expiresAt: { $gt: new Date() },
  });

  if (!existing) {
    throw new AppError('Session expired. Please sign in again.', 401);
  }

  const user = await User.findById(existing.user);
  if (!user) {
    throw new AppError('Account no longer exists.', 401);
  }

  // Rotate refresh token
  existing.revokedAt = new Date();
  await existing.save();

  const { token } = await issueSession(req, res, user, existing.rememberMe);
  res.json({
    success: true,
    token,
    user: user.toSafeJSON(),
  });
});

exports.logout = asyncHandler(async (req, res) => {
  const rawRefresh = req.cookies?.dearly_refresh;
  if (rawRefresh) {
    await RefreshToken.updateOne(
      { tokenHash: hashToken(rawRefresh) },
      { $set: { revokedAt: new Date() } }
    ).catch(() => null);
  }

  const isProd = process.env.NODE_ENV === 'production';
  res.clearCookie('dearly_token', {
    httpOnly: true,
    sameSite: isProd ? 'none' : 'lax',
    secure: isProd,
  });
  res.clearCookie('dearly_refresh', {
    httpOnly: true,
    sameSite: isProd ? 'none' : 'lax',
    secure: isProd,
  });
  res.json({ success: true, message: 'Signed out safely.' });
});

exports.getMe = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const userWithFlags = await User.findById(userId).select('+password +journalLockPinHash');

  const [diaryCount, memoryCount, bookCount, mediaCount, milestoneCount, capsuleCount, voiceCount] =
    await Promise.all([
      JournalEntry.countDocuments({ owner: userId, isDraft: false, deletedAt: null }),
      Memory.countDocuments({ owner: userId, deletedAt: null }),
      Book.countDocuments({ owner: userId, status: 'Completed' }),
      MediaItem.countDocuments({ owner: userId, status: 'Completed' }),
      Milestone.countDocuments({ owner: userId, deletedAt: null }),
      FutureLetter.countDocuments({ owner: userId, deletedAt: null }),
      VoiceNote.countDocuments({ owner: userId, deletedAt: null }),
    ]);

  res.json({
    success: true,
    user: userWithFlags.toSafeJSON(),
    stats: {
      diaryCount,
      memoryCount,
      bookCount,
      mediaCount,
      milestoneCount,
      capsuleCount,
      voiceCount,
    },
  });
});

exports.verifyEmail = asyncHandler(async (req, res) => {
  const token = req.body.token || req.query.token;
  const code = req.body.code;
  const email = req.body.email;

  let verification = null;
  let user = null;

  if (token) {
    verification = await Verification.findOne({
      tokenHash: hashToken(token),
      verifiedAt: null,
      invalidatedAt: null,
    });
    if (verification) {
      if (verification.expiresAt <= new Date()) {
        throw new AppError('This verification link has expired.', 400);
      }
      user = await User.findById(verification.user).select('+password');
    } else {
      user = await User.findOne({
        emailVerificationToken: hashToken(token),
      }).select('+password +emailVerificationToken +emailVerificationCodeHash +emailVerificationExpires');
      if (user && user.emailVerificationExpires && user.emailVerificationExpires <= new Date()) {
        throw new AppError('This verification link has expired.', 400);
      }
    }
  } else if (code && email) {
    const normalizedEmail = email.toLowerCase().trim();
    verification = await Verification.findOne({
      email: normalizedEmail,
      verifiedAt: null,
      invalidatedAt: null,
    }).sort({ createdAt: -1 });

    if (verification) {
      if (verification.expiresAt <= new Date()) {
        throw new AppError('Your verification code has expired. Please request a new one.', 400);
      }
      if (verification.attempts >= verification.maxAttempts) {
        throw new AppError('Too many requests. Please wait before requesting another code.', 429);
      }
      if (verification.codeHash !== hashToken(String(code).trim())) {
        verification.attempts += 1;
        await verification.save();
        throw new AppError('Incorrect verification code. Please try again.', 400);
      }
      user = await User.findById(verification.user).select('+password');
    } else {
      user = await User.findOne({
        email: normalizedEmail,
        emailVerificationCodeHash: hashToken(String(code).trim()),
      }).select('+password +emailVerificationToken +emailVerificationCodeHash +emailVerificationExpires');
      if (user && user.emailVerificationExpires && user.emailVerificationExpires <= new Date()) {
        throw new AppError('This verification link has expired.', 400);
      }
    }
  } else {
    throw new AppError('Verification token or code is required.', 400);
  }

  if (!user) {
    throw new AppError('This email address could not be verified.', 400);
  }

  const wasAlreadyVerified = user.isEmailVerified;
  user.isEmailVerified = true;
  user.emailVerificationToken = undefined;
  user.emailVerificationCodeHash = undefined;
  user.emailVerificationExpires = undefined;
  await user.save({ validateBeforeSave: false });

  if (verification) {
    verification.verifiedAt = new Date();
    await verification.save();
  }

  if (!wasAlreadyVerified) {
    await Notification.create({
      owner: user._id,
      type: 'account',
      title: 'Welcome to Your Dearly Sanctuary ♡',
      message: 'Your email has been verified successfully. Your private space is ready.',
      link: '/app/diary',
    }).catch(() => null);
  }

  const { token: sessionToken } = await issueSession(req, res, user, true);

  res.json({
    success: true,
    verified: true,
    message: 'Your email has been verified successfully.',
    token: sessionToken,
    user: user.toSafeJSON(),
  });
});

exports.forgotPassword = asyncHandler(async (req, res) => {
  const { email } = req.body;
  const user = await User.findOne({ email: (email || '').toLowerCase().trim() });

  if (user) {
    const rawResetToken = crypto.randomBytes(32).toString('hex');
    user.passwordResetToken = hashToken(rawResetToken);
    user.passwordResetExpires = new Date(Date.now() + 60 * 60 * 1000);
    await user.save({ validateBeforeSave: false });
    await sendPasswordResetEmail(user, rawResetToken).catch(() => null);
  }

  res.json({
    success: true,
    message: 'If an account matches that email, password reset instructions have been sent.',
  });
});

exports.resetPassword = asyncHandler(async (req, res) => {
  const { token, password } = req.body;
  if (!token || !password) {
    throw new AppError('Reset token and new password are required.', 400);
  }
  if (!isStrongPassword(password)) {
    throw new AppError('Password must be at least 8 characters and include letters and numbers.', 400);
  }

  const user = await User.findOne({
    passwordResetToken: hashToken(token),
    passwordResetExpires: { $gt: new Date() },
  }).select('+password +passwordResetToken +passwordResetExpires');

  if (!user) {
    throw new AppError('Reset link is invalid or has expired.', 400);
  }

  user.password = password;
  user.passwordResetToken = undefined;
  user.passwordResetExpires = undefined;
  user.authProviders = {
    ...(user.authProviders?.toObject ? user.authProviders.toObject() : user.authProviders || {}),
    local: { enabled: true, linkedAt: new Date() },
  };
  await user.save();

  res.json({ success: true, message: 'Your password has been updated. You may now sign in.' });
});

exports.changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  if (!isStrongPassword(newPassword)) {
    throw new AppError('New password must be at least 8 characters and include letters and numbers.', 400);
  }

  const user = await User.findById(req.user._id).select('+password');
  if (user.password && !(await user.comparePassword(currentPassword))) {
    throw new AppError('Current password is incorrect.', 400);
  }

  user.password = newPassword;
  user.authProviders = {
    ...(user.authProviders?.toObject ? user.authProviders.toObject() : user.authProviders || {}),
    local: { enabled: true, linkedAt: new Date() },
  };
  await user.save();

  res.json({ success: true, message: 'Password updated successfully.' });
});

exports.linkPassword = asyncHandler(async (req, res) => {
  const { password, confirmPassword } = req.body;
  if (confirmPassword !== undefined && password !== confirmPassword) {
    throw new AppError('Passwords do not match.', 400);
  }
  if (!isStrongPassword(password)) {
    throw new AppError('Password must be at least 8 characters and include letters and numbers.', 400);
  }

  const user = await User.findById(req.user._id).select('+password');
  if (user.password) {
    throw new AppError('Password login is already enabled for this account. Use Change Password instead.', 400);
  }

  user.password = password;
  user.authProviders = {
    ...(user.authProviders?.toObject ? user.authProviders.toObject() : user.authProviders || {}),
    local: { enabled: true, linkedAt: new Date() },
  };
  await user.save();

  res.json({
    success: true,
    message: 'Email & password sign-in linked to your Dearly account ♡',
    user: user.toSafeJSON(),
  });
});

exports.unlinkPassword = asyncHandler(async (req, res) => {
  const { currentPassword } = req.body;
  const user = await User.findById(req.user._id).select('+password');

  if (!user.authProviders?.google?.id) {
    throw new AppError('Link a Google Account before removing password login so you do not lose access.', 400);
  }
  if (!user.password) {
    throw new AppError('Password login is not currently enabled on this account.', 400);
  }
  if (!currentPassword || !(await user.comparePassword(currentPassword))) {
    throw new AppError('Current password proof is required to unlink password login.', 401);
  }

  user.password = null;
  user.authProviders = {
    ...(user.authProviders?.toObject ? user.authProviders.toObject() : user.authProviders || {}),
    local: { enabled: false, linkedAt: null },
  };
  await user.save({ validateBeforeSave: false });

  res.json({
    success: true,
    message: 'Password sign-in has been unlinked. Your Google Account remains connected.',
    user: user.toSafeJSON(),
  });
});

exports.linkGoogle = asyncHandler(async (req, res) => {
  const { credential, currentPassword } = req.body;
  if (!credential) {
    throw new AppError('Google credential token is required.', 400);
  }

  const user = await User.findById(req.user._id).select('+password');
  if (user.authProviders?.google?.id) {
    throw new AppError('A Google Account is already linked to this Dearly account.', 400);
  }
  if (user.password) {
    if (!currentPassword || !(await user.comparePassword(currentPassword))) {
      throw new AppError('Please confirm your current password to link a Google Account.', 401);
    }
  }

  const payload = await verifyGoogleIdToken(credential);
  const googleId = String(payload.sub);
  const googleEmail = String(payload.email).toLowerCase().trim();

  const existingOwner = await User.findOne({ 'authProviders.google.id': googleId });
  if (existingOwner && String(existingOwner._id) !== String(user._id)) {
    throw new AppError('This Google account is already connected to another Dearly account.', 409);
  }

  user.authProviders = {
    ...(user.authProviders?.toObject ? user.authProviders.toObject() : user.authProviders || {}),
    google: { id: googleId, email: googleEmail, linkedAt: new Date() },
  };
  if (!user.avatarUrl && payload.picture) {
    user.avatarUrl = payload.picture;
  }
  await user.save({ validateBeforeSave: false });

  res.json({
    success: true,
    message: 'Google Account securely linked to your Dearly sanctuary ♡',
    user: user.toSafeJSON(),
  });
});

exports.unlinkGoogle = asyncHandler(async (req, res) => {
  const { currentPassword } = req.body;
  const user = await User.findById(req.user._id).select('+password');

  if (!user.authProviders?.google?.id) {
    throw new AppError('No Google Account is currently linked.', 400);
  }
  if (!user.password || !user.authProviders?.local?.enabled) {
    throw new AppError('Please link a password before disconnecting Google so you keep a sign-in method.', 400);
  }
  if (!currentPassword || !(await user.comparePassword(currentPassword))) {
    throw new AppError('Please confirm your current password to disconnect Google.', 401);
  }

  user.authProviders = {
    ...(user.authProviders?.toObject ? user.authProviders.toObject() : user.authProviders || {}),
    google: { id: undefined, email: '', linkedAt: null },
  };
  await user.save({ validateBeforeSave: false });

  res.json({
    success: true,
    message: 'Google Account disconnected.',
    user: user.toSafeJSON(),
  });
});

exports.setupTwoFactor = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).select('+twoFactor.secret');
  const secret = generateTotpSecret();
  user.twoFactor = {
    enabled: user.twoFactor?.enabled || false,
    secret,
  };
  await user.save({ validateBeforeSave: false });

  res.json({
    success: true,
    secret,
    otpauthUrl: buildOtpAuthUrl({ secret, email: user.email }),
  });
});

exports.enableTwoFactor = asyncHandler(async (req, res) => {
  const { code } = req.body;
  const user = await User.findById(req.user._id).select('+twoFactor.secret +password');
  if (!user.twoFactor?.secret || !verifyTotpCode(user.twoFactor.secret, code)) {
    throw new AppError('Invalid authenticator code. Please try again.', 400);
  }
  user.twoFactor.enabled = true;
  await user.save({ validateBeforeSave: false });

  res.json({
    success: true,
    message: 'Two-factor authentication is now enabled ♡',
    user: user.toSafeJSON(),
  });
});

exports.disableTwoFactor = asyncHandler(async (req, res) => {
  const { code } = req.body;
  const user = await User.findById(req.user._id).select('+twoFactor.secret +password');
  if (user.twoFactor?.enabled && !verifyTotpCode(user.twoFactor.secret, code)) {
    throw new AppError('Please provide a valid 6-digit authenticator code to disable 2FA.', 400);
  }
  user.twoFactor = { enabled: false, secret: '' };
  await user.save({ validateBeforeSave: false });

  res.json({
    success: true,
    message: 'Two-factor authentication disabled.',
    user: user.toSafeJSON(),
  });
});

exports.updateProfile = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).select('+password +journalLockPinHash');
  const {
    name,
    username,
    bio,
    birthday,
    birthdayVisibility,
    birthdayWish,
    birthdayReflection,
    birthdayTheme,
    location,
    websiteUrl,
    accountPrivacy,
    timezone,
    preferences,
  } = req.body;

  if (name !== undefined) user.name = name;
  if (username !== undefined) {
    const cleanUsername = String(username).toLowerCase().trim();
    if (cleanUsername !== user.username) {
      if (!isValidUsername(cleanUsername)) {
        throw new AppError('Please choose a valid, non-reserved username (3-30 characters).', 400);
      }
      const taken = await User.exists({ username: cleanUsername, _id: { $ne: user._id } });
      if (taken) {
        throw new AppError('This username is already taken.', 409);
      }
      user.username = cleanUsername;
      user.usernameLastChangedAt = new Date();
    }
  }
  if (bio !== undefined) user.bio = String(bio).trim();
  if (location !== undefined) user.location = String(location).trim();
  if (websiteUrl !== undefined) user.websiteUrl = String(websiteUrl).trim();
  if (birthday !== undefined) user.birthday = birthday || null;
  if (birthdayVisibility !== undefined) {
    if (!['only_me', 'followers', 'public'].includes(birthdayVisibility)) {
      throw new AppError('Invalid birthday visibility option.', 400);
    }
    user.birthdayVisibility = birthdayVisibility;
  }
  if (accountPrivacy !== undefined) {
    if (!['public', 'private'].includes(accountPrivacy)) {
      throw new AppError('Invalid account privacy option.', 400);
    }
    user.accountPrivacy = accountPrivacy;
  }
  if (timezone !== undefined) user.timezone = timezone;
  if (birthdayWish !== undefined) user.birthdayWish = birthdayWish;
  if (birthdayReflection !== undefined) user.birthdayReflection = birthdayReflection;
  if (birthdayTheme !== undefined) user.birthdayTheme = birthdayTheme;

  if (preferences) {
    let parsedPrefs = preferences;
    if (typeof preferences === 'string') {
      try {
        parsedPrefs = JSON.parse(preferences);
      } catch {
        parsedPrefs = {};
      }
    }
    const currentPrefs = user.preferences.toObject ? user.preferences.toObject() : { ...user.preferences };
    user.preferences = {
      ...currentPrefs,
      ...parsedPrefs,
      lumi: parsedPrefs.lumi
        ? { ...(currentPrefs.lumi || {}), ...parsedPrefs.lumi }
        : currentPrefs.lumi,
    };
  }

  if (req.file) {
    if (user.avatarPublicId) {
      await deleteMedia(user.avatarPublicId);
    }
    const uploaded = await uploadBuffer(req.file, 'dearly/avatars');
    user.avatarUrl = uploaded.url;
    user.avatarPublicId = uploaded.publicId;
  }

  await user.save();

  res.json({
    success: true,
    message: 'Profile updated.',
    user: user.toSafeJSON(),
  });
});

exports.exportPersonalData = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const now = new Date();

  const [
    journalEntries,
    memories,
    albums,
    books,
    mediaItems,
    milestones,
    futureLetters,
    timelines,
    timelineItems,
    voiceNotes,
    monthlyRecaps,
    yearlyRecaps,
    yearbooks,
  ] = await Promise.all([
    JournalEntry.find({ owner: userId, deletedAt: null }).lean(),
    Memory.find({ owner: userId, deletedAt: null }).lean(),
    Album.find({ owner: userId }).lean(),
    Book.find({ owner: userId }).lean(),
    MediaItem.find({ owner: userId }).lean(),
    Milestone.find({ owner: userId, deletedAt: null }).lean(),
    FutureLetter.find({ owner: userId, deletedAt: null }),
    Timeline.find({ owner: userId }).lean(),
    TimelineItem.find({ owner: userId }).lean(),
    VoiceNote.find({ owner: userId, deletedAt: null }).lean(),
    MonthlyRecap.find({ owner: userId }).lean(),
    YearlyRecap.find({ owner: userId }).lean(),
    Yearbook.find({ owner: userId }).lean(),
  ]);

  const safeFutureLetters = futureLetters.map((letter) => letter.toSafeResponse(now));

  const payload = {
    exportedAt: now.toISOString(),
    application: 'Dearly — Your life, beautifully remembered.',
    profile: req.user.toSafeJSON(),
    journalEntries,
    memories,
    albums,
    books,
    mediaItems,
    milestones,
    futureLetters: safeFutureLetters,
    timelines,
    timelineItems,
    voiceNotes,
    monthlyRecaps,
    yearlyRecaps,
    yearbooks,
  };

  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Content-Disposition', `attachment; filename="dearly-archive-${req.user.username}.json"`);
  res.send(JSON.stringify(payload, null, 2));
});

exports.deleteAccount = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  await Promise.all([
    RefreshToken.deleteMany({ user: userId }),
    Verification.deleteMany({ user: userId }),
    JournalEntry.deleteMany({ owner: userId }),
    Memory.deleteMany({ owner: userId }),
    Album.deleteMany({ owner: userId }),
    Book.deleteMany({ owner: userId }),
    MediaItem.deleteMany({ owner: userId }),
    Milestone.deleteMany({ owner: userId }),
    FutureLetter.deleteMany({ owner: userId }),
    Timeline.deleteMany({ owner: userId }),
    TimelineItem.deleteMany({ owner: userId }),
    MonthlyRecap.deleteMany({ owner: userId }),
    YearlyRecap.deleteMany({ owner: userId }),
    Yearbook.deleteMany({ owner: userId }),
    Notification.deleteMany({ owner: userId }),
    VoiceNote.deleteMany({ owner: userId }),
    User.deleteOne({ _id: userId }),
  ]);

  res.clearCookie('dearly_token');
  res.clearCookie('dearly_refresh');
  res.json({ success: true, message: 'Your account and all personal memories have been deleted.' });
});
