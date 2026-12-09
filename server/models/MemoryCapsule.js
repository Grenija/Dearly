const mongoose = require('mongoose');

const capsuleAttachmentSchema = new mongoose.Schema(
  {
    mediaType: { type: String, enum: ['photo', 'video', 'audio'], default: 'photo' },
    url: { type: String, required: true },
    publicId: { type: String, default: '' },
    caption: { type: String, default: '' },
    durationSeconds: { type: Number, default: 0 },
    sizeBytes: { type: Number, default: 0 },
  },
  { _id: true }
);

const memoryCapsuleSchema = new mongoose.Schema(
  {
    sender: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    recipients: [
      {
        user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
        readAt: { type: Date, default: null },
        archived: { type: Boolean, default: false },
      },
    ],
    title: {
      type: String,
      required: [true, 'Capsule title is required'],
      trim: true,
      maxlength: [160, 'Title cannot exceed 160 characters'],
    },
    message: {
      type: String,
      required: [true, 'Capsule letter or message is required'],
      maxlength: [8000, 'Message cannot exceed 8000 characters'],
    },
    specialNote: {
      type: String,
      default: '',
      maxlength: [500, 'Special note cannot exceed 500 characters'],
    },
    coverDesign: {
      type: String,
      enum: ['blush-ribbon', 'lavender-wax', 'vintage-locket', 'sage-botanical', 'starry-midnight', 'birthday-keepsake'],
      default: 'blush-ribbon',
    },
    attachments: {
      type: [capsuleAttachmentSchema],
      default: [],
    },
    attachedMemories: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Memory',
      },
    ],
    openMode: {
      type: String,
      enum: ['immediate', 'scheduled'],
      default: 'immediate',
    },
    unlockDate: {
      type: Date,
      default: null,
      index: true,
    },
    timezone: {
      type: String,
      default: 'UTC',
    },
    isUnlocked: {
      type: Boolean,
      default: false,
      index: true,
    },
    unlockedAt: {
      type: Date,
      default: null,
    },
    unlockNotificationSent: {
      type: Boolean,
      default: false,
    },
    status: {
      type: String,
      enum: ['active', 'cancelled'],
      default: 'active',
      index: true,
    },
  },
  { timestamps: true }
);

memoryCapsuleSchema.index({ 'recipients.user': 1, createdAt: -1 });
memoryCapsuleSchema.index({ status: 1, openMode: 1, isUnlocked: 1, unlockDate: 1 });

memoryCapsuleSchema.methods.canRecipientOpen = function canRecipientOpen(now = new Date()) {
  if (this.status === 'cancelled') return false;
  if (this.openMode === 'immediate') return true;
  if (this.isUnlocked) return true;
  return this.unlockDate ? new Date(this.unlockDate) <= now : true;
};

memoryCapsuleSchema.methods.toSafeJSON = function toSafeJSON(viewerId, now = new Date()) {
  const obj = this.toObject();
  const isSender = viewerId && String(this.sender?._id || this.sender) === String(viewerId);
  const canOpen = isSender || this.canRecipientOpen(now);
  if (!canOpen) {
    return {
      _id: obj._id,
      sender: obj.sender,
      recipients: obj.recipients,
      title: obj.title,
      coverDesign: obj.coverDesign,
      openMode: obj.openMode,
      unlockDate: obj.unlockDate,
      timezone: obj.timezone,
      status: obj.status,
      isLocked: true,
      createdAt: obj.createdAt,
      message: null,
      specialNote: null,
      attachments: [],
      attachedMemories: [],
    };
  }
  return {
    ...obj,
    isLocked: false,
  };
};

module.exports = mongoose.model('MemoryCapsule', memoryCapsuleSchema);
