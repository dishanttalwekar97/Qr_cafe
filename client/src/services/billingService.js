import api from './api';

export const getBillingStatus = async () => {
  const { data } = await api.get('/api/billing/status');
  return data;
};

export const createCheckoutSession = async () => {
  const { data } = await api.post('/api/billing/create-checkout-session');
  return data;
};
