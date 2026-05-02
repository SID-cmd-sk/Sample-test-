// backend/models/ActivityLog.js
// Activity logs that technicians add per SR per day

import mongoose from 'mongoose';

const activityLogSchema = new mongoose.Schema(
  {
    // ─── Relationship ────────────────────────────────────────────────────────
    srId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'SR',
      required: [true, 'SR reference is required'],
    },
    technician: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Technician reference is required'],
    },

    // ─── Activity Details ─────────────────────────────────────────────────────
    activityDate: {
      type: Date,
      required: [true, 'Activity date is required'],
      default: () => new Date(),
    },
    activityType: {
      type: String,
      required: [true, 'Activity type is required'],
      enum: ['Installation', 'Repair', 'Maintenance', 'Training', 'Follow-up', 'Remote Support', 'Others'],
    },
    customerName: {
      type: String,
      required: [true, 'Customer name is required'],
      trim: true,
    },
    details: {
      type: String,
      required: [true, 'Activity details are required'],
      trim: true,
    },
    timeSpentMinutes: {
      type: Number,
      min: [1, 'Time spent must be at least 1 minute'],
      max: [1440, 'Time spent cannot exceed 1440 minutes (24 hours)'],
    },
    issuesFaced: {
      type: String,
      trim: true,
    },

    // ─── For WhatsApp daily report ───────────────────────────────────────────
    includeInDailyReport: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

// ─── Index for EOD report queries ─────────────────────────────────────────────
activityLogSchema.index({ technician: 1, activityDate: -1 });
activityLogSchema.index({ srId: 1, activityDate: -1 });

const ActivityLog = mongoose.model('ActivityLog', activityLogSchema);
export default ActivityLog;
