const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { AppError, asyncHandler } = require('../utils/errors');

function extractToken(req) {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  if (req.cookies && req.cookies.dearly_token) {
    return req.cookies.dearly_token;
  }
  return null;
}

const protect = asyncHandler(async (req, res, next) => {
  const token = extractToken(req);
  if (!token) {
    throw new AppError('Authentication required. Please sign in to access your sanctuary.', 401);
  }

  let decoded;
  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET);
  } catch (err) {
    throw new AppError('Your session has expired or is invalid. Please sign in again.', 401);
  }

  const user = await User.findById(decoded.id);
  if (!user) {
    throw new AppError('Account no longer exists.', 401);
  }
  if (typeof decoded.sv === 'number' && decoded.sv !== (user.sessionVersion || 0)) {
    throw new AppError('Your authentication session has been reset. Please sign in again.', 401);
  }
  if (user.accountStatus === 'suspended') {
    throw new AppError('This account has been suspended. Please contact support.', 403);
  }
  if (user.accountStatus === 'disabled') {
    throw new AppError('This account has been disabled. Please contact support.', 403);
  }
  if (!user.isEmailVerified && !user.authProviders?.google?.id) {
    throw new AppError('Please verify your email address before accessing your sanctuary.', 403);
  }

  req.user = user;
  next();
});

const optionalAuth = asyncHandler(async (req, res, next) => {
  const token = extractToken(req);
  if (!token) {
    req.user = null;
    return next();
  }
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id);
    if (
      user &&
      user.accountStatus === 'active' &&
      !(typeof decoded.sv === 'number' && decoded.sv !== (user.sessionVersion || 0))
    ) {
      req.user = user;
    } else {
      req.user = null;
    }
  } catch {
    req.user = null;
  }
  next();
});

module.exports = {
  protect,
  optionalAuth,
  extractToken,
};
