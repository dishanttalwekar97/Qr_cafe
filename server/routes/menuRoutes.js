const express = require('express');
const {
  getMenu,
  getAllMenu,
  createMenuItem,
  updateMenuItem,
  deleteMenuItem,
} = require('../controllers/menuController');
const { protect } = require('../middleware/authMiddleware');
const {
  attachAuthenticatedCafeContext,
  requirePublicCafeContext,
} = require('../middleware/cafeContextMiddleware');
const { upload, uploadToCloudinary } = require('../middleware/uploadMiddleware');

const router = express.Router();

router.get('/scan/:qrToken', requirePublicCafeContext, getMenu);
router.get('/all', protect, attachAuthenticatedCafeContext, getAllMenu);
router.post('/', protect, attachAuthenticatedCafeContext, upload.single('image'), uploadToCloudinary, createMenuItem);
router.put('/:id', protect, attachAuthenticatedCafeContext, upload.single('image'), uploadToCloudinary, updateMenuItem);
router.delete('/:id', protect, attachAuthenticatedCafeContext, deleteMenuItem);

module.exports = router;
