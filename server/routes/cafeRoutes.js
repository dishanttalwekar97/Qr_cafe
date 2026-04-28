const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const { attachAuthenticatedCafeContext } = require('../middleware/cafeContextMiddleware');
const {
  createRazorpaySubAccountForTenant,
  createOnboardingLink,
  getMyCafe,
} = require('../controllers/cafeController');

router.get('/me', protect, attachAuthenticatedCafeContext, getMyCafe);
router.post('/razorpay/subaccount', protect, attachAuthenticatedCafeContext, createRazorpaySubAccountForTenant);
router.post('/razorpay/onboarding-link', protect, attachAuthenticatedCafeContext, createOnboardingLink);

module.exports = router;
