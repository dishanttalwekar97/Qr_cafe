import api from './api';

const API_BASE_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000').replace(/\/+$/, '');

const toAbsoluteImageUrl = (image) => {
  if (!image) return '';

  const isAlreadyAbsolute =
    image.startsWith('http://') ||
    image.startsWith('https://') ||
    image.startsWith('//') ||
    image.startsWith('data:') ||
    image.startsWith('blob:');

  if (isAlreadyAbsolute) return image;

  return `${API_BASE_URL}${image.startsWith('/') ? image : `/${image}`}`;
};

const normalizeMenuItem = (item) => ({
  ...item,
  image: toAbsoluteImageUrl(item.image),
});

const publicMenuCache = new Map();
const PUBLIC_MENU_CACHE_TTL_MS = 30000;

export const getMenu = async ({ qrToken }) => {
  const cacheKey = String(qrToken || '').trim();
  const now = Date.now();
  const cached = publicMenuCache.get(cacheKey);

  if (cached?.data && now - cached.timestamp < PUBLIC_MENU_CACHE_TTL_MS) {
    return cached.data;
  }

  if (cached?.promise) {
    return cached.promise;
  }

  const request = api.get(`/api/menu/scan/${qrToken}`, { skipAuth: true }).then(({ data }) => {
    const normalized = {
      ...data,
      items: Array.isArray(data.items) ? data.items.map(normalizeMenuItem) : [],
    };

    publicMenuCache.set(cacheKey, {
      data: normalized,
      timestamp: Date.now(),
    });

    return normalized;
  }).finally(() => {
    const current = publicMenuCache.get(cacheKey);
    if (current?.promise) {
      publicMenuCache.set(cacheKey, {
        data: current.data,
        timestamp: current.timestamp || Date.now(),
      });
    }
  });

  publicMenuCache.set(cacheKey, {
    data: cached?.data,
    timestamp: cached?.timestamp || 0,
    promise: request,
  });

  return request;
};

export const getAllMenu = async () => {
  const { data } = await api.get('/api/menu/all');
  return data.map(normalizeMenuItem);
};

export const createMenuItem = async (payload) => {
  // Handle both FormData (legacy) and JSON payloads
  const isFormData = payload instanceof FormData;
  const { data } = await api.post('/api/menu', payload, {
    headers: isFormData ? { 'Content-Type': 'multipart/form-data' } : { 'Content-Type': 'application/json' },
  });
  return normalizeMenuItem(data);
};

export const updateMenuItem = async (id, payload) => {
  // Handle both FormData (legacy) and JSON payloads
  const isFormData = payload instanceof FormData;
  const { data } = await api.put(`/api/menu/${id}`, payload, {
    headers: isFormData ? { 'Content-Type': 'multipart/form-data' } : { 'Content-Type': 'application/json' },
  });
  return normalizeMenuItem(data);
};

export const deleteMenuItem = async (id) => {
  const { data } = await api.delete(`/api/menu/${id}`);
  return data;
};

export const toggleAvailability = async (id, available) => {
  const { data } = await api.put(`/api/menu/${id}`, { available });
  return normalizeMenuItem(data);
};
