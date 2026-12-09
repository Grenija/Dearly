const mongoose = require('mongoose');

const futureAttachmentSchema = new mongoose.Schema(
  {
    mediaType: { type: String, enum: ['photo', 'video', 'audio', 'document'], required: true },
    url: { type: String, required: true },
    publicId: { type: String, default: '' },
    title: { type: String, default: '' },
    sizeBytes: { type: Number, default: 0 },
  },
  { _id: true }
);

const futureLetterSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Letter title is required'],
      trim: true,
      maxlength: [180, 'Title cannot exceed 180 characters'],
    },
    promptPreset: {
      type: String,
      default: '',
      trim: true,
    },
    unlockMode: {
      type: String,
      enum: ['date', 'manual'],
      default: 'date',
      index: true,
    },
    content: {
      type: String,
      required: [true, 'Letter content is required'],
    },
    attachments: {
      type: [futureAttachmentSchema],
      default: [],
    },
    unlockDate: {
      type: Date,
      default: null,
      index: true,
    },
    deliveryEmail: {
      type: Boolean,
      default: true,
    },
    isUnlocked: {
      type: Boolean,
      default: false,
      index: true,
    },
    openedAt: {
      type: Date,
      default: null,
    },
    notifiedAt: {
      type: Date,
      default: null,
    },
    deletedAt: {
      type: Date,
      default: null,
      index: true,
    },
  },
  { timestamps: true }
);

futureLetterSchema.index({ owner: 1, unlockDate: 1 });
futureLetterSchema.index({ title: 'text' });

/**
 * Enforce unlock-date and manual-envelope privacy at serialization level.
 * Never expose protected content or attachment URLs before unlock conditions are satisfied.
 */
futureLetterSchema.methods.toSafeResponse = function toSafeResponse(now = new Date()) {
  const unlocked =
    this.unlockMode === 'manual'
      ? Boolean(this.isUnlocked || this.openedAt)
      : Boolean(this.unlockDate && now >= new Date(this.unlockDate));

  const base = {
    _id: this._id,
    owner: this.owner,
    title: this.title,
    promptPreset: this.promptPreset,
    unlockMode: this.unlockMode || 'date',
    unlockDate: this.unlockDate,
    deliveryEmail: this.deliveryEmail,
    isLocked: !unlocked,
    isUnlocked: unlocked,
    openedAt: this.openedAt,
    notifiedAt: this.notifiedAt,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };

  if (unlocked) {
    base.content = this.content;
    base.attachments = this.attachments;
  } else {
    base.content = null;
    base.attachments = [];
  }

  return base;
};

module.exports = mongoose.model('FutureLetter', futureLetterSchema);
