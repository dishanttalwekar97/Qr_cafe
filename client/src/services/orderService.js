import api from './api';

export const createRazorpayOrder = async (qrToken, payload) => {
  const { data } = await api.post(`/api/orders/scan/${qrToken}/razorpay/order`, payload, { skipAuth: true });
  return data;
};

export const createCashOrder = async (qrToken, payload) => {
  const { data } = await api.post(`/api/orders/scan/${qrToken}/order`, payload, { skipAuth: true });
  return data;
};

export const verifyRazorpayPayment = async (qrToken, payload) => {
  const { data } = await api.post(`/api/orders/scan/${qrToken}/razorpay/verify`, payload, { skipAuth: true });
  return data;
};

export const updatePendingPaymentStatus = async (qrToken, payload) => {
  const { data } = await api.post(`/api/orders/scan/${qrToken}/razorpay/status`, payload, { skipAuth: true });
  return data;
};

export const getOrders = async (filters = {}) => {
  const { data } = await api.get('/api/orders', { params: filters });
  return data;
};

export const getKitchenOrders = async () => {
  const { data } = await api.get('/api/orders/kitchen/live');
  return data;
};

export const getOrderById = async (id, qrToken) => {
  if (qrToken) {
    const { data } = await api.get(`/api/orders/scan/${qrToken}/${id}`, { skipAuth: true });
    return data;
  }

  const { data } = await api.get(`/api/orders/${id}`);
  return data;
};

export const updateOrderStatus = async (id, status) => {
  const { data } = await api.put(`/api/orders/${id}/status`, { status });
  return data;
};
