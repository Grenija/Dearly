const mongoose = require('mongoose');
const crypto = require('crypto');

const timelineSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Timeline title is required'],
      trim: true,
      maxlength: [160, 'Title cannot exceed 160 characters'],
    },
    description: {
      type: String,
      default: '',
      maxlength: [600, 'Description cannot exceed 600 characters'],
    },
    coverUrl: {
      type: String,
      default: '',
    },
    coverPublicId: {
      type: String,
      default: '',
    },
    visibility: {
      type: String,
      enum: ['only_me', 'private', 'followers', 'public', 'unlisted', 'selected_people'],
      default: 'private',
      index: true,
    },
    allowedUsers: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    shareSlug: {
      type: String,
      unique: true,
      sparse: true,
    },
  },
  { timestamps: true }
);

timelineSchema.pre('save', function ensureSlug(next) {
  if (!this.shareSlug) {
    const clean = (this.title || 'timeline')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 32);
    this.shareSlug = `${clean || 'memory'}-${crypto.randomBytes(4).toString('hex')}`;
  }
  next();
});

timelineSchema.index({ owner: 1, createdAt: -1 });
timelineSchema.index({ title: 'text', description: 'text' });

module.exports = mongoose.model('Timeline', timelineSchema);
