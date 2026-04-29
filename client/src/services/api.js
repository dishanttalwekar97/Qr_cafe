import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000',
});

const isPublicScanRequest = (config) =>
  String(config?.url || '').includes('/scan/');

api.interceptors.request.use(
  (config) => {
    if (config.skipAuth || isPublicScanRequest(config)) {
      return config;
    }

    const existingAuthorization =
      config.headers?.Authorization || config.headers?.authorization;
    const token = localStorage.getItem('token');
    if (!existingAuthorization && token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const requestConfig = error.config || {};

    if (error.response?.status === 401 && !requestConfig.skipAuth && !isPublicScanRequest(requestConfig)) {
      localStorage.removeItem('token');
      localStorage.removeItem('admin');
      const isSuperAdminRoute = window.location.pathname.startsWith('/super-admin');
      if (isSuperAdminRoute) {
        localStorage.removeItem('superToken');
        if (window.location.pathname !== '/super-admin') {
          window.location.href = '/super-admin';
        }
      } else if (window.location.pathname !== '/admin/login') {
        window.location.href = '/admin/login';
      }
    }

    return Promise.reject(error);
  }
);

export default api;
