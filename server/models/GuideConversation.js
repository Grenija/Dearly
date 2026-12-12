const mongoose = require('mongoose');

const guideActionSchema = new mongoose.Schema(
  {
    label: { type: String, required: true },
    type: {
      type: String,
      enum: ['navigate', 'prompt', 'tutorial', 'help', 'prepare_destination', 'workflow_option'],
      default: 'navigate',
    },
    target: { type: String, default: '' },
    payload: { type: mongoose.Schema.Types.Mixed, default: null },
  },
  { _id: false }
);

const messageAttachmentSchema = new mongoose.Schema(
  {
    stagingId: { type: mongoose.Schema.Types.ObjectId, ref: 'GuideStagingUpload', default: null },
    originalName: { type: String, default: '' },
    mediaType: { type: String, enum: ['image', 'video', 'audio', 'document'], required: true },
    mimeType: { type: String, default: '' },
    sizeBytes: { type: Number, default: 0 },
    url: { type: String, default: '' },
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
    attachments: {
      type: [messageAttachmentSchema],
      default: [],
    },
    expression: {
      type: String,
      default: 'happy',
    },
    personality: {
      type: String,
      default: 'Sweetheart',
    },
    provider: {
      type: String,
      default: 'lumi',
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

const pendingActionSchema = new mongoose.Schema(
  {
    destination: { type: String, default: '' },
    attachmentIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'GuideStagingUpload' }],
    draft: { type: mongoose.Schema.Types.Mixed, default: null },
    status: {
      type: String,
      enum: ['idle', 'awaiting_details', 'awaiting_confirmation', 'confirmed', 'cancelled'],
      default: 'idle',
    },
    updatedAt: { type: Date, default: Date.now },
  },
  { _id: false }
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
      default: 'Lumi Conversation',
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
    pendingAction: {
      type: pendingActionSchema,
      default: () => ({ status: 'idle', attachmentIds: [], destination: '', draft: null }),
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
