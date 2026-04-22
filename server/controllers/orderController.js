const Order = require('../models/Order');
const MenuItem = require('../models/MenuItem');
const { buildAdminRoom, buildTableRoom } = require('../middleware/cafeContextMiddleware');

const placeOrder = async (req, res, next) => {
  try {
    const { customerName, phone, instructions, items } = req.body;

    if (!req.cafeContext?.cafeId || !req.cafeContext?.tableId) {
      return res.status(400).json({ message: 'Unable to resolve cafe for this order.' });
    }

    if (!customerName || !phone || !Array.isArray(items) || !items.length) {
      return res.status(400).json({
        message: 'customerName, phone, and items are required.',
      });
    }

    const quantitiesByMenuItemId = new Map();
    for (const item of items) {
      const menuItemId = String(item.menuItem || '').trim();
      const quantity = Number(item.quantity);
      if (!menuItemId || !Number.isInteger(quantity) || quantity <= 0) {
        return res.status(400).json({ message: 'Each order item must include a valid menuItem and quantity.' });
      }

      quantitiesByMenuItemId.set(menuItemId, (quantitiesByMenuItemId.get(menuItemId) || 0) + quantity);
    }

    const menuItemIds = [...quantitiesByMenuItemId.keys()];
    const menuItems = await MenuItem.find({
      _id: { $in: menuItemIds },
      tenantId: req.cafeContext.cafeId,
      available: true,
    }).lean();

    if (menuItems.length !== menuItemIds.length) {
      return res.status(400).json({
        message: 'One or more items are invalid for this cafe.',
      });
    }

    const menuItemMap = new Map(menuItems.map((item) => [String(item._id), item]));
    const normalizedItems = menuItemIds.map((menuItemId) => {
      const menuItem = menuItemMap.get(menuItemId);
      return {
        menuItem: menuItem._id,
        name: menuItem.name,
        price: Number(menuItem.price),
        quantity: quantitiesByMenuItemId.get(menuItemId),
      };
    });

    const totalPrice = normalizedItems.reduce(
      (sum, item) => sum + item.price * item.quantity,
      0
    );

    const order = await Order.create({
      tenantId: req.cafeContext.cafeId,
      tableId: req.cafeContext.tableId,
      tableNumber: req.cafeContext.tableNumber,
      customerName: String(customerName).trim(),
      phone: String(phone).trim(),
      instructions: String(instructions || '').trim(),
      items: normalizedItems,
      totalPrice,
      status: 'placed',
    });

    const io = req.app.get('io');

    if (io) {
      io.to(buildAdminRoom(req.cafeContext.cafeId)).emit('newOrder', order);
    }

    return res.status(201).json(order);
  } catch (error) {
    next(error);
  }
};

const getOrders = async (req, res, next) => {
  try {
    const { status, startDate, endDate } = req.query;
    const query = {
      tenantId: req.cafeContext.cafeId,
    };

    if (status) {
      query.status = status;
    }

    if (startDate || endDate) {
      query.createdAt = {};
      if (startDate) {
        query.createdAt.$gte = new Date(startDate);
      }
      if (endDate) {
        query.createdAt.$lte = new Date(endDate);
      }
    }

    const orders = await Order.find(query).sort({ createdAt: -1 });
    return res.json(orders);
  } catch (error) {
    next(error);
  }
};

const getOrderById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const order = await Order.findOne({
      _id: id,
      tenantId: req.cafeContext.cafeId,
    });

    if (!order) {
      return res.status(404).json({ message: 'Order not found.' });
    }

    return res.json(order);
  } catch (error) {
    next(error);
  }
};

const getPublicOrderById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const order = await Order.findOne({
      _id: id,
      tenantId: req.cafeContext.cafeId,
      tableId: req.cafeContext.tableId,
    });

    if (!order) {
      return res.status(404).json({ message: 'Order not found.' });
    }

    return res.json(order);
  } catch (error) {
    next(error);
  }
};

const getKitchenOrders = async (req, res, next) => {
  try {
    const orders = await Order.find({
      tenantId: req.cafeContext.cafeId,
      status: { $in: ['placed', 'preparing'] },
    }).sort({
      createdAt: -1,
    });
    return res.json(orders);
  } catch (error) {
    next(error);
  }
};

const updateOrderStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!['placed', 'preparing', 'ready', 'delivered'].includes(status)) {
      return res.status(400).json({ message: 'Invalid order status.' });
    }

    const order = await Order.findOne({
      _id: id,
      tenantId: req.cafeContext.cafeId,
    });
    if (!order) {
      return res.status(404).json({ message: 'Order not found.' });
    }

    order.status = status;
    await order.save();

    const io = req.app.get('io');
    if (io) {
      io.to(buildAdminRoom(order.tenantId)).emit('orderUpdated', {
        orderId: order._id.toString(),
        status,
      });
      io.to(buildTableRoom({ tenantId: order.tenantId, tableId: order.tableId })).emit('orderUpdated', {
        orderId: order._id.toString(),
        status,
      });
    }

    return res.json(order);
  } catch (error) {
    next(error);
  }
};

module.exports = {
  placeOrder,
  getOrders,
  getOrderById,
  getPublicOrderById,
  getKitchenOrders,
  updateOrderStatus,
};
