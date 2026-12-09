const mongoose = require('mongoose');

const bucketListSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Goal title is required'],
      trim: true,
      maxlength: [160, 'Title cannot exceed 160 characters'],
    },
    description: {
      type: String,
      default: '',
      maxlength: [1000, 'Description cannot exceed 1000 characters'],
    },
    category: {
      type: String,
      default: 'Travel & Adventure',
      trim: true,
    },
    priority: {
      type: String,
      enum: ['Dreamy', 'Soon', 'Someday'],
      default: 'Soon',
    },
    targetDate: {
      type: Date,
      default: null,
    },
    photoUrl: {
      type: String,
      default: '',
    },
    photoPublicId: {
      type: String,
      default: '',
    },
    progress: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },
    isCompleted: {
      type: Boolean,
      default: false,
      index: true,
    },
    completedAt: {
      type: Date,
      default: null,
    },
    reflection: {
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
    deletedAt: {
      type: Date,
      default: null,
      index: true,
    },
  },
  { timestamps: true }
);

bucketListSchema.index({ owner: 1, isCompleted: 1 });

module.exports = mongoose.model('BucketList', bucketListSchema);
