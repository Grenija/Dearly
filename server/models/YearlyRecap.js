const mongoose = require('mongoose');

const yearlyRecapSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    year: { type: Number, required: true },
    stats: {
      totalMemories: { type: Number, default: 0 },
      diaryCount: { type: Number, default: 0 },
      photoCount: { type: Number, default: 0 },
      videoCount: { type: Number, default: 0 },
      booksRead: { type: Number, default: 0 },
      mediaWatched: { type: Number, default: 0 },
      milestonesCount: { type: Number, default: 0 },
      topMoods: [
        {
          mood: String,
          count: Number,
        },
      ],
    },
    favoriteMemories: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Memory',
      },
    ],
    growthHighlights: {
      type: [String],
      default: [],
    },
    summaryText: {
      type: String,
      default: '',
    },
  },
  { timestamps: true }
);

yearlyRecapSchema.index({ owner: 1, year: 1 }, { unique: true });

module.exports = mongoose.model('YearlyRecap', yearlyRecapSchema);
