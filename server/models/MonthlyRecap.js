const mongoose = require('mongoose');

const monthlyRecapSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    year: { type: Number, required: true },
    month: { type: Number, required: true, min: 1, max: 12 },
    stats: {
      diaryCount: { type: Number, default: 0 },
      photoCount: { type: Number, default: 0 },
      videoCount: { type: Number, default: 0 },
      booksCompleted: { type: Number, default: 0 },
      moviesWatched: { type: Number, default: 0 },
      milestonesCount: { type: Number, default: 0 },
      favoriteMood: { type: String, default: 'Peaceful' },
    },
    highlightEntry: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'JournalEntry',
      default: null,
    },
    favoritePhotos: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Memory',
      },
    ],
    achievements: {
      type: [String],
      default: [],
    },
    customSummary: {
      type: String,
      default: '',
    },
  },
  { timestamps: true }
);

monthlyRecapSchema.index({ owner: 1, year: 1, month: 1 }, { unique: true });

module.exports = mongoose.model('MonthlyRecap', monthlyRecapSchema);
