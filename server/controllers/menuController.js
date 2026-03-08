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
    const { name, description, category, price, available } = req.body;

    if (!name || !category || price === undefined) {
      return res
        .status(400)
        .json({ message: 'Name, category, and price are required.' });
    }

    const newItem = await MenuItem.create({
      name,
      description,
      category,
      price: Number(price),
      available: available === undefined ? true : available === 'true' || available === true,
      image: req.file ? `/uploads/${req.file.filename}` : '',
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

    if (req.file) {
      updates.image = `/uploads/${req.file.filename}`;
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