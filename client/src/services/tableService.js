import api from './api';

export const getTables = async () => {
  const { data } = await api.get('/api/tables');
  return data;
};

export const createTable = async (tableNumber) => {
  const { data } = await api.post('/api/tables', { tableNumber });
  return data;
};

export const getQRCode = async (tableNumber) => {
  const { data } = await api.get(`/api/tables/qrcode/${tableNumber}`, {
    responseType: 'blob',
  });
  return data;
};

export const deleteTable = async (id) => {
  const { data } = await api.delete(`/api/tables/${id}`);
  return data;
};