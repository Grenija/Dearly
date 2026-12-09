const mongoose = require('mongoose');

const emailLogSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    recipientMasked: {
      type: String,
      default: '',
    },
    recipientDomain: {
      type: String,
      default: '',
      index: true,
    },
    type: {
      type: String,
      enum: ['verification', 'password_reset', 'unlock_alert', 'admin_trigger', 'test', 'other'],
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: ['sent', 'failed'],
      required: true,
      index: true,
    },
    provider: {
      type: String,
      default: 'smtp',
    },
    errorCode: {
      type: String,
      default: '',
    },
    errorMessage: {
      type: String,
      default: '',
      maxlength: 300,
    },
  },
  { timestamps: true }
);

emailLogSchema.index({ createdAt: -1 });

module.exports = mongoose.model('EmailLog', emailLogSchema);
