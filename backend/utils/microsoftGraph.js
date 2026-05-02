// backend/utils/microsoftGraph.js
// Microsoft Graph API integration for Outlook email
// Uses application permissions (client credentials flow) + delegated flow

import { ConfidentialClientApplication } from '@azure/msal-node';

// ─── MSAL Configuration ───────────────────────────────────────────────────────
const getMsalApp = () => {
  const clientId = process.env.MICROSOFT_CLIENT_ID;
  const clientSecret = process.env.MICROSOFT_CLIENT_SECRET;
  const tenantId = process.env.MICROSOFT_TENANT_ID;

  if (!clientId || !clientSecret || !tenantId) {
    throw new Error('Microsoft Graph credentials not configured in .env');
  }

  return new ConfidentialClientApplication({
    auth: {
      clientId,
      clientSecret,
      authority: `https://login.microsoftonline.com/${tenantId}`,
    },
  });
};

// ─── Get application access token (app permissions) ──────────────────────────
const getAppAccessToken = async () => {
  const msalApp = getMsalApp();
  const result = await msalApp.acquireTokenByClientCredential({
    scopes: ['https://graph.microsoft.com/.default'],
  });
  return result.accessToken;
};

/**
 * Send or create draft Outlook email via Microsoft Graph
 * @param {Object} params
 * @param {Object} params.sr - Populated SR document
 * @param {Object} params.emailContent - { subject, html, text, to }
 * @param {string} params.userEmail - Email of technician (UPN in Azure)
 */
export const sendOutlookEmail = async ({ sr, emailContent, userEmail }) => {
  const techEmail = userEmail || sr.assignedTo?.email;

  if (!process.env.MICROSOFT_CLIENT_ID) {
    throw new Error('Microsoft Graph not configured');
  }

  try {
    const accessToken = await getAppAccessToken();

    const messagePayload = {
      subject: emailContent.subject,
      body: {
        contentType: 'HTML',
        content: emailContent.html,
      },
      toRecipients: emailContent.to
        ? [{ emailAddress: { address: emailContent.to } }]
        : [],
      ccRecipients: techEmail
        ? [{ emailAddress: { address: techEmail } }]
        : [],
    };

    // Create draft in technician's mailbox
    // Endpoint: POST /v1.0/users/{userId}/messages
    const response = await fetch(
      `https://graph.microsoft.com/v1.0/users/${techEmail}/messages`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(messagePayload),
      }
    );

    if (!response.ok) {
      const err = await response.json();
      throw new Error(err.error?.message || 'Graph API error');
    }

    const draft = await response.json();

    // Optionally send immediately instead of draft:
    // await fetch(`https://graph.microsoft.com/v1.0/users/${techEmail}/messages/${draft.id}/send`, { method: 'POST', headers: { Authorization: `Bearer ${accessToken}` } });

    return {
      sent: false, // It's a draft
      draftId: draft.id,
      draftUrl: `https://outlook.office.com/mail/drafts`, // Deep link to Outlook drafts
      message: 'Email draft created in your Outlook.',
    };
  } catch (error) {
    console.error('Microsoft Graph error:', error.message);
    throw error;
  }
};

/**
 * Get Microsoft OAuth authorization URL (for delegated permissions / user consent)
 */
export const getMicrosoftAuthUrl = () => {
  const clientId = process.env.MICROSOFT_CLIENT_ID;
  const redirectUri = encodeURIComponent(process.env.MICROSOFT_REDIRECT_URI);
  const scopes = encodeURIComponent('Mail.ReadWrite Mail.Send offline_access');

  return `https://login.microsoftonline.com/${process.env.MICROSOFT_TENANT_ID}/oauth2/v2.0/authorize?client_id=${clientId}&response_type=code&redirect_uri=${redirectUri}&scope=${scopes}&response_mode=query`;
};

/**
 * Exchange auth code for tokens (delegated flow)
 */
export const exchangeCodeForTokens = async (code) => {
  const msalApp = getMsalApp();
  const result = await msalApp.acquireTokenByCode({
    code,
    scopes: ['Mail.ReadWrite', 'Mail.Send', 'offline_access'],
    redirectUri: process.env.MICROSOFT_REDIRECT_URI,
  });
  return {
    accessToken: result.accessToken,
    account: result.account,
  };
};
