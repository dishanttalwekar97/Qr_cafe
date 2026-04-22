import api from './api';

export const getCafeBillingStatus = async (tenantId, token) => {
  const { data } = await api.get(`/api/billing/status/${tenantId}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return data;
};
