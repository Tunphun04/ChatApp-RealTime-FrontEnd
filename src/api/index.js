// src/api/index.js
import axios from 'axios';
const api = axios.create({
  baseURL: 'http://localhost:5000', // không cần '/' cuối nhưng cũng ok
 
  // withCredentials: true, // nếu backend set cookie (httpOnly)
});

/**
 * Helpers to manage token centrally (optional)
 */
export function setAuthToken(token) {
  if (token) {
    localStorage.setItem('token', token);
  } else {
    localStorage.removeItem('token');
  }
}

/**
 * Request interceptor: attach Bearer token if exists
 */
api.interceptors.request.use(config => {
  const token = localStorage.getItem('token');
  if (token) {
    // ensure headers object exists
    config.headers = config.headers || {};
    // set Authorization without overwriting other headers
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
}, error => Promise.reject(error));

/**
 * Response interceptor: global error handling (optional)
 * Example: if 401 -> redirect to login or clear token
 */
api.interceptors.response.use(
  response => response,
  error => {
    if (error?.response?.status === 401) {
      // optional: clear stored token and redirect to login
      localStorage.removeItem('token');
      // redirect to login page or emit logout event
      // window.location.href = '/login';
      // or use a navigation helper: navigateToLogin();
      console.warn('Unauthorized — token removed, please login again.');
    }
    return Promise.reject(error);
  }
);

export default api;
