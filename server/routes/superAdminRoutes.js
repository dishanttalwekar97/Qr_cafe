const express = require('express');

const {
  superLogin,
  getOverview,
  getCafes,
  getCafeAnalytics,
  createCafe,
  deleteCafe,
  updateCafeAccess,
  createTenantRazorpaySubAccount,
  createTenantOnboardingLink,
  updateTenantSubscriptionStatus,
  renewCafeLicense,
  impersonateCafeAdmin,
} = require('../controllers/superAdminController');
const { superProtect } = require('../middleware/superAuthMiddleware');

const router = express.Router();

router.post('/login', superLogin);
router.get('/overview', superProtect, getOverview);
router.get('/cafes', superProtect, getCafes);
router.post('/cafes', superProtect, createCafe);
router.delete('/cafes/:id', superProtect, deleteCafe);
router.get('/cafes/:id/analytics', superProtect, getCafeAnalytics);
router.put('/cafes/:id/access', superProtect, updateCafeAccess);
router.post('/cafes/:id/razorpay/subaccount', superProtect, createTenantRazorpaySubAccount);
router.post('/cafes/:id/razorpay/onboarding-link', superProtect, createTenantOnboardingLink);
router.put('/cafes/:id/subscription', superProtect, updateTenantSubscriptionStatus);
router.post('/cafes/:id/renew-license', superProtect, renewCafeLicense);
router.post('/cafes/:id/impersonate', superProtect, impersonateCafeAdmin);

module.exports = router;
