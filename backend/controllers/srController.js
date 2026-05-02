// backend/controllers/srController.js
// Service Request CRUD + completion workflow + Outlook email

import mongoose from 'mongoose';
import SR from '../models/SR.js';
import ActivityLog from '../models/ActivityLog.js';
import User from '../models/User.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { generateSREmail } from '../utils/emailTemplates.js';
import { sendOutlookEmail } from '../utils/microsoftGraph.js';
import { appendSRToCSV } from '../utils/excelSync.js';
import { body, validationResult } from 'express-validator';

export const srValidation = [
  body('customerName').trim().notEmpty().withMessage('Customer name is required'),
  body('activityType').isIn(['Installation', 'Repair', 'Maintenance', 'Training', 'Others']).withMessage('Invalid activity type'),
  body('issueDescription').trim().notEmpty().withMessage('Issue description is required'),
  body('assignedTo').notEmpty().withMessage('Assigned technician is required'),
  body('scheduledDate').isISO8601().withMessage('Valid scheduled date required'),
];

// ─── GET /api/sr - List SRs (filtered by role) ───────────────────────────────
export const getAllSRs = asyncHandler(async (req, res) => {
  const {
    status, technician, startDate, endDate,
    customer, page = 1, limit = 20, search
  } = req.query;

  const filter = {};

  // Technicians only see their own SRs
  if (req.user.role === 'technician') {
    filter.assignedTo = req.user._id;
  } else if (technician) {
    filter.assignedTo = technician;
  }

  if (status) filter.status = status;

  if (startDate || endDate) {
    filter.scheduledDate = {};
    if (startDate) filter.scheduledDate.$gte = new Date(startDate);
    if (endDate) filter.scheduledDate.$lte = new Date(endDate);
  }

  if (customer) {
    filter.customerName = { $regex: customer, $options: 'i' };
  }

  if (search) {
    filter.$or = [
      { srNumber: { $regex: search, $options: 'i' } },
      { customerName: { $regex: search, $options: 'i' } },
      { customerEmail: { $regex: search, $options: 'i' } },
    ];
  }

  const skip = (parseInt(page) - 1) * parseInt(limit);

  const [srs, total] = await Promise.all([
    SR.find(filter)
      .populate('assignedTo', 'name email employeeCode')
      .populate('createdBy', 'name')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit)),
    SR.countDocuments(filter),
  ]);

  res.status(200).json({
    success: true,
    count: srs.length,
    total,
    totalPages: Math.ceil(total / parseInt(limit)),
    currentPage: parseInt(page),
    srs,
  });
});

// ─── GET /api/sr/:id - Get single SR with activity logs ──────────────────────
export const getSRById = asyncHandler(async (req, res) => {
  const sr = await SR.findById(req.params.id)
    .populate('assignedTo', 'name email employeeCode phone')
    .populate('createdBy', 'name email');

  if (!sr) {
    return res.status(404).json({ success: false, message: 'SR not found.' });
  }

  // Technicians can only view their assigned SRs
  if (
    req.user.role === 'technician' &&
    sr.assignedTo._id.toString() !== req.user._id.toString()
  ) {
    return res.status(403).json({ success: false, message: 'Access denied.' });
  }

  // Fetch activity logs for this SR
  const activityLogs = await ActivityLog.find({ srId: sr._id })
    .populate('technician', 'name employeeCode')
    .sort({ activityDate: -1 });

  res.status(200).json({
    success: true,
    sr,
    activityLogs,
  });
});

// ─── POST /api/sr - Create new SR ─────────────────────────────────────────────
export const createSR = asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ success: false, errors: errors.array() });
  }

  // Only admins can create SRs (or adjust as needed)
  const srData = {
    ...req.body,
    createdBy: req.user._id,
  };

  const sr = await SR.create(srData);

  // Append to CSV for Excel sync
  try {
    await appendSRToCSV(sr);
  } catch (err) {
    console.warn('CSV sync warning:', err.message);
  }

  const populated = await SR.findById(sr._id)
    .populate('assignedTo', 'name email employeeCode')
    .populate('createdBy', 'name');

  res.status(201).json({
    success: true,
    message: `SR created: ${sr.srNumber}`,
    sr: populated,
  });
});

// ─── PUT /api/sr/:id - Update SR ──────────────────────────────────────────────
export const updateSR = asyncHandler(async (req, res) => {
  let sr = await SR.findById(req.params.id);

  if (!sr) {
    return res.status(404).json({ success: false, message: 'SR not found.' });
  }

  // Technicians can only update SRs assigned to them, and only certain fields
  if (req.user.role === 'technician') {
    if (sr.assignedTo.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }
    // Technicians can only update: status, notes, solution, majorIssuesFaced
    const allowedFields = ['status', 'notes', 'solution', 'majorIssuesFaced'];
    Object.keys(req.body).forEach((key) => {
      if (!allowedFields.includes(key)) delete req.body[key];
    });
  }

  // Handle completion
  if (req.body.status === 'Completed' && sr.status !== 'Completed') {
    req.body.completedAt = new Date();
  }

  sr = await SR.findByIdAndUpdate(req.params.id, req.body, {
    new: true,
    runValidators: true,
  })
    .populate('assignedTo', 'name email employeeCode phone')
    .populate('createdBy', 'name');

  // Sync to CSV
  try {
    await appendSRToCSV(sr);
  } catch (err) {
    console.warn('CSV sync warning:', err.message);
  }

  res.status(200).json({ success: true, message: 'SR updated.', sr });
});

// ─── POST /api/sr/:id/complete - Mark as Completed + Send Outlook Email ───────
export const completeSR = asyncHandler(async (req, res) => {
  const sr = await SR.findById(req.params.id)
    .populate('assignedTo', 'name email employeeCode phone microsoftTokens')
    .populate('createdBy', 'name email');

  if (!sr) {
    return res.status(404).json({ success: false, message: 'SR not found.' });
  }

  // Permission check
  if (
    req.user.role === 'technician' &&
    sr.assignedTo._id.toString() !== req.user._id.toString()
  ) {
    return res.status(403).json({ success: false, message: 'Access denied.' });
  }

  if (sr.status === 'Completed') {
    return res.status(400).json({ success: false, message: 'SR is already completed.' });
  }

  const { solution, majorIssuesFaced } = req.body;

  // Update SR status
  sr.status = 'Completed';
  sr.completedAt = new Date();
  if (solution) sr.solution = solution;
  if (majorIssuesFaced) sr.majorIssuesFaced = majorIssuesFaced;

  // Generate email content
  const emailContent = generateSREmail(sr);

  // Try to send/draft Outlook email
  let emailResult = { sent: false, draftUrl: null };
  try {
    emailResult = await sendOutlookEmail({
      sr,
      emailContent,
      technicianTokens: sr.assignedTo.microsoftTokens,
    });
    sr.emailSent = emailResult.sent;
    sr.emailSentAt = emailResult.sent ? new Date() : undefined;
    sr.outlookDraftId = emailResult.draftId;
  } catch (emailErr) {
    console.warn('Outlook email warning:', emailErr.message);
    // Don't fail the SR completion because of email failure
  }

  await sr.save();

  // Sync to CSV
  try {
    await appendSRToCSV(sr);
  } catch (err) {
    console.warn('CSV sync warning:', err.message);
  }

  res.status(200).json({
    success: true,
    message: 'SR marked as completed.',
    sr,
    email: emailResult,
    emailHtml: emailContent.html, // Return HTML so frontend can display/copy
  });
});

// ─── DELETE /api/sr/:id - Delete SR (admin only) ─────────────────────────────
export const deleteSR = asyncHandler(async (req, res) => {
  const sr = await SR.findById(req.params.id);

  if (!sr) {
    return res.status(404).json({ success: false, message: 'SR not found.' });
  }

  // Also delete related activity logs
  await ActivityLog.deleteMany({ srId: sr._id });
  await sr.deleteOne();

  res.status(200).json({ success: true, message: 'SR and related logs deleted.' });
});

// ─── GET /api/sr/dashboard/stats - Admin dashboard stats ─────────────────────
export const getDashboardStats = asyncHandler(async (req, res) => {
  const now = new Date();
  const startOfDay = new Date(now.setHours(0, 0, 0, 0));
  const startOfWeek = new Date(now);
  startOfWeek.setDate(now.getDate() - now.getDay());
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

  const [
    totalSRs,
    completedToday,
    completedThisWeek,
    completedThisMonth,
    statusBreakdown,
    techPerformance,
    activityTypeBreakdown,
    recentSRs,
  ] = await Promise.all([
    SR.countDocuments(),
    SR.countDocuments({ status: 'Completed', completedAt: { $gte: startOfDay } }),
    SR.countDocuments({ status: 'Completed', completedAt: { $gte: startOfWeek } }),
    SR.countDocuments({ status: 'Completed', completedAt: { $gte: startOfMonth } }),
    SR.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    SR.aggregate([
      {
        $group: {
          _id: '$assignedTo',
          total: { $sum: 1 },
          completed: { $sum: { $cond: [{ $eq: ['$status', 'Completed'] }, 1, 0] } },
        },
      },
      {
        $lookup: {
          from: 'users',
          localField: '_id',
          foreignField: '_id',
          as: 'technician',
        },
      },
      { $unwind: '$technician' },
      {
        $project: {
          name: '$technician.name',
          employeeCode: '$technician.employeeCode',
          total: 1,
          completed: 1,
        },
      },
      { $sort: { completed: -1 } },
    ]),
    SR.aggregate([{ $group: { _id: '$activityType', count: { $sum: 1 } } }]),
    SR.find()
      .populate('assignedTo', 'name employeeCode')
      .sort({ createdAt: -1 })
      .limit(5),
  ]);

  res.status(200).json({
    success: true,
    stats: {
      totalSRs,
      completedToday,
      completedThisWeek,
      completedThisMonth,
      statusBreakdown,
      techPerformance,
      activityTypeBreakdown,
      recentSRs,
    },
  });
});
