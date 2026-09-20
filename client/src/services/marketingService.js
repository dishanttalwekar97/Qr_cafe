import api from './api';

export const getMarketingAnalytics = async () => {
  const { data } = await api.get('/api/marketing/analytics');
  return data;
};

export const getCustomers = async (params = {}) => {
  const { data } = await api.get('/api/marketing/customers', { params });
  return data;
};

export const getCampaigns = async () => {
  const { data } = await api.get('/api/marketing/campaigns');
  return data;
};

export const getCampaignById = async (id) => {
  const { data } = await api.get(`/api/marketing/campaigns/${id}`);
  return data;
};

export const createCampaign = async (payload) => {
  const { data } = await api.post('/api/marketing/campaigns', payload);
  return data;
};

export const updateCampaign = async (id, payload) => {
  const { data } = await api.put(`/api/marketing/campaigns/${id}`, payload);
  return data;
};

export const deleteCampaign = async (id) => {
  const { data } = await api.delete(`/api/marketing/campaigns/${id}`);
  return data;
};

export const previewCampaign = async (payload) => {
  const { data } = await api.post('/api/marketing/campaigns/preview', payload);
  return data;
};

export const sendCampaign = async (id) => {
  const { data } = await api.post(`/api/marketing/campaigns/${id}/send`);
  return data;
};

export const cancelCampaign = async (id) => {
  const { data } = await api.post(`/api/marketing/campaigns/${id}/cancel`);
  return data;
};

export const retryFailedRecipients = async (id) => {
  const { data } = await api.post(`/api/marketing/campaigns/${id}/retry-failed`);
  return data;
};

export const generateAiEmail = async (payload) => {
  const { data } = await api.post('/api/marketing/ai/generate', payload);
  return data;
};
