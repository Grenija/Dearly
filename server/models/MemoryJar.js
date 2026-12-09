const mongoose = require('mongoose');

const JAR_CATEGORIES = [
  'Smile',
  'Special Conversation',
  'Favorite Meal',
  'Sunset',
  'Achievement',
  'Happy Moment',
  'Custom',
];

const memoryJarSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    note: {
      type: String,
      required: [true, 'Memory note is required'],
      trim: true,
      maxlength: [1000, 'Memory note cannot exceed 1000 characters'],
    },
    memoryDate: {
      type: Date,
      default: Date.now,
      index: true,
    },
    category: {
      type: String,
      enum: JAR_CATEGORIES,
      default: 'Happy Moment',
      index: true,
    },
    tags: {
      type: [String],
      default: [],
    },
    photoUrl: {
      type: String,
      default: '',
    },
    photoPublicId: {
      type: String,
      default: '',
    },
    paperColor: {
      type: String,
      enum: ['blush', 'lavender', 'ivory', 'sage'],
      default: 'blush',
    },
    openedCount: {
      type: Number,
      default: 0,
    },
    lastOpenedAt: {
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

memoryJarSchema.index({ owner: 1, memoryDate: -1 });
memoryJarSchema.index({ note: 'text', tags: 'text' });

module.exports = mongoose.model('MemoryJar', memoryJarSchema);
module.exports.JAR_CATEGORIES = JAR_CATEGORIES;
