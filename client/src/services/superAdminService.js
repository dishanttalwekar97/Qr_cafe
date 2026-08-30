import api from './api';

const withToken = (token) => ({
  headers: { Authorization: `Bearer ${token}` },
});

export const superAdminLogin = async (credentials) => {
  const { data } = await api.post('/api/super-admin/login', credentials);
  return data;
};

export const getSuperAdminOverview = async (token) => {
  const { data } = await api.get('/api/super-admin/overview', withToken(token));
  return data;
};

export const getSuperAdminCafes = async (token) => {
  const { data } = await api.get('/api/super-admin/cafes', withToken(token));
  return data;
};

export const createSuperAdminCafe = async (payload, token) => {
  const { data } = await api.post('/api/super-admin/cafes', payload, withToken(token));
  return data;
};

export const deleteSuperAdminCafe = async (cafeId, token) => {
  const { data } = await api.delete(`/api/super-admin/cafes/${cafeId}`, withToken(token));
  return data;
};

export const getSuperAdminCafeAnalytics = async (cafeId, token) => {
  const { data } = await api.get(
    `/api/super-admin/cafes/${cafeId}/analytics`,
    withToken(token)
  );
  return data;
};

export const updateSuperAdminCafeAccess = async (cafeId, payload, token) => {
  const { data } = await api.put(
    `/api/super-admin/cafes/${cafeId}/access`,
    payload,
    withToken(token)
  );
  return data;
};

export const createTenantRazorpaySubAccount = async (cafeId, payload, token) => {
  const { data } = await api.post(`/api/super-admin/cafes/${cafeId}/razorpay/subaccount`, payload, withToken(token));
  return data;
};

export const createTenantOnboardingLink = async (cafeId, payload, token) => {
  const { data } = await api.post(`/api/super-admin/cafes/${cafeId}/razorpay/onboarding-link`, payload, withToken(token));
  return data;
};

export const updateTenantSubscriptionStatus = async (cafeId, payload, token) => {
  const { data } = await api.put(`/api/super-admin/cafes/${cafeId}/subscription`, payload, withToken(token));
  return data;
};

export const renewCafeLicense = async (cafeId, payload, token) => {
  const { data } = await api.post(`/api/super-admin/cafes/${cafeId}/renew-license`, payload, withToken(token));
  return data;
};

export const impersonateCafeAdmin = async (cafeId, token) => {
  const { data } = await api.post(`/api/super-admin/cafes/${cafeId}/impersonate`, {}, withToken(token));
  return data;
};
