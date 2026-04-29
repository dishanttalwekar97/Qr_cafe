import { createContext, useContext, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import api from '../services/api';

const AuthContext = createContext(null);

const readStoredAdmin = () => {
  try {
    const raw = localStorage.getItem('admin');
    return raw ? JSON.parse(raw) : null;
  } catch (error) {
    console.warn('Failed to parse stored admin session, clearing it.', error);
    localStorage.removeItem('admin');
    return null;
  }
};

export const AuthProvider = ({ children }) => {
  const [token, setToken] = useState(() => localStorage.getItem('token'));
  const [admin, setAdmin] = useState(readStoredAdmin);

  const isAuthenticated = Boolean(token && admin);

  const login = async (credentials) => {
    const { data } = await api.post('/api/auth/login', {
      cafeCode: credentials.cafeCode,
      username: credentials.username,
      password: credentials.password,
    });

    setToken(data.token);
    setAdmin(data.admin);

    localStorage.setItem('token', data.token);
    localStorage.setItem('admin', JSON.stringify(data.admin));

    toast.success('Logged in successfully');
    return data;
  };

  const logout = () => {
    setToken(null);
    setAdmin(null);
    localStorage.removeItem('token');
    localStorage.removeItem('admin');
    toast('Logged out');
  };

  const value = useMemo(
    () => ({
      admin,
      token,
      isAuthenticated,
      login,
      logout,
    }),
    [admin, token, isAuthenticated]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
};
