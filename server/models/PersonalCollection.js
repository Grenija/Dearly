const mongoose = require('mongoose');

const personalCollectionSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Item title is required'],
      trim: true,
      maxlength: [160, 'Title cannot exceed 160 characters'],
    },
    category: {
      type: String,
      required: true,
      default: 'Cafés',
      trim: true,
      index: true,
    },
    notes: {
      type: String,
      default: '',
      maxlength: [1000, 'Notes cannot exceed 1000 characters'],
    },
    imageUrl: {
      type: String,
      default: '',
    },
    imagePublicId: {
      type: String,
      default: '',
    },
    location: {
      type: String,
      default: '',
      trim: true,
    },
    tags: {
      type: [String],
      default: [],
    },
    isFavorite: {
      type: Boolean,
      default: true,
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

personalCollectionSchema.index({ owner: 1, category: 1 });
personalCollectionSchema.index({ title: 'text', notes: 'text', tags: 'text' });

module.exports = mongoose.model('PersonalCollection', personalCollectionSchema);
