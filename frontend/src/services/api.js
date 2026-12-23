import axios from 'axios';

export const VAAVE_LOGIN_URL =
  import.meta.env.VITE_VAAVE_LOGIN_URL || 'https://alumni.nec.edu.in/user/login.dz';

const basePath = (import.meta.env.VITE_APP_BASE_PATH || '').replace(/\/+$/, '');

export const redirectToPortalLogin = () => {
  if (typeof window === 'undefined') return;
  localStorage.removeItem('token');
  localStorage.removeItem('user');
  window.location.replace(VAAVE_LOGIN_URL);
};

const resolveRuntimeBasePath = () => {
  if (basePath) return basePath;
  if (typeof window !== 'undefined' && window.location.pathname.startsWith('/database-management')) {
    return '/database-management';
  }
  return '';
};

const getBaseURL = () => {
  if (typeof window !== 'undefined' && window.location.hostname === 'necalumni.nec.edu.in' &&
      (!import.meta.env.VITE_API_URL || ['/database-management/api', 'https://necalumni.nec.edu.in/database-management/api'].includes(import.meta.env.VITE_API_URL.replace(/\/+$/, '')))) {
    return '/dbms';
  }
  if (import.meta.env.VITE_API_URL) {
    return import.meta.env.VITE_API_URL.replace(/\/+$/, '');
  }
  if (typeof window !== 'undefined' && (window.location.port === '3000' || window.location.port === '5173')) {
    return 'http://localhost:5000/api';
  }
  return `${resolveRuntimeBasePath()}/api`;
};

const api = axios.create({
  baseURL: getBaseURL(),
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json'
  }
});

// Response Interceptor: Handle 401 Unauthenticated globally via direct Vaave portal redirect
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      console.warn('[API 401 Unauthenticated]', error.config?.url, error.response?.data);
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      if (typeof window !== 'undefined' && !/\/unauthorized\/?$/.test(window.location.pathname)) {
        window.location.replace(VAAVE_LOGIN_URL);
      }
    }
    return Promise.reject(error);
  }
);

export default api;
