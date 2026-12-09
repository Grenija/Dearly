const mongoose = require('mongoose');

const reactionSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    targetType: {
      type: String,
      enum: [
        'memory',
        'journal',
        'memoryJar',
        'chapter',
        'littleThing',
        'book',
        'media',
        'milestone',
        'timeline',
        'profile',
      ],
      required: true,
    },
    targetId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      index: true,
    },
    targetOwner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    reactionType: {
      type: String,
      enum: ['heart', 'sparkle', 'hug', 'star'],
      default: 'heart',
    },
  },
  { timestamps: true }
);

reactionSchema.index({ user: 1, targetType: 1, targetId: 1 }, { unique: true });
reactionSchema.index({ targetType: 1, targetId: 1 });

module.exports = mongoose.model('Reaction', reactionSchema);
