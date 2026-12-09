const mongoose = require('mongoose');

const guideActionSchema = new mongoose.Schema(
  {
    label: { type: String, required: true },
    type: { type: String, enum: ['navigate', 'prompt', 'tutorial', 'help'], default: 'navigate' },
    target: { type: String, default: '' },
  },
  { _id: false }
);

const guideMessageSchema = new mongoose.Schema(
  {
    role: {
      type: String,
      enum: ['user', 'assistant'],
      required: true,
    },
    content: {
      type: String,
      required: true,
      maxlength: 4000,
    },
    actions: {
      type: [guideActionSchema],
      default: [],
    },
    suggestions: {
      type: [String],
      default: [],
    },
    tutorialId: {
      type: String,
      default: null,
    },
    contextTopic: {
      type: String,
      default: '',
    },
    feedback: {
      type: String,
      enum: ['helpful', 'unhelpful', null],
      default: null,
    },
    timestamp: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true }
);

const guideConversationSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: {
      type: String,
      default: 'Dearly Guide Chat',
      maxlength: 120,
      trim: true,
    },
    lastTopic: {
      type: String,
      default: '',
    },
    lastRoute: {
      type: String,
      default: '/app',
    },
    messages: {
      type: [guideMessageSchema],
      default: [],
    },
    deletedAt: {
      type: Date,
      default: null,
      index: true,
    },
  },
  { timestamps: true }
);

guideConversationSchema.index({ user: 1, deletedAt: 1, updatedAt: -1 });

module.exports = mongoose.model('GuideConversation', guideConversationSchema);
