const mongoose = require('mongoose');

const MILESTONE_CATEGORIES = [
  'Birthday',
  'Anniversary',
  'Graduation',
  'First Day at Work',
  'Travel',
  'Personal Achievement',
  'Friendship',
  'Special Memory',
  'Custom',
];

const milestoneSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Milestone title is required'],
      trim: true,
      maxlength: [160, 'Title cannot exceed 160 characters'],
    },
    description: {
      type: String,
      default: '',
      maxlength: [1000, 'Description cannot exceed 1000 characters'],
    },
    reflection: {
      type: String,
      default: '',
      maxlength: [1000, 'Reflection cannot exceed 1000 characters'],
    },
    badgeTitle: {
      type: String,
      default: '',
      trim: true,
    },
    category: {
      type: String,
      enum: MILESTONE_CATEGORIES,
      default: 'Special Memory',
    },
    eventDate: {
      type: Date,
      required: [true, 'Event date is required'],
      index: true,
    },
    location: {
      type: String,
      default: '',
      trim: true,
    },
    locationLat: { type: Number, default: null },
    locationLng: { type: Number, default: null },
    photoUrl: {
      type: String,
      default: '',
    },
    photoPublicId: {
      type: String,
      default: '',
    },
    isRecurring: {
      type: Boolean,
      default: false,
    },
    reminderEnabled: {
      type: Boolean,
      default: true,
    },
    reminderSentForYear: {
      type: Number,
      default: null,
    },
    isCompleted: {
      type: Boolean,
      default: false,
      index: true,
    },
    completedAt: {
      type: Date,
      default: null,
    },
    visibility: {
      type: String,
      enum: ['only_me', 'private', 'followers', 'public', 'selected_people'],
      default: 'only_me',
      index: true,
    },
    allowedUsers: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    deletedAt: {
      type: Date,
      default: null,
      index: true,
    },
  },
  { timestamps: true }
);

milestoneSchema.index({ owner: 1, eventDate: 1 });
milestoneSchema.index({ title: 'text', description: 'text' });

module.exports = mongoose.model('Milestone', milestoneSchema);
module.exports.MILESTONE_CATEGORIES = MILESTONE_CATEGORIES;
