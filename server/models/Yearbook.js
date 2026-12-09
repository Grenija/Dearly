const mongoose = require('mongoose');

const YEARBOOK_THEMES = [
  'blush-editorial',
  'ivory-classic',
  'lavender-dream',
  'sage-botanical',
];

const yearbookSectionSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    type: {
      type: String,
      enum: [
        'monthly_highlights',
        'favorite_photos',
        'life_events',
        'books_read',
        'movies_watched',
        'favorite_quotes',
        'journal_highlights',
        'achievements',
        'future_letters',
      ],
      required: true,
    },
    title: { type: String, required: true },
    enabled: { type: Boolean, default: true },
    customNote: { type: String, default: '' },
    items: { type: [mongoose.Schema.Types.Mixed], default: [] },
  },
  { _id: false }
);

const yearbookSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    year: { type: Number, required: true },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: [160, 'Yearbook title cannot exceed 160 characters'],
    },
    subtitle: {
      type: String,
      default: 'For the moments you never want to forget.',
    },
    theme: {
      type: String,
      enum: YEARBOOK_THEMES,
      default: 'blush-editorial',
    },
    coverUrl: { type: String, default: '' },
    coverPublicId: { type: String, default: '' },
    introduction: { type: String, default: '' },
    closingReflection: { type: String, default: '' },
    sections: {
      type: [yearbookSectionSchema],
      default: [],
    },
    generatedAt: {
      type: Date,
      default: Date.now,
    },
    visibility: {
      type: String,
      enum: ['only_me', 'private', 'followers', 'public', 'selected_people'],
      default: 'only_me',
      index: true,
    },
    allowedUsers: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  },
  { timestamps: true }
);

yearbookSchema.index({ owner: 1, year: -1 });

module.exports = mongoose.model('Yearbook', yearbookSchema);
module.exports.YEARBOOK_THEMES = YEARBOOK_THEMES;
