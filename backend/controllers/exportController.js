// backend/controllers/exportController.js
// Admin export: CSV/Excel sync, full data export

import { asyncHandler } from '../middleware/errorHandler.js';
import SR from '../models/SR.js';
import ActivityLog from '../models/ActivityLog.js';
import { exportSRsToExcel, exportActivitiesToExcel } from '../utils/excelSync.js';
import { format } from 'date-fns';

// ─── GET /api/export/srs - Export SRs to Excel/CSV ───────────────────────────
export const exportSRs = asyncHandler(async (req, res) => {
  const { startDate, endDate, status, technician, format: fmt = 'xlsx' } = req.query;

  const filter = {};
  if (status) filter.status = status;
  if (technician) filter.assignedTo = technician;
  if (startDate || endDate) {
    filter.scheduledDate = {};
    if (startDate) filter.scheduledDate.$gte = new Date(startDate);
    if (endDate) filter.scheduledDate.$lte = new Date(endDate);
  }

  const srs = await SR.find(filter)
    .populate('assignedTo', 'name employeeCode email')
    .populate('createdBy', 'name')
    .sort({ createdAt: -1 });

  const { buffer, filename } = await exportSRsToExcel(srs, fmt);

  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.setHeader(
    'Content-Type',
    fmt === 'csv' ? 'text/csv' : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  );
  res.send(buffer);
});

// ─── GET /api/export/activities - Export activity logs ───────────────────────
export const exportActivities = asyncHandler(async (req, res) => {
  const { startDate, endDate, technician, format: fmt = 'xlsx' } = req.query;

  const filter = {};
  if (technician) filter.technician = technician;
  if (startDate || endDate) {
    filter.activityDate = {};
    if (startDate) filter.activityDate.$gte = new Date(startDate);
    if (endDate) filter.activityDate.$lte = new Date(endDate);
  }

  const activities = await ActivityLog.find(filter)
    .populate('technician', 'name employeeCode')
    .populate('srId', 'srNumber customerName status')
    .sort({ activityDate: -1 });

  const { buffer, filename } = await exportActivitiesToExcel(activities, fmt);

  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.setHeader(
    'Content-Type',
    fmt === 'csv' ? 'text/csv' : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  );
  res.send(buffer);
});

// ─── GET /api/export/daily-report - Today's summary report ───────────────────
export const exportDailyReport = asyncHandler(async (req, res) => {
  const today = new Date();
  const startOfDay = new Date(today.setHours(0, 0, 0, 0));
  const endOfDay = new Date(today.setHours(23, 59, 59, 999));

  const [srs, activities] = await Promise.all([
    SR.find({ createdAt: { $gte: startOfDay, $lte: endOfDay } })
      .populate('assignedTo', 'name employeeCode'),
    ActivityLog.find({ activityDate: { $gte: startOfDay, $lte: endOfDay } })
      .populate('technician', 'name employeeCode')
      .populate('srId', 'srNumber customerName'),
  ]);

  const dateStr = format(new Date(), 'yyyy-MM-dd');
  const { buffer, filename } = await exportSRsToExcel(srs, 'xlsx', `daily_report_${dateStr}`);

  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.send(buffer);
});
