const mongoose = require('mongoose');

const announcementSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Announcement title is required'],
      trim: true,
      maxlength: 160,
    },
    message: {
      type: String,
      required: [true, 'Announcement message is required'],
      trim: true,
      maxlength: 1200,
    },
    category: {
      type: String,
      enum: ['general', 'feature', 'maintenance', 'security', 'guidelines'],
      default: 'general',
    },
    targetAudience: {
      type: String,
      enum: ['all', 'verified', 'new_users', 'admins'],
      default: 'all',
    },
    showBanner: {
      type: Boolean,
      default: false,
    },
    startDate: {
      type: Date,
      default: Date.now,
    },
    expiryDate: {
      type: Date,
      default: null,
    },
    status: {
      type: String,
      enum: ['draft', 'scheduled', 'active', 'expired', 'archived'],
      default: 'active',
      index: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  { timestamps: true }
);

announcementSchema.index({ status: 1, startDate: 1, expiryDate: 1 });

module.exports = mongoose.model('Announcement', announcementSchema);
