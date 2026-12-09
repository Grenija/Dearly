const mongoose = require('mongoose');

const habitLogSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    habit: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Habit',
      required: true,
      index: true,
    },
    dateKey: {
      type: String, // YYYY-MM-DD
      required: true,
    },
    completed: {
      type: Boolean,
      default: true,
    },
    note: {
      type: String,
      default: '',
    },
  },
  { timestamps: true }
);

habitLogSchema.index({ habit: 1, dateKey: 1 }, { unique: true });
habitLogSchema.index({ owner: 1, dateKey: -1 });

module.exports = mongoose.model('HabitLog', habitLogSchema);
