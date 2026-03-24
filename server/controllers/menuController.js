const fs = require('fs');
const path = require('path');
const MenuItem = require('../models/MenuItem');

const toPublicUploadPath = (filePath = '') => {
  const normalizedPath = String(filePath).replace(/\\/g, '/');
  const uploadsSegment = '/uploads/';
  const segmentIndex = normalizedPath.lastIndexOf(uploadsSegment);

  if (segmentIndex === -1) {
    return '';
  }

  return normalizedPath.slice(segmentIndex);
};

const isLocalUploadPath = (value = '') =>
  typeof value === 'string' && value.startsWith('/uploads/');

const deleteLocalUploadIfExists = async (publicPath = '') => {
  if (!isLocalUploadPath(publicPath)) {
    return;
  }

  const relativeUploadPath = publicPath.replace(/^\/+/, '');
  const absoluteUploadPath = path.join(__dirname, '..', relativeUploadPath);

  await fs.promises.unlink(absoluteUploadPath).catch(() => {});
};

const getMenu = async (_req, res, next) => {
  try {
    const menu = await MenuItem.find({ available: true }).sort({ createdAt: -1 });
    return res.json(menu);
  } catch (error) {
    next(error);
  }
};

const getAllMenu = async (_req, res, next) => {
  try {
    const menu = await MenuItem.find().sort({ createdAt: -1 });
    return res.json(menu);
  } catch (error) {
    next(error);
  }
};

const createMenuItem = async (req, res, next) => {
  try {
    const { name, description, category, price, available, imageBase64 } = req.body;

    if (!name || !category || price === undefined) {
      return res
        .status(400)
        .json({ message: 'Name, category, and price are required.' });
    }


    // Use Cloudinary URL if available
    let imageData = '';
    if (req.file && req.file.cloudinaryUrl) {
      imageData = req.file.cloudinaryUrl;
    } else if (req.file) {
      imageData = toPublicUploadPath(req.file.path);
    } else if (imageBase64) {
      imageData = imageBase64;
    }

    const newItem = await MenuItem.create({
      name,
      description,
      category,
      price: Number(price),
      available: available === undefined ? true : available === 'true' || available === true,
      image: imageData,
    });

    return res.status(201).json(newItem);
  } catch (error) {
    next(error);
  }
};

const updateMenuItem = async (req, res, next) => {
  try {
    const { id } = req.params;
    const existingItem = await MenuItem.findById(id);

    if (!existingItem) {
      return res.status(404).json({ message: 'Menu item not found.' });
    }

    const updates = { ...req.body };

    if (updates.price !== undefined) {
      updates.price = Number(updates.price);
    }

    if (updates.available !== undefined) {
      updates.available = updates.available === 'true' || updates.available === true;
    }


    let nextImage = existingItem.image;
    if (req.file && req.file.cloudinaryUrl) {
      nextImage = req.file.cloudinaryUrl;
    } else if (req.file) {
      nextImage = toPublicUploadPath(req.file.path);
    } else if (updates.imageBase64) {
      nextImage = updates.imageBase64;
    }

    delete updates.imageBase64;
    updates.image = nextImage;

    const updated = await MenuItem.findByIdAndUpdate(id, updates, {
      new: true,
      runValidators: true,
    });

    if (req.file && isLocalUploadPath(existingItem.image) && existingItem.image !== updated.image) {
      await deleteLocalUploadIfExists(existingItem.image);
    }

    return res.json(updated);
  } catch (error) {
    if (req.file) {
      await deleteLocalUploadIfExists(toPublicUploadPath(req.file.path));
    }

    next(error);
  }
};

const deleteMenuItem = async (req, res, next) => {
  try {
    const { id } = req.params;
    const deleted = await MenuItem.findByIdAndDelete(id);

    if (!deleted) {
      return res.status(404).json({ message: 'Menu item not found.' });
    }

    if (isLocalUploadPath(deleted.image)) {
      await deleteLocalUploadIfExists(deleted.image);
    }

    return res.json({ message: 'Menu item deleted successfully.' });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getMenu,
  getAllMenu,
  createMenuItem,
  updateMenuItem,
  deleteMenuItem,
};