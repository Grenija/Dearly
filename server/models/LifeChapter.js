const mongoose = require('mongoose');

const lifeChapterSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Chapter title is required'],
      trim: true,
      maxlength: [160, 'Title cannot exceed 160 characters'],
    },
    description: {
      type: String,
      default: '',
      maxlength: [1000, 'Description cannot exceed 1000 characters'],
    },
    coverUrl: {
      type: String,
      default: '',
    },
    coverPublicId: {
      type: String,
      default: '',
    },
    startDate: {
      type: Date,
      default: null,
    },
    endDate: {
      type: Date,
      default: null,
    },
    journalEntries: [{ type: mongoose.Schema.Types.ObjectId, ref: 'JournalEntry' }],
    albums: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Album' }],
    memories: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Memory' }],
    milestones: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Milestone' }],
    books: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Book' }],
    mediaItems: [{ type: mongoose.Schema.Types.ObjectId, ref: 'MediaItem' }],
    achievements: {
      type: [String],
      default: [],
    },
    favoriteQuotes: {
      type: [String],
      default: [],
    },
    closingReflection: {
      type: String,
      default: '',
    },
    orderIndex: {
      type: Number,
      default: 0,
    },
    isArchived: {
      type: Boolean,
      default: false,
      index: true,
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

lifeChapterSchema.index({ owner: 1, orderIndex: 1, startDate: 1 });

module.exports = mongoose.model('LifeChapter', lifeChapterSchema);
