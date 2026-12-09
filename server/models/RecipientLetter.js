const mongoose = require('mongoose');
const crypto = require('crypto');

const recipientLetterSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    recipientUser: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    parentLetter: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'RecipientLetter',
      default: null,
    },
    recipientName: {
      type: String,
      required: [true, 'Recipient name is required'],
      trim: true,
      maxlength: [120, 'Recipient name cannot exceed 120 characters'],
    },
    relationship: {
      type: String,
      enum: ['Friend', 'Family', 'Loved One', 'Mentor', 'Future Recipient', 'Other'],
      default: 'Loved One',
    },
    title: {
      type: String,
      required: [true, 'Letter title is required'],
      trim: true,
      maxlength: [180, 'Title cannot exceed 180 characters'],
    },
    content: {
      type: String,
      required: [true, 'Letter content is required'],
    },
    photos: [
      {
        url: String,
        publicId: String,
        title: String,
      },
    ],
    voiceNotes: [
      {
        url: String,
        publicId: String,
        title: String,
      },
    ],
    stationeryStyle: {
      type: String,
      enum: ['vintage', 'blush', 'lavender', 'cream-parchment', 'minimal-white', 'floral', 'birthday'],
      default: 'blush',
    },
    isBirthdayLetter: {
      type: Boolean,
      default: false,
      index: true,
    },
    recipientTimezone: {
      type: String,
      default: 'UTC',
    },
    status: {
      type: String,
      enum: ['draft', 'scheduled', 'sent'],
      default: 'sent',
      index: true,
    },
    deliveredAt: {
      type: Date,
      default: null,
    },
    readAt: {
      type: Date,
      default: null,
    },
    isArchivedByRecipient: {
      type: Boolean,
      default: false,
    },
    scheduledDeliveryDate: {
      type: Date,
      default: null,
    },
    visibility: {
      type: String,
      enum: ['only_me', 'private', 'shared', 'followers', 'public', 'selected_people'],
      default: 'private',
      index: true,
    },
    allowedUsers: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    shareSlug: {
      type: String,
      unique: true,
      sparse: true,
    },
    deletedAt: {
      type: Date,
      default: null,
      index: true,
    },
  },
  { timestamps: true }
);

recipientLetterSchema.pre('save', function ensureSlug(next) {
  if (!this.shareSlug) {
    this.shareSlug = `letter-${crypto.randomBytes(6).toString('hex')}`;
  }
  next();
});

module.exports = mongoose.model('RecipientLetter', recipientLetterSchema);
