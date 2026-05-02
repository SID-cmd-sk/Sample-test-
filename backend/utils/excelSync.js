// backend/utils/excelSync.js
// Sync SR data to CSV/Excel for easy import in Excel/Power Query

import { writeFile, mkdir, readFile, appendFile } from 'fs/promises';
import { existsSync } from 'fs';
import { join, dirname } from 'path';
import { format } from 'date-fns';

// We use the 'xlsx' package for Excel export
let XLSX;
try {
  const xlsxModule = await import('xlsx');
  XLSX = xlsxModule.default || xlsxModule;
} catch {
  console.warn('xlsx package not available - Excel export will use CSV fallback');
}

const EXPORTS_PATH = process.env.EXPORTS_PATH || './exports';

// Ensure exports directory exists
const ensureExportsDir = async () => {
  if (!existsSync(EXPORTS_PATH)) {
    await mkdir(EXPORTS_PATH, { recursive: true });
  }
};

/**
 * Append/update SR row in the master CSV file
 * This CSV can be imported into Excel or used with Power Query
 */
export const appendSRToCSV = async (sr) => {
  await ensureExportsDir();

  const csvPath = join(EXPORTS_PATH, 'sr_data.csv');

  // SR row data
  const row = {
    'SR Number': sr.srNumber,
    'Customer Name': sr.customerName,
    'Customer Email': sr.customerEmail || '',
    'Customer Phone': sr.customerPhone || '',
    'Customer Company': sr.customerCompany || '',
    'Activity Type': sr.activityType,
    'Issue Description': (sr.issueDescription || '').replace(/\n/g, ' '),
    'Solution': (sr.solution || '').replace(/\n/g, ' '),
    'Assigned To': sr.assignedTo?.name || sr.assignedTo,
    'Employee Code': sr.assignedTo?.employeeCode || '',
    'Status': sr.status,
    'Priority': sr.priority,
    'Scheduled Date': sr.scheduledDate ? format(new Date(sr.scheduledDate), 'dd/MM/yyyy') : '',
    'Completed At': sr.completedAt ? format(new Date(sr.completedAt), 'dd/MM/yyyy HH:mm') : '',
    'Major Issues': (sr.majorIssuesFaced || '').replace(/\n/g, ' '),
    'Email Sent': sr.emailSent ? 'Yes' : 'No',
    'Created At': format(new Date(sr.createdAt), 'dd/MM/yyyy HH:mm'),
    'Updated At': format(new Date(sr.updatedAt || new Date()), 'dd/MM/yyyy HH:mm'),
  };

  // Write header if file doesn't exist
  if (!existsSync(csvPath)) {
    const header = Object.keys(row).join(',') + '\n';
    await writeFile(csvPath, header, 'utf-8');
  }

  // Append the row
  const values = Object.values(row)
    .map((v) => `"${String(v).replace(/"/g, '""')}"`)
    .join(',');
  await appendFile(csvPath, values + '\n', 'utf-8');
};

/**
 * Export SRs to Excel or CSV buffer
 * @param {Array} srs - SR documents
 * @param {string} fmt - 'xlsx' or 'csv'
 * @param {string} baseName - Optional filename base
 * @returns {{ buffer: Buffer, filename: string }}
 */
export const exportSRsToExcel = async (srs, fmt = 'xlsx', baseName = 'sr_export') => {
  await ensureExportsDir();

  const dateStr = format(new Date(), 'yyyy-MM-dd');
  const rows = srs.map((sr) => ({
    'SR Number': sr.srNumber,
    'Customer Name': sr.customerName,
    'Customer Email': sr.customerEmail || '',
    'Customer Phone': sr.customerPhone || '',
    'Customer Company': sr.customerCompany || '',
    'Activity Type': sr.activityType,
    'Issue Description': sr.issueDescription || '',
    'Solution': sr.solution || '',
    'Assigned Technician': sr.assignedTo?.name || '',
    'Employee Code': sr.assignedTo?.employeeCode || '',
    'Status': sr.status,
    'Priority': sr.priority,
    'Scheduled Date': sr.scheduledDate ? format(new Date(sr.scheduledDate), 'dd/MM/yyyy') : '',
    'Completed Date': sr.completedAt ? format(new Date(sr.completedAt), 'dd/MM/yyyy') : '',
    'Email Sent': sr.emailSent ? 'Yes' : 'No',
    'Notes': sr.notes || '',
    'Major Issues': sr.majorIssuesFaced || '',
    'Created At': format(new Date(sr.createdAt), 'dd/MM/yyyy HH:mm'),
  }));

  if (fmt === 'csv' || !XLSX) {
    // CSV fallback
    const header = Object.keys(rows[0] || {}).join(',');
    const body = rows.map((row) =>
      Object.values(row)
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(',')
    );
    const csv = [header, ...body].join('\n');
    return {
      buffer: Buffer.from(csv, 'utf-8'),
      filename: `${baseName}_${dateStr}.csv`,
    };
  }

  // Excel
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(rows);

  // Auto-width columns
  const colWidths = Object.keys(rows[0] || {}).map((key) => ({
    wch: Math.max(key.length, ...rows.map((r) => String(r[key] || '').length)) + 2,
  }));
  ws['!cols'] = colWidths;

  XLSX.utils.book_append_sheet(wb, ws, 'Service Requests');

  const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
  return { buffer, filename: `${baseName}_${dateStr}.xlsx` };
};

/**
 * Export activity logs to Excel
 */
export const exportActivitiesToExcel = async (activities, fmt = 'xlsx') => {
  const dateStr = format(new Date(), 'yyyy-MM-dd');
  const rows = activities.map((act) => ({
    'SR Number': act.srId?.srNumber || '',
    'Customer Name': act.customerName,
    'Technician': act.technician?.name || '',
    'Employee Code': act.technician?.employeeCode || '',
    'Activity Type': act.activityType,
    'Details': act.details,
    'Time Spent (mins)': act.timeSpentMinutes || '',
    'Issues Faced': act.issuesFaced || '',
    'Activity Date': act.activityDate ? format(new Date(act.activityDate), 'dd/MM/yyyy HH:mm') : '',
  }));

  if (fmt === 'csv' || !XLSX) {
    const header = Object.keys(rows[0] || {}).join(',');
    const body = rows.map((row) =>
      Object.values(row).map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')
    );
    return {
      buffer: Buffer.from([header, ...body].join('\n'), 'utf-8'),
      filename: `activities_${dateStr}.csv`,
    };
  }

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(rows);
  XLSX.utils.book_append_sheet(wb, ws, 'Activity Logs');
  const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
  return { buffer, filename: `activities_${dateStr}.xlsx` };
};
