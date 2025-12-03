import axios, { AxiosRequestHeaders } from 'axios';
import { getToken } from './session';

// Derive API base URL from Vite env or fallback to current origin on same host
export const API_BASE: string = (import.meta as any).env?.VITE_API_BASE_URL || `${window.location.protocol}//${window.location.hostname}:5000`;

export const api = axios.create({
  baseURL: API_BASE,
  withCredentials: true,
});

// Attach auth token automatically
api.interceptors.request.use((config) => {
  const token = getToken();
  if (token) {
    const headers: AxiosRequestHeaders = (config.headers || {}) as AxiosRequestHeaders;
    headers.Authorization = `Bearer ${token}`;
    config.headers = headers;
  }
  return config;
});

// Optional: handle 401s globally
api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err?.response?.status === 401) {
      // Token expired or unauthorized: consider redirecting to login
      // Keep it non-intrusive: emit an event or log for now
      console.warn('Unauthorized - consider redirecting to login');
    }
    return Promise.reject(err);
  }
);

export default api;
 
