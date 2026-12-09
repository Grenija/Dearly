const mongoose = require('mongoose');

const voiceNoteSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    recipientUser: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Title is required'],
      trim: true,
      maxlength: [160, 'Title cannot exceed 160 characters'],
    },
    description: {
      type: String,
      default: '',
      maxlength: [600, 'Description cannot exceed 600 characters'],
    },
    category: {
      type: String,
      enum: ['Voice Note', 'Handwritten Letter', 'Audio Diary', 'Affirmation', 'Other'],
      default: 'Voice Note',
      index: true,
    },
    noteType: {
      type: String,
      enum: ['audio', 'letter'],
      default: 'audio',
    },
    audioUrl: {
      type: String,
      default: '',
    },
    publicId: {
      type: String,
      default: '',
    },
    durationSeconds: {
      type: Number,
      default: 0,
    },
    letterContent: {
      type: String,
      default: '',
    },
    paperStyle: {
      type: String,
      enum: ['cream', 'blush', 'lavender', 'parchment'],
      default: 'cream',
    },
    journalEntry: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'JournalEntry',
      default: null,
    },
    recordedAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
    readAt: {
      type: Date,
      default: null,
    },
    isArchivedByRecipient: {
      type: Boolean,
      default: false,
    },
    sizeBytes: {
      type: Number,
      default: 0,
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

voiceNoteSchema.index({ owner: 1, recordedAt: -1 });
voiceNoteSchema.index({ title: 'text', description: 'text', letterContent: 'text' });

module.exports = mongoose.model('VoiceNote', voiceNoteSchema);
