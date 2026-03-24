const multer = require('multer');
const path = require('path');
const fs = require('fs');
const cloudinary = require('../config/cloudinary');

// Use disk storage for temp file, then upload to Cloudinary
const upload = multer({
  dest: path.join(__dirname, '..', 'uploads'),
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Only image files are allowed.'), false);
    }
  },
});

// Middleware to upload to Cloudinary after multer
const uploadToCloudinary = async (req, res, next) => {
  if (!req.file) return next();
  try {
    const result = await cloudinary.uploader.upload(req.file.path, {
      folder: 'cafe-order-system',
      resource_type: 'image',
    });
    req.file.cloudinaryUrl = result.secure_url;
    // Remove local temp file
    fs.unlink(req.file.path, () => {});
    next();
  } catch (err) {
    next(err);
  }
};

module.exports = {
  upload,
  uploadToCloudinary,
};