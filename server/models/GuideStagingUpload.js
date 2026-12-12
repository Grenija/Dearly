const mongoose = require('mongoose');

const guideStagingUploadSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    url: {
      type: String,
      required: true,
      trim: true,
    },
    publicId: {
      type: String,
      default: '',
    },
    mediaType: {
      type: String,
      enum: ['image', 'video', 'audio', 'document'],
      required: true,
    },
    mimeType: {
      type: String,
      required: true,
    },
    originalName: {
      type: String,
      default: '',
      maxlength: 200,
    },
    sizeBytes: {
      type: Number,
      default: 0,
    },
    extractedTextSnippet: {
      type: String,
      default: '',
      maxlength: 1800,
    },
    consumedAt: {
      type: Date,
      default: null,
    },
    consumedRecordId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
    },
    consumedDestination: {
      type: String,
      default: '',
    },
    expiresAt: {
      type: Date,
      default: () => new Date(Date.now() + 2 * 60 * 60 * 1000),
      index: { expireAfterSeconds: 0 },
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('GuideStagingUpload', guideStagingUploadSchema);
