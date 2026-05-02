// backend/controllers/userController.js
// Admin: CRUD for users (technicians)

import User from '../models/User.js';
import SR from '../models/SR.js';
import ActivityLog from '../models/ActivityLog.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { body, validationResult } from 'express-validator';

export const createUserValidation = [
  body('name').trim().notEmpty().withMessage('Name is required'),
  body('email').isEmail().normalizeEmail().withMessage('Valid email required'),
  body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
  body('role').optional().isIn(['technician', 'admin']).withMessage('Invalid role'),
  body('employeeCode').optional().trim(),
  body('phone').optional().trim(),
];

// ─── GET /api/users - Get all users (admin) ───────────────────────────────────
export const getAllUsers = asyncHandler(async (req, res) => {
  const users = await User.find({ isActive: true })
    .select('-password')
    .sort({ createdAt: -1 });

  res.status(200).json({ success: true, count: users.length, users });
});

// ─── GET /api/users/technicians - List technicians for dropdown ───────────────
export const getTechnicians = asyncHandler(async (req, res) => {
  const technicians = await User.find({ role: 'technician', isActive: true })
    .select('name email employeeCode phone')
    .sort({ name: 1 });

  res.status(200).json({ success: true, technicians });
});

// ─── GET /api/users/:id - Get single user ────────────────────────────────────
export const getUserById = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id).select('-password');

  if (!user) {
    return res.status(404).json({ success: false, message: 'User not found.' });
  }

  // Technicians can only view their own profile
  if (req.user.role === 'technician' && req.user._id.toString() !== req.params.id) {
    return res.status(403).json({ success: false, message: 'Access denied.' });
  }

  res.status(200).json({ success: true, user });
});

// ─── POST /api/users - Create user (admin only) ───────────────────────────────
export const createUser = asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ success: false, errors: errors.array() });
  }

  const { name, email, password, role, employeeCode, phone } = req.body;

  const existingUser = await User.findOne({ email });
  if (existingUser) {
    return res.status(409).json({ success: false, message: 'Email already registered.' });
  }

  const user = await User.create({ name, email, password, role, employeeCode, phone });

  res.status(201).json({
    success: true,
    message: 'User created successfully.',
    user: {
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      employeeCode: user.employeeCode,
    },
  });
});

// ─── PUT /api/users/:id - Update user ────────────────────────────────────────
export const updateUser = asyncHandler(async (req, res) => {
  const { name, email, role, employeeCode, phone, isActive } = req.body;

  // Technicians can only update their own basic info
  if (req.user.role === 'technician') {
    if (req.user._id.toString() !== req.params.id) {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }
    // Technicians cannot change role or active status
    delete req.body.role;
    delete req.body.isActive;
  }

  const user = await User.findByIdAndUpdate(
    req.params.id,
    { name, email, role, employeeCode, phone, isActive },
    { new: true, runValidators: true }
  ).select('-password');

  if (!user) {
    return res.status(404).json({ success: false, message: 'User not found.' });
  }

  res.status(200).json({ success: true, message: 'User updated.', user });
});

// ─── DELETE /api/users/:id - Deactivate user (admin only) ────────────────────
export const deleteUser = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);

  if (!user) {
    return res.status(404).json({ success: false, message: 'User not found.' });
  }

  // Soft delete - deactivate instead of removing
  user.isActive = false;
  await user.save();

  res.status(200).json({ success: true, message: 'User deactivated successfully.' });
});

// ─── GET /api/users/:id/stats - Technician performance stats ─────────────────
export const getUserStats = asyncHandler(async (req, res) => {
  const userId = req.params.id;

  // Ensure technician can only see their own stats
  if (req.user.role === 'technician' && req.user._id.toString() !== userId) {
    return res.status(403).json({ success: false, message: 'Access denied.' });
  }

  const [srStats, activityStats] = await Promise.all([
    SR.aggregate([
      { $match: { assignedTo: new mongoose.Types.ObjectId(userId) } },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
        },
      },
    ]),
    ActivityLog.aggregate([
      { $match: { technician: new mongoose.Types.ObjectId(userId) } },
      {
        $group: {
          _id: null,
          totalActivities: { $sum: 1 },
          totalTimeMinutes: { $sum: '$timeSpentMinutes' },
        },
      },
    ]),
  ]);

  res.status(200).json({
    success: true,
    stats: {
      srStats,
      activityStats: activityStats[0] || { totalActivities: 0, totalTimeMinutes: 0 },
    },
  });
});

// Need mongoose import for ObjectId
import mongoose from 'mongoose';
