const mongoose = require('mongoose');

const memorySchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Memory title is required'],
      trim: true,
      maxlength: [160, 'Title cannot exceed 160 characters'],
    },
    description: {
      type: String,
      default: '',
      maxlength: [1000, 'Description cannot exceed 1000 characters'],
    },
    mediaType: {
      type: String,
      enum: ['photo', 'video'],
      required: true,
      index: true,
    },
    mediaUrl: {
      type: String,
      required: [true, 'Media URL is required'],
    },
    publicId: {
      type: String,
      default: '',
    },
    sizeBytes: {
      type: Number,
      default: 0,
    },
    comparisonMediaUrl: {
      type: String,
      default: '',
    },
    comparisonLabel: {
      type: String,
      default: '',
    },
    album: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Album',
      default: null,
      index: true,
    },
    memoryDate: {
      type: Date,
      default: Date.now,
      index: true,
    },
    location: {
      type: String,
      default: '',
      trim: true,
    },
    locationLat: { type: Number, default: null },
    locationLng: { type: Number, default: null },
    tags: {
      type: [String],
      default: [],
    },
    isFavorite: {
      type: Boolean,
      default: false,
      index: true,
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

memorySchema.index({ owner: 1, memoryDate: -1 });
memorySchema.index({ title: 'text', description: 'text', location: 'text', tags: 'text' });

module.exports = mongoose.model('Memory', memorySchema);
