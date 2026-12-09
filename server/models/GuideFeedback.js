const mongoose = require('mongoose');

const guideFeedbackSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    conversationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'GuideConversation',
      default: null,
    },
    messageId: {
      type: String,
      default: '',
    },
    rating: {
      type: String,
      enum: ['helpful', 'unhelpful', 'report', 'suggestion'],
      required: true,
    },
    comment: {
      type: String,
      default: '',
      maxlength: 800,
    },
    promptContext: {
      type: String,
      default: '',
      maxlength: 400,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('GuideFeedback', guideFeedbackSchema);
