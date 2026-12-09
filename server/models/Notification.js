const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    sender: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    type: {
      type: String,
      enum: [
        'milestone',
        'future_letter',
        'monthly_recap',
        'yearbook',
        'account',
        'follow',
        'follow_request',
        'follow_accepted',
        'like',
        'comment',
        'reply',
        'letter',
        'birthday_letter',
        'voice_note',
        'memory_capsule',
        'announcement',
        'maintenance',
        'security_alert',
        'moderation_warning',
        'admin_notice',
      ],
      required: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    message: {
      type: String,
      required: true,
    },
    link: {
      type: String,
      default: '/app',
    },
    dedupeKey: {
      type: String,
      default: null,
      index: true,
    },
    isRead: {
      type: Boolean,
      default: false,
      index: true,
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  { timestamps: true }
);

notificationSchema.index({ owner: 1, isRead: 1, createdAt: -1 });
notificationSchema.index({ owner: 1, dedupeKey: 1 });

module.exports = mongoose.model('Notification', notificationSchema);
