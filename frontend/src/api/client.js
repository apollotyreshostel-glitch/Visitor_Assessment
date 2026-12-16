import axios from 'axios';

function resolveApiBaseUrl() {
  const configured = (
    import.meta.env.VITE_API_URL ||
    import.meta.env.VITE_API_BASE_URL ||
    ''
  ).trim();

  if (configured) {
    const cleaned = configured.replace(/\/+$/, '');
    return cleaned.endsWith('/api') ? cleaned : `${cleaned}/api`;
  }

  if (import.meta.env.DEV) {
    return '/api';
  }

  throw new Error(
    'VITE_API_URL is not configured. Set VITE_API_URL in your Vercel environment variables.'
  );
}

const API_BASE_URL = resolveApiBaseUrl();

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 20000
});

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem('apollo_auth_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      const currentPath = window.location.pathname;
      if (!currentPath.startsWith('/visitor') && currentPath !== '/login') {
        localStorage.removeItem('apollo_auth_token');
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

export function getApiErrorMessage(err, fallback = 'An unexpected error occurred.') {
  return err?.response?.data?.message || err?.message || fallback;
}
