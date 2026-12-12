const mongoose = require('mongoose');

const LUMI_PERSONALITIES = ['Sweetheart', 'Playful', 'Calm', 'Curious', 'Elegant'];

const lumiCompanionPreferenceSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
      index: true,
    },
    personality: {
      type: String,
      enum: LUMI_PERSONALITIES,
      required: true,
    },
    randomExpressionsEnabled: {
      type: Boolean,
      default: true,
    },
    idleAnimationsEnabled: {
      type: Boolean,
      default: true,
    },
    reducedMotion: {
      type: Boolean,
      default: false,
    },
    soundEnabled: {
      type: Boolean,
      default: false,
    },
    externalAttachmentAnalysisConsent: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('LumiCompanionPreference', lumiCompanionPreferenceSchema);
module.exports.LUMI_PERSONALITIES = LUMI_PERSONALITIES;
