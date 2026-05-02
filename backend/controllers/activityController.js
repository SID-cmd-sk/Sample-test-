// backend/controllers/activityController.js
// Activity logs per SR + EOD WhatsApp report

import mongoose from 'mongoose';
import ActivityLog from '../models/ActivityLog.js';
import SR from '../models/SR.js';
import User from '../models/User.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { formatWhatsAppReport } from '../utils/whatsappTemplates.js';
import { sendWhatsAppMessage } from '../utils/whatsappBot.js';
import { body, validationResult } from 'express-validator';
import { format, startOfDay, endOfDay } from 'date-fns';

export const activityValidation = [
  body('srId').notEmpty().withMessage('SR ID is required'),
  body('activityType').isIn(['Installation', 'Repair', 'Maintenance', 'Training', 'Follow-up', 'Remote Support', 'Others']).withMessage('Invalid activity type'),
  body('customerName').trim().notEmpty().withMessage('Customer name is required'),
  body('details').trim().notEmpty().withMessage('Activity details are required'),
];

// ─── GET /api/activities - List activities ────────────────────────────────────
export const getActivities = asyncHandler(async (req, res) => {
  const { srId, date, technicianId } = req.query;
  const filter = {};

  // Technicians only see their own
  if (req.user.role === 'technician') {
    filter.technician = req.user._id;
  } else if (technicianId) {
    filter.technician = technicianId;
  }

  if (srId) filter.srId = srId;

  if (date) {
    const d = new Date(date);
    filter.activityDate = {
      $gte: startOfDay(d),
      $lte: endOfDay(d),
    };
  }

  const activities = await ActivityLog.find(filter)
    .populate('srId', 'srNumber customerName status')
    .populate('technician', 'name employeeCode')
    .sort({ activityDate: -1 });

  res.status(200).json({ success: true, count: activities.length, activities });
});

// ─── POST /api/activities - Create activity log ───────────────────────────────
export const createActivity = asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ success: false, errors: errors.array() });
  }

  const { srId, activityType, customerName, details, timeSpentMinutes, issuesFaced, activityDate } = req.body;

  // Verify SR exists and technician is assigned
  const sr = await SR.findById(srId);
  if (!sr) {
    return res.status(404).json({ success: false, message: 'SR not found.' });
  }

  if (
    req.user.role === 'technician' &&
    sr.assignedTo.toString() !== req.user._id.toString()
  ) {
    return res.status(403).json({ success: false, message: 'You are not assigned to this SR.' });
  }

  const activity = await ActivityLog.create({
    srId,
    technician: req.user._id,
    activityType,
    customerName,
    details,
    timeSpentMinutes: timeSpentMinutes ? parseInt(timeSpentMinutes) : undefined,
    issuesFaced,
    activityDate: activityDate ? new Date(activityDate) : new Date(),
  });

  // Update SR status to In Progress if still Open
  if (sr.status === 'Open') {
    sr.status = 'In Progress';
    await sr.save();
  }

  const populated = await ActivityLog.findById(activity._id)
    .populate('srId', 'srNumber customerName')
    .populate('technician', 'name employeeCode');

  res.status(201).json({ success: true, message: 'Activity logged.', activity: populated });
});

// ─── PUT /api/activities/:id - Update activity ───────────────────────────────
export const updateActivity = asyncHandler(async (req, res) => {
  const activity = await ActivityLog.findById(req.params.id);

  if (!activity) {
    return res.status(404).json({ success: false, message: 'Activity not found.' });
  }

  // Only the technician who created it or admin can update
  if (
    req.user.role === 'technician' &&
    activity.technician.toString() !== req.user._id.toString()
  ) {
    return res.status(403).json({ success: false, message: 'Access denied.' });
  }

  const updated = await ActivityLog.findByIdAndUpdate(req.params.id, req.body, {
    new: true,
    runValidators: true,
  }).populate('srId', 'srNumber customerName').populate('technician', 'name');

  res.status(200).json({ success: true, message: 'Activity updated.', activity: updated });
});

// ─── DELETE /api/activities/:id ───────────────────────────────────────────────
export const deleteActivity = asyncHandler(async (req, res) => {
  const activity = await ActivityLog.findById(req.params.id);

  if (!activity) {
    return res.status(404).json({ success: false, message: 'Activity not found.' });
  }

  if (
    req.user.role === 'technician' &&
    activity.technician.toString() !== req.user._id.toString()
  ) {
    return res.status(403).json({ success: false, message: 'Access denied.' });
  }

  await activity.deleteOne();
  res.status(200).json({ success: true, message: 'Activity deleted.' });
});

// ─── POST /api/activities/send-daily-report - EOD WhatsApp report ─────────────
export const sendDailyReport = asyncHandler(async (req, res) => {
  const { date } = req.body;
  const reportDate = date ? new Date(date) : new Date();

  // Fetch today's activities for this technician
  const activities = await ActivityLog.find({
    technician: req.user._id,
    activityDate: {
      $gte: startOfDay(reportDate),
      $lte: endOfDay(reportDate),
    },
    includeInDailyReport: true,
  })
    .populate('srId', 'srNumber customerName status')
    .sort({ activityDate: 1 });

  if (activities.length === 0) {
    return res.status(400).json({
      success: false,
      message: 'No activities found for today to report.',
    });
  }

  // Get completed SRs count for today
  const completedSRs = await SR.countDocuments({
    assignedTo: req.user._id,
    status: 'Completed',
    completedAt: {
      $gte: startOfDay(reportDate),
      $lte: endOfDay(reportDate),
    },
  });

  // Format the WhatsApp message
  const message = formatWhatsAppReport({
    technician: req.user,
    date: reportDate,
    activities,
    completedSRs,
  });

  // Send via WhatsApp bot
  let whatsappResult = { sent: false, error: null };
  try {
    await sendWhatsAppMessage(process.env.WHATSAPP_GROUP_NAME, message);
    whatsappResult = { sent: true };
  } catch (err) {
    console.warn('WhatsApp send warning:', err.message);
    whatsappResult = { sent: false, error: err.message };
  }

  res.status(200).json({
    success: true,
    message: whatsappResult.sent
      ? 'Daily report sent to WhatsApp group!'
      : 'Report generated but WhatsApp send failed. See preview.',
    reportPreview: message,
    whatsappResult,
    activitiesCount: activities.length,
  });
});

// ─── GET /api/activities/daily-preview - Preview EOD report ──────────────────
export const getDailyReportPreview = asyncHandler(async (req, res) => {
  const { date } = req.query;
  const reportDate = date ? new Date(date) : new Date();

  const activities = await ActivityLog.find({
    technician: req.user._id,
    activityDate: {
      $gte: startOfDay(reportDate),
      $lte: endOfDay(reportDate),
    },
  })
    .populate('srId', 'srNumber customerName')
    .sort({ activityDate: 1 });

  const message = formatWhatsAppReport({
    technician: req.user,
    date: reportDate,
    activities,
    completedSRs: 0,
  });

  res.status(200).json({
    success: true,
    preview: message,
    activitiesCount: activities.length,
  });
});
