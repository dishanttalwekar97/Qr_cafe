const Tenant = require('../models/Tenant');
const { createSubAccount, createSubAccountOnboardingLink } = require('../utils/razorpay');

// Create Razorpay sub-account for the tenant (cafe)
const createRazorpaySubAccountForTenant = async (req, res, next) => {
  try {
    const tenantId = req.user?.tenantId;
    if (!tenantId) return res.status(401).json({ message: 'Unauthorized' });

    const { name, email, contact } = req.body;
    if (!name || !email) return res.status(400).json({ message: 'name and email are required' });

    const payload = {
      name: String(name).trim(),
      email: String(email).trim(),
      contact: String(contact || '').trim(),
      type: 'merchant',
      // additional fields can be provided here per Razorpay API
    };

    const result = await createSubAccount(payload);

    if (!result || !result.id) {
      return res.status(500).json({ message: 'Failed to create Razorpay sub-account' });
    }

    const tenant = await Tenant.findById(tenantId);
    tenant.razorpayAccountId = result.id;
    await tenant.save();

    return res.json({ ok: true, subAccount: result });
  } catch (err) {
    next(err);
  }
};

// Generate onboarding link for a sub-account
const createOnboardingLink = async (req, res, next) => {
  try {
    const tenantId = req.user?.tenantId;
    if (!tenantId) return res.status(401).json({ message: 'Unauthorized' });

    const tenant = await Tenant.findById(tenantId);
    if (!tenant || !tenant.razorpayAccountId) return res.status(400).json({ message: 'Razorpay sub-account not configured' });

    const { redirectUrl } = req.body;

    const payload = {
      redirect_url: redirectUrl || process.env.FRONTEND_URL || 'http://localhost:5173',
    };

    const link = await createSubAccountOnboardingLink(tenant.razorpayAccountId, payload);
    return res.json({ ok: true, link });
  } catch (err) {
    next(err);
  }
};

const getMyCafe = async (req, res, next) => {
  try {
    const tenantId = req.user?.tenantId;
    if (!tenantId) return res.status(401).json({ message: 'Unauthorized' });
    const tenant = await Tenant.findById(tenantId).select('name cafeCode razorpayAccountId kycStatus subscriptionStatus');
    if (!tenant) return res.status(404).json({ message: 'Tenant not found' });
    res.json(tenant);
  } catch (err) {
    next(err);
  }
};

module.exports = {
  createRazorpaySubAccountForTenant,
  createOnboardingLink,
  getMyCafe,
};
