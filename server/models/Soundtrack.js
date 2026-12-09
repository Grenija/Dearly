const mongoose = require('mongoose');

const soundtrackSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Song title is required'],
      trim: true,
      maxlength: [160, 'Song title cannot exceed 160 characters'],
    },
    artist: {
      type: String,
      required: [true, 'Artist is required'],
      trim: true,
      maxlength: [140, 'Artist cannot exceed 140 characters'],
    },
    albumArtUrl: {
      type: String,
      default: '',
    },
    spotifyUrl: {
      type: String,
      default: '',
      trim: true,
    },
    youtubeUrl: {
      type: String,
      default: '',
      trim: true,
    },
    playlistName: {
      type: String,
      default: 'Everyday Sanctuary',
      trim: true,
      index: true,
    },
    associatedMemoryTitle: {
      type: String,
      default: '',
      trim: true,
    },
    journalEntry: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'JournalEntry',
      default: null,
    },
    memoryDate: {
      type: Date,
      default: Date.now,
      index: true,
    },
    notes: {
      type: String,
      default: '',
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

soundtrackSchema.index({ owner: 1, memoryDate: -1 });

module.exports = mongoose.model('Soundtrack', soundtrackSchema);
