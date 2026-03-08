const Order = require('../models/Order');

const placeOrder = async (req, res, next) => {
  try {
    const { tableNumber, customerName, phone, instructions, items } = req.body;

    if (!tableNumber || !customerName || !phone || !Array.isArray(items) || !items.length) {
      return res.status(400).json({
        message: 'tableNumber, customerName, phone, and items are required.',
      });
    }

    const normalizedItems = items.map((item) => ({
      menuItem: item.menuItem || undefined,
      name: item.name,
      price: Number(item.price),
      quantity: Number(item.quantity),
    }));

    const totalPrice = normalizedItems.reduce(
      (sum, item) => sum + item.price * item.quantity,
      0
    );

    const order = await Order.create({
      tableNumber: Number(tableNumber),
      customerName,
      phone,
      instructions,
      items: normalizedItems,
      totalPrice,
      status: 'placed',
    });

    const io = req.app.get('io');
    if (io) {
      io.to('admin').emit('newOrder', order);
    }

    return res.status(201).json(order);
  } catch (error) {
    next(error);
  }
};

const getOrders = async (req, res, next) => {
  try {
    const { status, startDate, endDate } = req.query;
    const query = {};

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
    const order = await Order.findById(id);

    if (!order) {
      return res.status(404).json({ message: 'Order not found.' });
    }

    return res.json(order);
  } catch (error) {
    next(error);
  }
};

const getKitchenOrders = async (_req, res, next) => {
  try {
    const orders = await Order.find({ status: { $in: ['placed', 'preparing'] } }).sort({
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

    const order = await Order.findById(id);
    if (!order) {
      return res.status(404).json({ message: 'Order not found.' });
    }

    order.status = status;
    await order.save();

    const io = req.app.get('io');
    if (io) {
      io.to('admin').emit('orderUpdated', { orderId: order._id.toString(), status });
      io.to(`table-${order.tableNumber}`).emit('orderUpdated', {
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
  getKitchenOrders,
  updateOrderStatus,
};