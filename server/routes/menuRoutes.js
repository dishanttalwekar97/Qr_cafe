const express = require('express');
const {
  getMenu,
  getAllMenu,
  createMenuItem,
  updateMenuItem,
  deleteMenuItem,
} = require('../controllers/menuController');
const { protect } = require('../middleware/authMiddleware');
const { upload, uploadToCloudinary } = require('../middleware/uploadMiddleware');

const router = express.Router();

router.get('/', getMenu);
router.get('/all', protect, getAllMenu);
router.post('/', protect, upload.single('image'), uploadToCloudinary, createMenuItem);
router.put('/:id', protect, upload.single('image'), uploadToCloudinary, updateMenuItem);
router.delete('/:id', protect, deleteMenuItem);

module.exports = router;