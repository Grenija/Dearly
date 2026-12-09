const mongoose = require('mongoose');

const habitSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Habit title is required'],
      trim: true,
      maxlength: [100, 'Title cannot exceed 100 characters'],
    },
    category: {
      type: String,
      default: 'Self-Care',
      trim: true,
    },
    icon: {
      type: String,
      default: '🌸',
    },
    color: {
      type: String,
      enum: ['blush', 'lavender', 'sage', 'ivory'],
      default: 'blush',
    },
    targetDaysPerWeek: {
      type: Number,
      default: 5,
      min: 1,
      max: 7,
    },
    reminderEnabled: {
      type: Boolean,
      default: false,
    },
    reminderTime: {
      type: String,
      default: '09:00',
    },
    isArchived: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

habitSchema.index({ owner: 1, isArchived: 1 });

module.exports = mongoose.model('Habit', habitSchema);
