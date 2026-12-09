const mongoose = require('mongoose');

const timelineItemSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    timeline: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Timeline',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Memory title is required'],
      trim: true,
      maxlength: [160, 'Title cannot exceed 160 characters'],
    },
    caption: {
      type: String,
      default: '',
      maxlength: [1000, 'Caption cannot exceed 1000 characters'],
    },
    eventDate: {
      type: Date,
      default: Date.now,
    },
    dateLabel: {
      type: String,
      default: '',
      trim: true,
    },
    location: {
      type: String,
      default: '',
      trim: true,
    },
    mediaType: {
      type: String,
      enum: ['photo', 'video', 'note'],
      default: 'note',
    },
    mediaUrl: {
      type: String,
      default: '',
    },
    publicId: {
      type: String,
      default: '',
    },
    orderIndex: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true }
);

timelineItemSchema.index({ timeline: 1, orderIndex: 1, eventDate: 1 });

module.exports = mongoose.model('TimelineItem', timelineItemSchema);
