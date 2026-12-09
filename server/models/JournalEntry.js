const mongoose = require('mongoose');

const MOODS = [
  'Happy',
  'Sad',
  'Excited',
  'Grateful',
  'Peaceful',
  'Anxious',
  'Loved',
  'Nostalgic',
  'Tired',
  'Motivated',
];

const CATEGORIES = [
  'Daily Diary',
  'Gratitude Journal',
  'Travel Journal',
  'Random Thoughts',
  'Dreams',
  'Life Updates',
  'Special Moments',
  'Personal Growth',
];

const attachmentSchema = new mongoose.Schema(
  {
    url: { type: String, required: true },
    publicId: { type: String, default: '' },
    caption: { type: String, default: '' },
    title: { type: String, default: '' },
    durationSeconds: { type: Number, default: 0 },
    sizeBytes: { type: Number, default: 0 },
  },
  { _id: true }
);

const journalEntrySchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Entry title is required'],
      trim: true,
      maxlength: [180, 'Title cannot exceed 180 characters'],
    },
    content: {
      type: String,
      default: '',
    },
    plainText: {
      type: String,
      default: '',
    },
    templateUsed: {
      type: String,
      default: '',
    },
    reflectionAnswers: {
      smiled: { type: String, default: '' },
      grateful: { type: String, default: '' },
      learned: { type: String, default: '' },
      improve: { type: String, default: '' },
      remember: { type: String, default: '' },
    },
    entryDate: {
      type: Date,
      default: Date.now,
      index: true,
    },
    mood: {
      type: String,
      enum: MOODS,
      default: 'Peaceful',
      index: true,
    },
    emotionTags: {
      type: [String],
      default: [],
    },
    category: {
      type: String,
      enum: CATEGORIES,
      default: 'Daily Diary',
      index: true,
    },
    weather: {
      type: String,
      default: '',
      trim: true,
    },
    location: {
      type: String,
      default: '',
      trim: true,
    },
    locationLat: { type: Number, default: null },
    locationLng: { type: Number, default: null },
    photos: {
      type: [attachmentSchema],
      default: [],
    },
    videos: {
      type: [attachmentSchema],
      default: [],
    },
    voiceNotes: {
      type: [attachmentSchema],
      default: [],
    },
    isFavorite: {
      type: Boolean,
      default: false,
      index: true,
    },
    isDraft: {
      type: Boolean,
      default: false,
      index: true,
    },
    isPinLocked: {
      type: Boolean,
      default: false,
    },
    visibility: {
      type: String,
      enum: ['only_me', 'private', 'followers', 'public', 'selected_people'],
      default: 'private',
      index: true,
    },
    allowedUsers: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    isHiddenByModeration: {
      type: Boolean,
      default: false,
      index: true,
    },
    moderationNote: {
      type: String,
      default: '',
      maxlength: 400,
    },
    moderatedAt: {
      type: Date,
      default: null,
    },
    moderatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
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

journalEntrySchema.index({ owner: 1, entryDate: -1 });
journalEntrySchema.index({ title: 'text', plainText: 'text', emotionTags: 'text', location: 'text' });

module.exports = mongoose.model('JournalEntry', journalEntrySchema);
module.exports.MOODS = MOODS;
module.exports.CATEGORIES = CATEGORIES;
