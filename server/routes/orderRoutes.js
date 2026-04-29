const express = require('express');
const {
  createCashOrder,
  createRazorpayCheckoutOrder,
  handleRazorpayWebhook,
  markPaymentAttemptState,
  getOrders,
  getOrderById,
  getPublicOrderById,
  getKitchenOrders,
  updateOrderStatus,
  verifyRazorpayPaymentAndConfirmOrder,
} = require('../controllers/orderController');
const { protect } = require('../middleware/authMiddleware');
const {
  attachAuthenticatedCafeContext,
  requirePublicCafeContext,
} = require('../middleware/cafeContextMiddleware');

const router = express.Router();

router.post('/razorpay/webhook', handleRazorpayWebhook);
router.post('/scan/:qrToken/order', requirePublicCafeContext, createCashOrder);
router.post('/scan/:qrToken/razorpay/order', requirePublicCafeContext, createRazorpayCheckoutOrder);
router.post('/scan/:qrToken/razorpay/verify', requirePublicCafeContext, verifyRazorpayPaymentAndConfirmOrder);
router.post('/scan/:qrToken/razorpay/status', requirePublicCafeContext, markPaymentAttemptState);
router.get('/scan/:qrToken/:id', requirePublicCafeContext, getPublicOrderById);
router.get('/', protect, attachAuthenticatedCafeContext, getOrders);
router.get('/kitchen/live', protect, attachAuthenticatedCafeContext, getKitchenOrders);
router.get('/:id', protect, attachAuthenticatedCafeContext, getOrderById);
router.put('/:id/status', protect, attachAuthenticatedCafeContext, updateOrderStatus);

module.exports = router;
