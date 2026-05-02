// backend/utils/whatsappTemplates.js
// Formats the EOD WhatsApp report exactly per the required template

import { format } from 'date-fns';

/**
 * Format the daily WhatsApp report
 * Template:
 * [Technician Name]
 * [Date DD/MM/YYYY]
 * (all the activities numbered)
 * 1. Activity one description
 * 2. Activity two description
 * Total no. of issues received - X
 * Total no. of issues resolved - X
 * No. of issues pending - X
 *
 * @param {Object} params
 * @param {Object} params.technician - User document
 * @param {Date}   params.date - Report date
 * @param {Array}  params.activities - ActivityLog documents
 * @param {number} params.completedSRs - Number of SRs completed today
 * @returns {string} Formatted WhatsApp message
 */
export const formatWhatsAppReport = ({ technician, date, activities, completedSRs }) => {
  const dateStr = format(date, 'dd/MM/yyyy');
  const techName = technician.name;

  // Build numbered activity list
  const activityLines = activities.map((act, index) => {
    // Format each activity line
    let line = `${index + 1}. ${act.details}`;

    // Add customer name if different context
    if (act.customerName && !act.details.toLowerCase().includes(act.customerName.toLowerCase())) {
      line += ` (${act.customerName})`;
    }

    return line;
  });

  // Count issues
  const totalIssues = activities.length;
  const resolvedIssues = completedSRs;
  const pendingIssues = Math.max(0, totalIssues - resolvedIssues);

  // Build the full message
  const message = [
    `*${techName}*`,
    `${dateStr}`,
    '',
    ...activityLines,
    '',
    `*Total no. of issues received* - ${totalIssues}`,
    `*Total no. of issues resolved* - ${resolvedIssues}`,
    `*No. of issues pending* - ${pendingIssues}`,
  ].join('\n');

  return message;
};

/**
 * Format a single SR activity for the report
 */
export const formatActivityLine = (activity, index) => {
  return `${index + 1}. ${activity.details}${
    activity.customerName ? ` (${activity.customerName})` : ''
  }`;
};
