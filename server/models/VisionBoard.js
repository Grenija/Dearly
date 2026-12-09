const mongoose = require('mongoose');

const boardItemSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    itemType: {
      type: String,
      enum: ['image', 'quote', 'affirmation', 'goal', 'sticker'],
      required: true,
    },
    text: { type: String, default: '' },
    imageUrl: { type: String, default: '' },
    publicId: { type: String, default: '' },
    stickerIcon: { type: String, default: '✨' },
    color: { type: String, default: 'blush' },
    x: { type: Number, default: 20 },
    y: { type: Number, default: 20 },
  },
  { _id: false }
);

const visionBoardSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Board title is required'],
      trim: true,
      maxlength: [140, 'Title cannot exceed 140 characters'],
    },
    year: {
      type: Number,
      default: () => new Date().getFullYear(),
      index: true,
    },
    background: {
      type: String,
      enum: ['blush-linen', 'ivory-paper', 'lavender-mist', 'sage-canvas'],
      default: 'blush-linen',
    },
    items: {
      type: [boardItemSchema],
      default: [],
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

visionBoardSchema.index({ owner: 1, year: -1 });

module.exports = mongoose.model('VisionBoard', visionBoardSchema);
