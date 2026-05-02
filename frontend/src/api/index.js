// frontend/src/api/index.js
// All API call functions

import api from './client.js';

// ─── Auth ─────────────────────────────────────────────────────────────────────
export const authApi = {
  login: (data) => api.post('/auth/login', data),
  logout: () => api.post('/auth/logout'),
  getMe: () => api.get('/auth/me'),
  changePassword: (data) => api.put('/auth/change-password', data),
  forgotPassword: (email) => api.post('/auth/forgot-password', { email }),
  resetPassword: (token, newPassword) => api.post(`/auth/reset-password/${token}`, { newPassword }),
};

// ─── Users ────────────────────────────────────────────────────────────────────
export const usersApi = {
  getAll: () => api.get('/users'),
  getTechnicians: () => api.get('/users/technicians'),
  getById: (id) => api.get(`/users/${id}`),
  getStats: (id) => api.get(`/users/${id}/stats`),
  create: (data) => api.post('/users', data),
  update: (id, data) => api.put(`/users/${id}`, data),
  delete: (id) => api.delete(`/users/${id}`),
};

// ─── Service Requests ─────────────────────────────────────────────────────────
export const srApi = {
  getAll: (params) => api.get('/sr', { params }),
  getById: (id) => api.get(`/sr/${id}`),
  create: (data) => api.post('/sr', data),
  update: (id, data) => api.put(`/sr/${id}`, data),
  complete: (id, data) => api.post(`/sr/${id}/complete`, data),
  delete: (id) => api.delete(`/sr/${id}`),
  getDashboardStats: () => api.get('/sr/dashboard/stats'),
};

// ─── Activities ───────────────────────────────────────────────────────────────
export const activitiesApi = {
  getAll: (params) => api.get('/activities', { params }),
  create: (data) => api.post('/activities', data),
  update: (id, data) => api.put(`/activities/${id}`, data),
  delete: (id) => api.delete(`/activities/${id}`),
  sendDailyReport: (data) => api.post('/activities/send-daily-report', data),
  getDailyPreview: (params) => api.get('/activities/daily-preview', { params }),
};

// ─── Export ───────────────────────────────────────────────────────────────────
export const exportApi = {
  exportSRs: (params) =>
    api.get('/export/srs', { params, responseType: 'blob' }),
  exportActivities: (params) =>
    api.get('/export/activities', { params, responseType: 'blob' }),
  exportDaily: () =>
    api.get('/export/daily', { responseType: 'blob' }),
};

// ─── WhatsApp ─────────────────────────────────────────────────────────────────
export const whatsappApi = {
  getStatus: () => api.get('/whatsapp/status'),
  getQR: () => api.get('/whatsapp/qr'),
};

// ─── Helper: Trigger file download from blob ──────────────────────────────────
export const downloadBlob = (blob, filename) => {
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
};
