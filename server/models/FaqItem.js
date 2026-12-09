const mongoose = require('mongoose');

const faqItemSchema = new mongoose.Schema(
  {
    question: {
      type: String,
      required: [true, 'Question is required'],
      trim: true,
      maxlength: 240,
    },
    answer: {
      type: String,
      required: [true, 'Answer is required'],
      trim: true,
      maxlength: 3000,
    },
    category: {
      type: String,
      required: true,
      trim: true,
      default: 'Getting Started',
      index: true,
    },
    relatedFeature: {
      type: String,
      default: '',
      trim: true,
    },
    relatedRoute: {
      type: String,
      default: '',
      trim: true,
    },
    steps: {
      type: [String],
      default: [],
    },
    published: {
      type: Boolean,
      default: true,
      index: true,
    },
    order: {
      type: Number,
      default: 0,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  { timestamps: true }
);

faqItemSchema.index({ category: 1, published: 1, order: 1 });

module.exports = mongoose.model('FaqItem', faqItemSchema);
