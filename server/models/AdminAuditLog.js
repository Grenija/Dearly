const mongoose = require('mongoose');

const adminAuditLogSchema = new mongoose.Schema(
  {
    adminId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    adminUsername: {
      type: String,
      default: '',
    },
    adminRole: {
      type: String,
      default: '',
      index: true,
    },
    action: {
      type: String,
      required: true,
      index: true,
    },
    resourceType: {
      type: String,
      default: 'system',
      index: true,
    },
    resourceId: {
      type: String,
      default: '',
    },
    reason: {
      type: String,
      default: '',
      maxlength: 500,
    },
    outcome: {
      type: String,
      enum: ['success', 'failure', 'denied'],
      default: 'success',
      index: true,
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    timestamp: {
      type: Date,
      default: Date.now,
      index: true,
    },
  },
  { timestamps: false }
);

adminAuditLogSchema.index({ timestamp: -1 });
adminAuditLogSchema.index({ action: 1, timestamp: -1 });

module.exports = mongoose.model('AdminAuditLog', adminAuditLogSchema);
