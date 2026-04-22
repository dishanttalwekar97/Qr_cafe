import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000',
});

api.interceptors.request.use(
  (config) => {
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
    if (error.response?.status === 401) {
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
