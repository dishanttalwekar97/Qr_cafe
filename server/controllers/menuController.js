const MenuItem = require('../models/MenuItem');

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

    // Support both base64 images and file uploads
    let imageData = '';
    if (imageBase64) {
      imageData = imageBase64;
    } else if (req.file) {
      const buffer = req.file.buffer;
      imageData = `data:${req.file.mimetype};base64,${buffer.toString('base64')}`;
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
    const updates = { ...req.body };

    if (updates.price !== undefined) {
      updates.price = Number(updates.price);
    }

    if (updates.available !== undefined) {
      updates.available = updates.available === 'true' || updates.available === true;
    }

    // Support both base64 images and file uploads
    if (updates.imageBase64) {
      updates.image = updates.imageBase64;
      delete updates.imageBase64;
    } else if (req.file) {
      const buffer = req.file.buffer;
      updates.image = `data:${req.file.mimetype};base64,${buffer.toString('base64')}`;
    }

    const updated = await MenuItem.findByIdAndUpdate(id, updates, {
      new: true,
      runValidators: true,
    });

    if (!updated) {
      return res.status(404).json({ message: 'Menu item not found.' });
    }

    return res.json(updated);
  } catch (error) {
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