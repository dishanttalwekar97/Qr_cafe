const express = require('express');
const router = express.Router();
const Tenant = require('../models/Tenant');
const { protect } = require('../middleware/authMiddleware');
const { superProtect } = require('../middleware/superAuthMiddleware');

const stripe = process.env.STRIPE_SECRET_KEY
  ? require('stripe')(process.env.STRIPE_SECRET_KEY)
  : null;

const ensureStripeConfigured = (res) => {
  if (stripe) return true;

  res.status(500).json({
    message: 'Stripe is not configured. Add STRIPE_SECRET_KEY to server/.env.',
  });
  return false;
};

// Super admin: get billing status for any cafe
router.get('/status/:tenantId', superProtect, async (req, res) => {
  try {
    const tenant = await Tenant.findById(req.params.tenantId);
    if (!tenant) return res.status(404).json({ status: 'not_found' });
    // TODO: Integrate with Stripe for real status
    const status = tenant.stripeCustomerId ? 'active' : 'inactive';
    res.json({ status });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// Get billing status for current tenant
router.get('/status', protect, async (req, res) => {
  try {
    const tenant = await Tenant.findById(req.user.tenantId);
    if (!tenant) return res.status(404).json({ status: 'not_found' });
    // TODO: Integrate with Stripe to get real subscription status
    // For now, mock as 'active' if stripeCustomerId exists
    const status = tenant.stripeCustomerId ? 'active' : 'inactive';
    res.json({ status });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// Stripe integration for SaaS billing

// Create Stripe customer for a tenant (called after registration if not present)
router.post('/create-customer', protect, async (req, res) => {
  if (!ensureStripeConfigured(res)) return;

  try {
    const tenant = await Tenant.findById(req.user.tenantId);
    if (!tenant) return res.status(404).json({ message: 'Tenant not found' });
    if (tenant.stripeCustomerId) return res.json({ stripeCustomerId: tenant.stripeCustomerId });

    const customer = await stripe.customers.create({
      name: tenant.name,
      metadata: { tenantId: tenant._id.toString() },
    });
    tenant.stripeCustomerId = customer.id;
    await tenant.save();
    res.json({ stripeCustomerId: customer.id });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Create Stripe Checkout session for subscription
router.post('/create-checkout-session', protect, async (req, res) => {
  if (!ensureStripeConfigured(res)) return;

  try {
    const tenant = await Tenant.findById(req.user.tenantId);
    if (!tenant) return res.status(404).json({ message: 'Tenant not found' });
    if (!tenant.stripeCustomerId) return res.status(400).json({ message: 'Stripe customer not set up' });

    // Replace with your Stripe price ID
    const priceId = process.env.STRIPE_PRICE_ID;

    const session = await stripe.checkout.sessions.create({
      customer: tenant.stripeCustomerId,
      payment_method_types: ['card'],
      line_items: [
        {
          price: priceId,
          quantity: 1,
        },
      ],
      mode: 'subscription',
      success_url: `${process.env.FRONTEND_URL}/admin?billing=success`,
      cancel_url: `${process.env.FRONTEND_URL}/admin?billing=cancel`,
    });
    res.json({ url: session.url });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Stripe webhook endpoint (set this in your Stripe dashboard)
router.post('/webhook', express.raw({ type: 'application/json' }), async (req, res) => {
  if (!ensureStripeConfigured(res)) return;

  const sig = req.headers['stripe-signature'];
  let event;
  try {
    event = stripe.webhooks.constructEvent(req.body, sig, process.env.STRIPE_WEBHOOK_SECRET);
  } catch (err) {
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  // Handle subscription events here (activate/deactivate tenant, etc)
  if (event.type === 'customer.subscription.created') {
    // ...
  }
  if (event.type === 'customer.subscription.deleted') {
    // ...
  }
  // Add more event handlers as needed

  res.json({ received: true });
});

module.exports = router;
