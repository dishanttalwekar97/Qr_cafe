const crypto = require('crypto');

const RAZORPAY_API_BASE = 'https://api.razorpay.com/v1';

const getRazorpayConfig = () => {
  const keyId = String(process.env.RAZORPAY_KEY_ID || '').trim();
  const keySecret = String(process.env.RAZORPAY_KEY_SECRET || '').trim();

  if (!keyId || !keySecret) {
    const error = new Error('Razorpay is not configured. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET.');
    error.statusCode = 500;
    throw error;
  }

  return { keyId, keySecret };
};

const getRazorpayWebhookSecret = () => {
  const secret = String(process.env.RAZORPAY_WEBHOOK_SECRET || '').trim();

  if (!secret) {
    const error = new Error('Razorpay webhook secret is not configured. Add RAZORPAY_WEBHOOK_SECRET.');
    error.statusCode = 500;
    throw error;
  }

  return secret;
};

const buildAuthHeader = ({ keyId, keySecret }) =>
  `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString('base64')}`;

const callRazorpay = async (path, options = {}) => {
  const credentials = getRazorpayConfig();
  const response = await fetch(`${RAZORPAY_API_BASE}${path}`, {
    ...options,
    headers: {
      Authorization: buildAuthHeader(credentials),
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const message =
      data?.error?.description ||
      data?.error?.reason ||
      data?.error?.code ||
      'Razorpay request failed.';
    const normalizedMessage = /authentication failed/i.test(String(message))
      ? 'Razorpay authentication failed. Check RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in server/.env.'
      : message;
    const error = new Error(normalizedMessage);
    error.statusCode = response.status;
    throw error;
  }

  return data;
};

const createRazorpayOrder = async ({ amount, currency, receipt, notes }) =>
  callRazorpay('/orders', {
    method: 'POST',
    body: JSON.stringify({
      amount,
      currency,
      receipt,
      notes,
    }),
  });

const createRazorpayOrderWithTransfers = async ({ amount, currency, receipt, notes, transfers }) =>
  callRazorpay('/orders', {
    method: 'POST',
    body: JSON.stringify({
      amount,
      currency,
      receipt,
      notes,
      transfers,
    }),
  });

const createSubAccount = async (payload) =>
  callRazorpay('/partners/sub_accounts', {
    method: 'POST',
    body: JSON.stringify(payload),
  });

const createSubAccountOnboardingLink = async (subAccountId, payload) =>
  callRazorpay(`/partners/sub_accounts/${subAccountId}/onboarding_links`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });

const fetchRazorpayOrder = async (orderId) =>
  callRazorpay(`/orders/${orderId}`, {
    method: 'GET',
  });

const fetchRazorpayPayment = async (paymentId) =>
  callRazorpay(`/payments/${paymentId}`, {
    method: 'GET',
  });

const verifyRazorpaySignature = ({ orderId, paymentId, signature }) => {
  const { keySecret } = getRazorpayConfig();
  const expectedSignature = crypto
    .createHmac('sha256', keySecret)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');

  return expectedSignature === signature;
};

const verifyRazorpayWebhookSignature = ({ body, signature }) => {
  const secret = getRazorpayWebhookSecret();
  const expectedSignature = crypto
    .createHmac('sha256', secret)
    .update(body)
    .digest('hex');

  return expectedSignature === signature;
};

module.exports = {
  createRazorpayOrder,
  createRazorpayOrderWithTransfers,
  createSubAccount,
  createSubAccountOnboardingLink,
  fetchRazorpayOrder,
  fetchRazorpayPayment,
  getRazorpayConfig,
  getRazorpayWebhookSecret,
  verifyRazorpaySignature,
  verifyRazorpayWebhookSignature,
};
