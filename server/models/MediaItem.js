const mongoose = require('mongoose');

const MEDIA_CATEGORIES = ['Movie', 'TV Show', 'Anime', 'Documentary'];
const MEDIA_STATUSES = ['Want to Watch', 'Watching', 'Completed', 'On Hold', 'Dropped'];

const episodeSchema = new mongoose.Schema(
  {
    season: { type: Number, default: 1, min: 1 },
    episode: { type: Number, required: true, min: 1 },
    title: { type: String, default: '' },
    watched: { type: Boolean, default: false },
    watchedAt: { type: Date, default: null },
  },
  { _id: true }
);

const mediaItemSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Title is required'],
      trim: true,
      maxlength: [180, 'Title cannot exceed 180 characters'],
    },
    posterUrl: {
      type: String,
      default: '',
    },
    posterPublicId: {
      type: String,
      default: '',
    },
    category: {
      type: String,
      enum: MEDIA_CATEGORIES,
      default: 'Movie',
      index: true,
    },
    genre: {
      type: String,
      default: 'Drama',
      trim: true,
    },
    customWatchlist: {
      type: String,
      default: '',
      trim: true,
    },
    releaseYear: {
      type: Number,
      default: null,
    },
    status: {
      type: String,
      enum: MEDIA_STATUSES,
      default: 'Want to Watch',
      index: true,
    },
    totalSeasons: { type: Number, default: 1, min: 1 },
    episodeRuntimeMinutes: { type: Number, default: 45, min: 0 },
    totalRuntimeMinutes: { type: Number, default: 110, min: 0 },
    episodes: {
      type: [episodeSchema],
      default: [],
    },
    rating: {
      type: Number,
      default: 0,
      min: 0,
      max: 5,
    },
    review: {
      type: String,
      default: '',
    },
    favoriteCharacters: {
      type: [String],
      default: [],
    },
    favoriteScenes: {
      type: [String],
      default: [],
    },
    memorableQuotes: {
      type: [String],
      default: [],
    },
    notes: {
      type: String,
      default: '',
    },
    dateWatched: {
      type: Date,
      default: null,
    },
    rewatchCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    rewatchHistory: {
      type: [Date],
      default: [],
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

mediaItemSchema.index({ owner: 1, status: 1 });
mediaItemSchema.index({ title: 'text', genre: 'text', review: 'text' });

module.exports = mongoose.model('MediaItem', mediaItemSchema);
module.exports.MEDIA_CATEGORIES = MEDIA_CATEGORIES;
module.exports.MEDIA_STATUSES = MEDIA_STATUSES;
