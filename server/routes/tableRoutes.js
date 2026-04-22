const express = require('express');
const {
  getTables,
  createTable,
  getQRCodeByTableNumber,
  deleteTable,
} = require('../controllers/tableController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

router.get('/', protect, getTables);
router.post('/', protect, createTable);
router.get('/qrcode/:tableNumber', protect, getQRCodeByTableNumber);
router.delete('/:id', protect, deleteTable);

module.exports = router;
