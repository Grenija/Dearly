const crypto = require('crypto');
const Follow = require('../models/Follow');
const Block = require('../models/Block');

function normalizeVisibility(vis = 'only_me') {
  if (vis === 'private') return 'only_me';
  if (vis === 'shared') return 'unlisted';
  return vis || 'only_me';
}

function getMediaSecret() {
  return process.env.MEDIA_SIGNING_SECRET || process.env.JWT_SECRET || 'dearly_dev_media_secret';
}

function signUploadUrl(rawUrl, viewerId = 'anon', ttlSeconds = 3600) {
  if (!rawUrl || typeof rawUrl !== 'string' || !rawUrl.startsWith('/uploads/')) {
    return rawUrl;
  }
  const cleanPath = rawUrl.split('?')[0];
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  const uid = viewerId ? String(viewerId) : 'anon';
  const payload = `${cleanPath}:${exp}:${uid}`;
  const sig = crypto.createHmac('sha256', getMediaSecret()).update(payload).digest('hex');
  return `${cleanPath}?exp=${exp}&uid=${encodeURIComponent(uid)}&sig=${sig}`;
}

function verifySignedUploadUrl(cleanPath, { exp, uid = 'anon', sig } = {}) {
  if (!cleanPath || !exp || !sig) return false;
  const expNum = Number(exp);
  if (!Number.isFinite(expNum) || expNum < Math.floor(Date.now() / 1000)) {
    return false;
  }
  const payload = `${cleanPath}:${expNum}:${uid}`;
  const expected = crypto.createHmac('sha256', getMediaSecret()).update(payload).digest('hex');
  try {
    return crypto.timingSafeEqual(Buffer.from(String(sig)), Buffer.from(expected));
  } catch {
    return false;
  }
}

function signMediaFieldsDeep(data, viewerId) {
  if (!data) return data;
  if (typeof data === 'string') {
    return data.startsWith('/uploads/') ? signUploadUrl(data, viewerId) : data;
  }
  if (Array.isArray(data)) {
    return data.map((item) => signMediaFieldsDeep(item, viewerId));
  }
  if (data instanceof Date || typeof data !== 'object') {
    return data;
  }
  const plain = typeof data.toObject === 'function' ? data.toObject() : { ...data };
  for (const key of Object.keys(plain)) {
    const val = plain[key];
    if (typeof val === 'string' && val.startsWith('/uploads/')) {
      plain[key] = signUploadUrl(val, viewerId);
    } else if (Array.isArray(val) || (val && typeof val === 'object' && !(val instanceof Date) && !val._bsontype)) {
      plain[key] = signMediaFieldsDeep(val, viewerId);
    }
  }
  return plain;
}

async function isBlockedBetween(userAId, userBId) {
  if (!userAId || !userBId) return false;
  if (String(userAId) === String(userBId)) return false;
  const block = await Block.exists({
    $or: [
      { blocker: userAId, blocked: userBId },
      { blocker: userBId, blocked: userAId },
    ],
  });
  return Boolean(block);
}

async function getBlockedUserIds(userId) {
  if (!userId) return [];
  const blocks = await Block.find({
    $or: [{ blocker: userId }, { blocked: userId }],
  }).lean();
  const ids = new Set();
  for (const b of blocks) {
    if (String(b.blocker) !== String(userId)) ids.add(String(b.blocker));
    if (String(b.blocked) !== String(userId)) ids.add(String(b.blocked));
  }
  return Array.from(ids);
}

async function getFollowRelationship(viewerId, ownerId) {
  if (!viewerId || !ownerId || String(viewerId) === String(ownerId)) return null;
  return Follow.findOne({ follower: viewerId, following: ownerId }).lean();
}

async function isAcceptedFollower(viewerId, ownerId) {
  if (!viewerId || !ownerId) return false;
  const rel = await Follow.exists({
    follower: viewerId,
    following: ownerId,
    status: 'accepted',
  });
  return Boolean(rel);
}

/**
 * Evaluates whether `viewer` may access `ownerDoc`'s content item.
 * Works both synchronously (when precomputed `isFollower` & `isBlocked` booleans are passed)
 * or asynchronously.
 */
function evaluateContentVisibility({ viewerId, ownerDoc, item, isFollower = false, isBlocked = false }) {
  if (!ownerDoc || !item) return false;
  const ownerId = String(ownerDoc._id || ownerDoc);
  const viewerStr = viewerId ? String(viewerId) : null;

  if (viewerStr && viewerStr === ownerId) return true;
  if (isBlocked) return false;
  if (ownerDoc.accountStatus && ownerDoc.accountStatus !== 'active') return false;
  if (item.isHiddenByModeration || item.isDraft || item.isPinLocked) return false;

  const vis = normalizeVisibility(item.visibility);

  if (vis === 'only_me') return false;

  if (vis === 'selected_people') {
    if (!viewerStr) return false;
    const allowed = Array.isArray(item.allowedUsers) ? item.allowedUsers.map((id) => String(id)) : [];
    return allowed.includes(viewerStr);
  }

  if (vis === 'followers') {
    return Boolean(viewerStr && isFollower);
  }

  if (vis === 'public') {
    if (ownerDoc.accountPrivacy === 'private') {
      return Boolean(viewerStr && isFollower);
    }
    return true;
  }

  if (vis === 'unlisted') {
    return true;
  }

  return false;
}

async function canViewUserContent(viewer, ownerDoc, item) {
  if (!ownerDoc || !item) return false;
  const ownerId = String(ownerDoc._id || ownerDoc);
  const viewerId = viewer?._id ? String(viewer._id) : viewer ? String(viewer) : null;

  if (viewerId && viewerId === ownerId) return true;

  const [isBlocked, isFollower] = await Promise.all([
    viewerId ? isBlockedBetween(viewerId, ownerId) : false,
    viewerId ? isAcceptedFollower(viewerId, ownerId) : false,
  ]);

  return evaluateContentVisibility({ viewerId, ownerDoc, item, isFollower, isBlocked });
}

function canViewProfileSection({ viewerId, ownerDoc, section, isFollower = false, isBlocked = false }) {
  if (!section || !section.enabled) return false;
  const ownerId = String(ownerDoc._id || ownerDoc);
  const viewerStr = viewerId ? String(viewerId) : null;

  if (viewerStr && viewerStr === ownerId) return true;
  if (isBlocked) return false;
  if (ownerDoc.accountStatus && ownerDoc.accountStatus !== 'active') return false;

  const vis = normalizeVisibility(section.visibility || 'public');
  if (vis === 'only_me') return false;
  if (vis === 'followers') return Boolean(viewerStr && isFollower);
  if (vis === 'public') {
    if (ownerDoc.accountPrivacy === 'private') {
      return Boolean(viewerStr && isFollower);
    }
    return true;
  }
  return false;
}

function resolveDefaultVisibility(user, explicitVisibility = undefined, privateValue = 'only_me') {
  const valid = new Set(['only_me', 'private', 'followers', 'public', 'selected_people', 'unlisted']);
  if (explicitVisibility && valid.has(explicitVisibility)) {
    return explicitVisibility;
  }
  return user?.preferences?.defaultVisibility === 'public' ? 'public' : privateValue;
}

module.exports = {
  normalizeVisibility,
  resolveDefaultVisibility,
  signUploadUrl,
  verifySignedUploadUrl,
  signMediaFieldsDeep,
  isBlockedBetween,
  getBlockedUserIds,
  getFollowRelationship,
  isAcceptedFollower,
  evaluateContentVisibility,
  canViewUserContent,
  canViewProfileSection,
};
