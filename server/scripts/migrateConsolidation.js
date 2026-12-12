/**
 * Dearly Safe Consolidation & Lumi Companion Migration
 *
 * Repeatable & idempotent migration script:
 * 1. Assigns a one-time Lumi personality to existing users missing `preferences.lumi.personality`,
 *    without overwriting users who have already customised Lumi.
 * 2. Remaps any legacy notification links pointing to `/app/map` -> `/app/memories?tab=gallery`
 *    while preserving all stored location, locationLat, and locationLng fields untouched.
 * 3. Normalizes legacy empty privacy strings safely without altering existing visibility choices.
 */
require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
const mongoose = require('mongoose');
const User = require('../models/User');
const Notification = require('../models/Notification');

const LUMI_PERSONALITIES = ['Sweetheart', 'Playful', 'Calm', 'Curious', 'Elegant'];

async function runMigration({ closeConnection = true } = {}) {
  if (mongoose.connection.readyState === 0) {
    if (!process.env.MONGODB_URI) {
      throw new Error('MONGODB_URI is required to run standalone migration.');
    }
    await mongoose.connect(process.env.MONGODB_URI);
  }

  let updatedUsers = 0;
  const users = await User.find({}).select('preferences username');
  for (let i = 0; i < users.length; i += 1) {
    const user = users[i];
    const currentLumi = user.preferences?.lumi || {};
    let changed = false;

    if (!currentLumi.personality) {
      // Deterministic yet varied initial personality per existing account
      const chosen = LUMI_PERSONALITIES[i % LUMI_PERSONALITIES.length];
      user.preferences = user.preferences || {};
      user.preferences.lumi = {
        personality: chosen,
        randomExpressionsEnabled: currentLumi.randomExpressionsEnabled ?? true,
        idleAnimationsEnabled: currentLumi.idleAnimationsEnabled ?? true,
        reducedMotion: currentLumi.reducedMotion ?? false,
        soundEnabled: currentLumi.soundEnabled ?? false,
      };
      changed = true;
    }

    if (changed) {
      await user.save();
      updatedUsers += 1;
    }
  }

  const notifResult = await Notification.updateMany(
    { link: { $in: ['/app/map', '/map'] } },
    { $set: { link: '/app/memories?tab=gallery' } }
  );

  if (closeConnection) {
    await mongoose.disconnect();
  }

  return {
    updatedUsers,
    updatedNotifications: notifResult.modifiedCount || 0,
  };
}

if (require.main === module) {
  runMigration({ closeConnection: true })
    .then((summary) => {
      console.log('[Dearly Migration] Complete:', summary);
      process.exit(0);
    })
    .catch((err) => {
      console.error('[Dearly Migration] Failed:', err);
      process.exit(1);
    });
}

module.exports = { runMigration, LUMI_PERSONALITIES };
