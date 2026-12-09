const mongoose = require('mongoose');

const BOOK_STATUSES = [
  'Want to Read',
  'Currently Reading',
  'Completed',
  'On Hold',
  'Abandoned',
];

const bookSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Book title is required'],
      trim: true,
      maxlength: [180, 'Book title cannot exceed 180 characters'],
    },
    author: {
      type: String,
      required: [true, 'Author name is required'],
      trim: true,
      maxlength: [140, 'Author cannot exceed 140 characters'],
    },
    coverUrl: {
      type: String,
      default: '',
    },
    coverPublicId: {
      type: String,
      default: '',
    },
    genre: {
      type: String,
      default: 'Fiction',
      trim: true,
    },
    customShelf: {
      type: String,
      default: '',
      trim: true,
    },
    status: {
      type: String,
      enum: BOOK_STATUSES,
      default: 'Want to Read',
      index: true,
    },
    startDate: {
      type: Date,
      default: null,
    },
    completionDate: {
      type: Date,
      default: null,
    },
    currentPage: {
      type: Number,
      default: 0,
      min: 0,
    },
    totalPages: {
      type: Number,
      default: 0,
      min: 0,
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
    favoriteQuotes: {
      type: [String],
      default: [],
    },
    quotedItems: [
      {
        text: { type: String, required: true },
        page: { type: Number, default: null },
      },
    ],
    readingSessions: [
      {
        date: { type: Date, default: Date.now },
        minutes: { type: Number, default: 0 },
        pagesRead: { type: Number, default: 0 },
      },
    ],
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
  { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } }
);

bookSchema.virtual('progressPercent').get(function getProgressPercent() {
  if (!this.totalPages || this.totalPages <= 0) {
    return this.status === 'Completed' ? 100 : 0;
  }
  return Math.min(100, Math.round((this.currentPage / this.totalPages) * 100));
});

bookSchema.index({ owner: 1, status: 1 });
bookSchema.index({ title: 'text', author: 'text', genre: 'text', review: 'text' });

module.exports = mongoose.model('Book', bookSchema);
module.exports.BOOK_STATUSES = BOOK_STATUSES;
