const crypto = require('crypto');
const User = require('../../models/User');
const LumiCompanionPreference = require('../../models/LumiCompanionPreference');
const { LUMI_PERSONALITIES, LUMI_PERSONALITY_KEYS } = require('./lumiPersonalities');

function pickRandomPersonality() {
  return LUMI_PERSONALITY_KEYS[crypto.randomInt(0, LUMI_PERSONALITY_KEYS.length)];
}

function serializePref(prefDoc) {
  if (!prefDoc) {
    return {
      personality: 'Sweetheart',
      randomExpressionsEnabled: true,
      idleAnimationsEnabled: true,
      reducedMotion: false,
      soundEnabled: false,
      externalAttachmentAnalysisConsent: false,
      updatedAt: null,
    };
  }
  return {
    personality: LUMI_PERSONALITIES[prefDoc.personality] ? prefDoc.personality : 'Sweetheart',
    randomExpressionsEnabled: prefDoc.randomExpressionsEnabled ?? true,
    idleAnimationsEnabled: prefDoc.idleAnimationsEnabled ?? true,
    reducedMotion: prefDoc.reducedMotion ?? false,
    soundEnabled: prefDoc.soundEnabled ?? false,
    externalAttachmentAnalysisConsent: prefDoc.externalAttachmentAnalysisConsent ?? false,
    updatedAt: prefDoc.updatedAt || null,
  };
}

/**
 * Ensures each user has one persisted Lumi personality assigned once and never overwritten
 * on subsequent refreshes or logins.
 */
async function ensureCompanionPreferences(userId, existingUserDoc = null) {
  let pref = await LumiCompanionPreference.findOne({ user: userId });
  if (pref) {
    return serializePref(pref);
  }

  const user =
    existingUserDoc ||
    (await User.findById(userId).select('preferences'));

  const legacyLumi = user?.preferences?.lumi || {};
  const chosenPersonality = LUMI_PERSONALITIES[legacyLumi.personality]
    ? legacyLumi.personality
    : pickRandomPersonality();

  try {
    pref = await LumiCompanionPreference.create({
      user: userId,
      personality: chosenPersonality,
      randomExpressionsEnabled: legacyLumi.randomExpressionsEnabled ?? true,
      idleAnimationsEnabled: legacyLumi.idleAnimationsEnabled ?? true,
      reducedMotion: legacyLumi.reducedMotion ?? Boolean(user?.preferences?.reducedMotionGuide),
      soundEnabled: legacyLumi.soundEnabled ?? false,
      externalAttachmentAnalysisConsent: false,
    });
  } catch (err) {
    // Handle concurrent first-request race safely
    if (err?.code === 11000) {
      pref = await LumiCompanionPreference.findOne({ user: userId });
      if (pref) return serializePref(pref);
    }
    throw err;
  }

  // Keep embedded User.preferences.lumi synced seamlessly for existing clients
  if (user && !legacyLumi.personality) {
    await User.findByIdAndUpdate(userId, {
      $set: {
        'preferences.lumi': {
          personality: chosenPersonality,
          randomExpressionsEnabled: pref.randomExpressionsEnabled,
          idleAnimationsEnabled: pref.idleAnimationsEnabled,
          reducedMotion: pref.reducedMotion,
          soundEnabled: pref.soundEnabled,
        },
      },
    }).catch(() => null);
  }

  return serializePref(pref);
}

async function updateCompanionPreferences(userId, updates = {}) {
  await ensureCompanionPreferences(userId);
  const current = await LumiCompanionPreference.findOne({ user: userId });

  if (updates.personality !== undefined) {
    if (!LUMI_PERSONALITIES[updates.personality]) {
      const err = new Error('Please choose one of Sweetheart, Playful, Calm, Curious, or Elegant.');
      err.statusCode = 400;
      throw err;
    }
    current.personality = updates.personality;
  }
  if (typeof updates.randomExpressionsEnabled === 'boolean') {
    current.randomExpressionsEnabled = updates.randomExpressionsEnabled;
  }
  if (typeof updates.idleAnimationsEnabled === 'boolean') {
    current.idleAnimationsEnabled = updates.idleAnimationsEnabled;
  }
  if (typeof updates.reducedMotion === 'boolean') {
    current.reducedMotion = updates.reducedMotion;
  }
  if (typeof updates.soundEnabled === 'boolean') {
    current.soundEnabled = updates.soundEnabled;
  }
  if (typeof updates.externalAttachmentAnalysisConsent === 'boolean') {
    current.externalAttachmentAnalysisConsent = updates.externalAttachmentAnalysisConsent;
  }

  await current.save();

  const updatedUser = await User.findByIdAndUpdate(
    userId,
    {
      $set: {
        'preferences.lumi': {
          personality: current.personality,
          randomExpressionsEnabled: current.randomExpressionsEnabled,
          idleAnimationsEnabled: current.idleAnimationsEnabled,
          reducedMotion: current.reducedMotion,
          soundEnabled: current.soundEnabled,
        },
        'preferences.reducedMotionGuide': current.reducedMotion,
      },
    },
    { new: true }
  );

  return {
    lumi: serializePref(current),
    user: updatedUser ? updatedUser.toSafeJSON() : null,
  };
}

function previewPersonality(personality) {
  const meta = LUMI_PERSONALITIES[personality];
  if (!meta) return null;
  return {
    id: meta.id,
    label: meta.label,
    tagline: meta.tagline,
    summary: meta.summary,
    exampleMessage: meta.exampleMessage,
    samplePreview: meta.samplePreview,
    defaultExpression: meta.defaultExpression,
  };
}

module.exports = {
  ensureCompanionPreferences,
  updateCompanionPreferences,
  previewPersonality,
};
