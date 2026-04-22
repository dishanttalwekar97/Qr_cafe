const express = require('express');
const {
  placeOrder,
  getOrders,
  getOrderById,
  getPublicOrderById,
  getKitchenOrders,
  updateOrderStatus,
} = require('../controllers/orderController');
const { protect } = require('../middleware/authMiddleware');
const {
  attachAuthenticatedCafeContext,
  requirePublicCafeContext,
} = require('../middleware/cafeContextMiddleware');

const router = express.Router();

router.post('/scan/:qrToken', requirePublicCafeContext, placeOrder);
router.get('/scan/:qrToken/:id', requirePublicCafeContext, getPublicOrderById);
router.get('/', protect, attachAuthenticatedCafeContext, getOrders);
router.get('/kitchen/live', protect, attachAuthenticatedCafeContext, getKitchenOrders);
router.get('/:id', protect, attachAuthenticatedCafeContext, getOrderById);
router.put('/:id/status', protect, attachAuthenticatedCafeContext, updateOrderStatus);

module.exports = router;
