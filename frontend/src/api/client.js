// frontend/src/api/client.js
// Axios instance with auth interceptor

import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
  withCredentials: true, // Send HTTP-only cookies
  headers: { 'Content-Type': 'application/json' },
});

// Response interceptor: handle 401 → redirect to login
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      // Clear any cached user data and redirect
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

export default api;
