// backend/models/SR.js
// Service Request schema - core business model

import mongoose from 'mongoose';
import { format } from 'date-fns';

const srSchema = new mongoose.Schema(
  {
    // ─── Auto-generated SR Number (e.g. SR-20260501-001) ───────────────────
    srNumber: {
      type: String,
      unique: true,
      // Generated in pre-validate hook below
    },

    // ─── Customer Details ───────────────────────────────────────────────────
    customerName: {
      type: String,
      required: [true, 'Customer name is required'],
      trim: true,
    },
    customerEmail: {
      type: String,
      trim: true,
      lowercase: true,
      match: [/^\S+@\S+\.\S+$/, 'Please enter a valid email'],
    },
    customerPhone: {
      type: String,
      trim: true,
    },
    customerContact: {
      type: String,
      trim: true,
      // e.g. "Mr. Deepak Dhiman"
    },
    customerCompany: {
      type: String,
      trim: true,
    },

    // ─── Activity Details ────────────────────────────────────────────────────
    activityType: {
      type: String,
      required: [true, 'Activity type is required'],
      enum: ['Installation', 'Repair', 'Maintenance', 'Training', 'Others'],
    },
    issueDescription: {
      type: String,
      required: [true, 'Issue description is required'],
      trim: true,
    },
    solution: {
      type: String,
      trim: true,
    },

    // ─── Assignment ──────────────────────────────────────────────────────────
    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Assigned technician is required'],
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },

    // ─── Scheduling ──────────────────────────────────────────────────────────
    scheduledDate: {
      type: Date,
      required: [true, 'Scheduled date is required'],
    },
    completedAt: {
      type: Date,
    },

    // ─── Status ──────────────────────────────────────────────────────────────
    status: {
      type: String,
      enum: ['Open', 'In Progress', 'Completed', 'Cancelled'],
      default: 'Open',
    },

    // ─── Notes ───────────────────────────────────────────────────────────────
    notes: {
      type: String,
      trim: true,
    },
    majorIssuesFaced: {
      type: String,
      trim: true,
    },

    // ─── Email tracking ──────────────────────────────────────────────────────
    emailSent: {
      type: Boolean,
      default: false,
    },
    emailSentAt: {
      type: Date,
    },
    outlookDraftId: {
      type: String, // Store the Outlook draft message ID
    },

    // ─── Tags / Priority ─────────────────────────────────────────────────────
    priority: {
      type: String,
      enum: ['Low', 'Medium', 'High', 'Critical'],
      default: 'Medium',
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// ─── Pre-validate Hook: Auto-generate SR Number ───────────────────────────────
srSchema.pre('validate', async function (next) {
  if (!this.isNew || this.srNumber) return next();

  try {
    const today = new Date();
    const dateStr = format(today, 'yyyy-MM-dd').replace(/-/g, '');

    // Find the last SR created today to get the sequence number
    const startOfDay = new Date(today.setHours(0, 0, 0, 0));
    const endOfDay = new Date(today.setHours(23, 59, 59, 999));

    const count = await mongoose.model('SR').countDocuments({
      createdAt: { $gte: startOfDay, $lte: endOfDay },
    });

    // Format: SR-20260501-001
    const seq = String(count + 1).padStart(3, '0');
    this.srNumber = `SR-${dateStr}-${seq}`;
  } catch (err) {
    return next(err);
  }

  next();
});

// ─── Virtual: Activity logs count (populated separately) ─────────────────────
srSchema.virtual('activityLogs', {
  ref: 'ActivityLog',
  localField: '_id',
  foreignField: 'srId',
});

// ─── Index for performance ────────────────────────────────────────────────────
srSchema.index({ status: 1, assignedTo: 1 });
srSchema.index({ scheduledDate: -1 });
srSchema.index({ createdAt: -1 });
srSchema.index({ srNumber: 1 });

const SR = mongoose.model('SR', srSchema);
export default SR;
