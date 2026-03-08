const express = require('express');
const {
  placeOrder,
  getOrders,
  getOrderById,
  getKitchenOrders,
  updateOrderStatus,
} = require('../controllers/orderController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

router.post('/', placeOrder);
router.get('/', protect, getOrders);
router.get('/kitchen/live', getKitchenOrders);
router.get('/:id', getOrderById);
router.put('/:id/status', updateOrderStatus);

module.exports = router;