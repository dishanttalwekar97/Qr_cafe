const crypto = require('crypto');
const Order = require('../models/Order');
const MenuItem = require('../models/MenuItem');
const { buildAdminRoom, buildTableRoom } = require('../middleware/cafeContextMiddleware');
const {
  createRazorpayOrder,
  createRazorpayOrderWithTransfers,
  fetchRazorpayOrder,
  fetchRazorpayPayment,
  getRazorpayConfig,
  verifyRazorpaySignature,
  verifyRazorpayWebhookSignature,
} = require('../utils/razorpay');
const { sendOrderBillEmail } = require('../utils/emailService');

const PUBLIC_ORDER_STATUSES = ['confirmed', 'accepted', 'preparing', 'ready', 'delivered'];
const ACTIVE_KITCHEN_STATUSES = ['accepted', 'preparing'];
const MANAGEABLE_ORDER_STATUSES = ['confirmed', 'accepted', 'preparing', 'ready', 'delivered'];

const buildReceipt = (prefix) =>
  `${prefix}-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`.slice(0, 40);

const sanitizeFailureReason = (value) => String(value || '').trim().slice(0, 200);
const SUPPORTED_PAYMENT_METHODS = ['razorpay', 'upi', 'cod'];

const buildOrderDraft = async (req, payload) => {
  const { customerName, phone, email, customerEmail, instructions, items, paymentMethod } = payload;
  const normalizedEmail = String(customerEmail || email || '').trim();

  if (!req.cafeContext?.cafeId || !req.cafeContext?.tableId) {
    const error = new Error('Unable to resolve cafe for this order.');
    error.statusCode = 400;
    throw error;
  }

  if (!customerName || !phone || !Array.isArray(items) || !items.length) {
    const error = new Error('customerName, phone, and items are required.');
    error.statusCode = 400;
    throw error;
  }

  const quantitiesByMenuItemId = new Map();
  for (const item of items) {
    const menuItemId = String(item.menuItem || '').trim();
    const quantity = Number(item.quantity);
    if (!menuItemId || !Number.isInteger(quantity) || quantity <= 0) {
      const error = new Error('Each order item must include a valid menuItem and quantity.');
      error.statusCode = 400;
      throw error;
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
    const error = new Error('One or more items are invalid for this cafe.');
    error.statusCode = 400;
    throw error;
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

  const totalPrice = normalizedItems.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const normalizedPaymentMethod = SUPPORTED_PAYMENT_METHODS.includes(String(paymentMethod || '').trim())
    ? String(paymentMethod).trim()
    : 'razorpay';

  return {
    tenantId: req.cafeContext.cafeId,
    tableId: req.cafeContext.tableId,
    tableNumber: req.cafeContext.tableNumber,
    customerName: String(customerName).trim(),
    phone: String(phone).trim(),
    customerEmail: normalizedEmail,
    paymentMethod: normalizedPaymentMethod,
    instructions: String(instructions || '').trim(),
    items: normalizedItems,
    totalPrice,
  };
};

const emitNewOrder = (req, order) => {
  const io = req.app.get('io');
  if (io) {
    io.to(buildAdminRoom(req.cafeContext.cafeId)).emit('newOrder', order);
  }
};

const emitOrderUpdate = (req, order) => {
  const io = req.app.get('io');
  if (io) {
    io.to(buildAdminRoom(order.tenantId)).emit('orderUpdated', {
      orderId: order._id.toString(),
      status: order.status,
    });
    io.to(buildTableRoom({ tenantId: order.tenantId, tableId: order.tableId })).emit('orderUpdated', {
      orderId: order._id.toString(),
      status: order.status,
    });
  }
};

const markOrderAsFailed = async (order, details = {}) => {
  const { paymentId = '', signature = '', failureReason = '', paymentStatus = 'failed' } = details;

  order.status = paymentStatus === 'cancelled' ? 'cancelled' : 'failed';
  order.paymentStatus = paymentStatus;
  if (paymentId) {
    order.razorpayPaymentId = paymentId;
  }
  if (signature) {
    order.razorpaySignature = signature;
  }
  const reason = sanitizeFailureReason(failureReason);
  if (reason) {
    order.failureReason = reason;
  }

  await order.save();
  return order;
};

const finalizePaidOrder = async ({ req, order, razorpayPaymentId, razorpaySignature }) => {
  const shouldEmit = !PUBLIC_ORDER_STATUSES.includes(order.status) || order.paymentStatus !== 'paid';

  order.paymentStatus = 'paid';
  order.status = 'confirmed';
  order.razorpayPaymentId = razorpayPaymentId;
  order.razorpaySignature = razorpaySignature;
  if (!order.paidAt) {
    order.paidAt = new Date();
  }

  await order.save();

  if (shouldEmit) {
    emitNewOrder(req, order);
  }

  emitOrderUpdate(req, order);

  // Trigger bill email & customer profile sync asynchronously
  sendOrderBillEmail(order).catch((err) => {
    console.error('Failed to send order bill email:', err);
  });
  const { syncCustomerFromOrder } = require('../utils/customerHelper');
  syncCustomerFromOrder(order).catch(() => {});

  return order;
};

const createCashOrder = async (req, res, next) => {
  try {
    const draft = await buildOrderDraft(req, {
      ...req.body,
      paymentMethod: 'cod',
    });

    const order = await Order.create({
      ...draft,
      paymentMethod: 'cod',
      status: 'confirmed',
      paymentStatus: 'pending',
    });

    emitNewOrder(req, order);
    emitOrderUpdate(req, order);

    // Trigger bill email & customer profile sync asynchronously
    sendOrderBillEmail(order).catch((err) => {
      console.error('Failed to send order bill email:', err);
    });
    const { syncCustomerFromOrder } = require('../utils/customerHelper');
    syncCustomerFromOrder(order).catch(() => {});

    return res.status(201).json({
      orderId: order._id,
      status: order.status,
      paymentStatus: order.paymentStatus,
      paymentMethod: order.paymentMethod,
    });
  } catch (error) {
    next(error);
  }
};

const createRazorpayCheckoutOrder = async (req, res, next) => {
  try {
    const draft = await buildOrderDraft(req, req.body);
    const { keyId } = getRazorpayConfig();

    const pendingOrder = await Order.create({
      ...draft,
      status: 'pending_payment',
      paymentStatus: 'pending',
    });

    const receipt = buildReceipt(`cafe${pendingOrder.tableNumber}`);
    let razorpayOrder = await createRazorpayOrder({
      amount: Math.round(draft.totalPrice * 100),
      currency: 'INR',
      receipt,
      notes: {
        internalOrderId: pendingOrder._id.toString(),
        cafeId: String(req.cafeContext.cafeId),
        tableId: String(req.cafeContext.tableId),
        tableNumber: String(req.cafeContext.tableNumber),
      },
    });

    // If cafe has a Razorpay connected account (sub-account), include a transfer to route full amount to them.
    const razorpayAccountId = req.cafeContext?.razorpayAccountId || '';
    if (razorpayAccountId) {
      try {
        const transfers = [
          {
            account: razorpayAccountId,
            amount: Math.round(draft.totalPrice * 100),
            currency: 'INR',
          },
        ];

        // create order with transfers
        const orderWithTransfer = await createRazorpayOrderWithTransfers({
          amount: Math.round(draft.totalPrice * 100),
          currency: 'INR',
          receipt,
          notes: {
            internalOrderId: pendingOrder._id.toString(),
            cafeId: String(req.cafeContext.cafeId),
            tableId: String(req.cafeContext.tableId),
            tableNumber: String(req.cafeContext.tableNumber),
          },
          transfers,
        });

        // overwrite razorpayOrder
        if (orderWithTransfer && orderWithTransfer.id) {
          razorpayOrder = orderWithTransfer;
        }
      } catch (err) {
        // If creating order with transfer fails, continue with normal order but log the error
        // eslint-disable-next-line no-console
        console.error('Failed to create razorpay order with transfer:', err.message || err);
      }
    }

    pendingOrder.razorpayOrderId = razorpayOrder.id;
    await pendingOrder.save();

    return res.status(201).json({
      orderId: pendingOrder._id,
      keyId,
      amount: razorpayOrder.amount,
      currency: razorpayOrder.currency,
      razorpayOrderId: razorpayOrder.id,
      customerName: draft.customerName,
      phone: draft.phone,
      description: `Table #${draft.tableNumber} order`,
      status: pendingOrder.status,
    });
  } catch (error) {
    next(error);
  }
};

const verifyRazorpayPaymentAndConfirmOrder = async (req, res, next) => {
  try {
    const { orderId, razorpayOrderId, razorpayPaymentId, razorpaySignature } = req.body;

    if (!orderId || !razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
      return res.status(400).json({
        message: 'orderId, razorpayOrderId, razorpayPaymentId, and razorpaySignature are required.',
      });
    }

    const order = await Order.findOne({
      _id: orderId,
      tenantId: req.cafeContext.cafeId,
      tableId: req.cafeContext.tableId,
      paymentMethod: { $in: SUPPORTED_PAYMENT_METHODS },
    });

    if (!order) {
      return res.status(404).json({ message: 'Pending order not found for this table.' });
    }

    if (!['pending_payment', 'failed', 'cancelled'].includes(order.status) && order.paymentStatus === 'paid') {
      return res.json(order);
    }

    if (order.razorpayOrderId !== razorpayOrderId) {
      return res.status(400).json({ message: 'Razorpay order mismatch for this cafe order.' });
    }

    const isValidSignature = verifyRazorpaySignature({
      orderId: razorpayOrderId,
      paymentId: razorpayPaymentId,
      signature: razorpaySignature,
    });

    if (!isValidSignature) {
      await markOrderAsFailed(order, {
        paymentId: razorpayPaymentId,
        signature: razorpaySignature,
        failureReason: 'signature_verification_failed',
      });
      return res.status(400).json({ message: 'Invalid Razorpay signature.' });
    }

    const [razorpayOrder, razorpayPayment] = await Promise.all([
      fetchRazorpayOrder(razorpayOrderId),
      fetchRazorpayPayment(razorpayPaymentId),
    ]);

    const expectedAmount = Math.round(Number(order.totalPrice || 0) * 100);
    const isOrderAmountValid = Number(razorpayOrder.amount) === expectedAmount;
    const isPaymentAmountValid = Number(razorpayPayment.amount) === expectedAmount;
    const isOrderLinked = String(razorpayPayment.order_id || '') === razorpayOrderId;
    const isCaptured = ['captured', 'authorized'].includes(String(razorpayPayment.status || '').toLowerCase());

    if (!isOrderAmountValid || !isPaymentAmountValid || !isOrderLinked || !isCaptured) {
      await markOrderAsFailed(order, {
        paymentId: razorpayPaymentId,
        signature: razorpaySignature,
        failureReason: 'payment_validation_failed',
      });
      return res.status(400).json({ message: 'Payment could not be verified securely.' });
    }

    const confirmedOrder = await finalizePaidOrder({
      req,
      order,
      razorpayPaymentId,
      razorpaySignature,
    });

    return res.json(confirmedOrder);
  } catch (error) {
    next(error);
  }
};

const markPaymentAttemptState = async (req, res, next) => {
  try {
    const { orderId, paymentStatus, razorpayPaymentId, failureReason } = req.body;

    if (!orderId || !['failed', 'cancelled'].includes(paymentStatus)) {
      return res.status(400).json({
        message: 'orderId and a paymentStatus of failed or cancelled are required.',
      });
    }

    const order = await Order.findOne({
      _id: orderId,
      tenantId: req.cafeContext.cafeId,
      tableId: req.cafeContext.tableId,
      paymentMethod: { $in: SUPPORTED_PAYMENT_METHODS },
    });

    if (!order) {
      return res.status(404).json({ message: 'Order not found.' });
    }

    if (order.paymentStatus === 'paid') {
      return res.json(order);
    }

    const updatedOrder = await markOrderAsFailed(order, {
      paymentId: razorpayPaymentId,
      failureReason,
      paymentStatus,
    });

    return res.json(updatedOrder);
  } catch (error) {
    next(error);
  }
};

const handleRazorpayWebhook = async (req, res, next) => {
  try {
    const rawBodyBuffer = Buffer.isBuffer(req.body) ? req.body : Buffer.from('');
    const rawBody = rawBodyBuffer.toString('utf8');
    const signature = req.headers['x-razorpay-signature'];
    const eventId = String(req.headers['x-razorpay-event-id'] || '').trim();

    if (!rawBody) {
      return res.status(400).json({ message: 'Webhook body is required.' });
    }

    if (!signature || !verifyRazorpayWebhookSignature({ body: rawBody, signature: String(signature) })) {
      return res.status(400).json({ message: 'Invalid Razorpay webhook signature.' });
    }

    const payload = JSON.parse(rawBody);
    const event = String(payload?.event || '').trim();
    const paymentEntity = payload?.payload?.payment?.entity || null;
    const orderEntity = payload?.payload?.order?.entity || null;
    const razorpayOrderId = String(orderEntity?.id || paymentEntity?.order_id || '').trim();

    if (!razorpayOrderId) {
      return res.json({ ok: true, ignored: true });
    }

    const order = await Order.findOne({ razorpayOrderId, paymentMethod: { $in: SUPPORTED_PAYMENT_METHODS } });
    if (!order) {
      return res.json({ ok: true, ignored: true });
    }

    if (eventId && order.processedWebhookEventIds.includes(eventId)) {
      return res.json({ ok: true, duplicate: true });
    }

    if (eventId) {
      order.processedWebhookEventIds.push(eventId);
    }

    if (event === 'payment.failed') {
      await markOrderAsFailed(order, {
        paymentId: String(paymentEntity?.id || ''),
        failureReason: String(paymentEntity?.error_description || 'payment_failed'),
        paymentStatus: 'failed',
      });
      return res.json({ ok: true });
    }

    if (event === 'order.paid' || event === 'payment.captured') {
      const requestContext = {
        ...req,
        cafeContext: {
          cafeId: order.tenantId,
        },
      };

      await finalizePaidOrder({
        req: requestContext,
        order,
        razorpayPaymentId: String(paymentEntity?.id || order.razorpayPaymentId || ''),
        razorpaySignature: order.razorpaySignature || '',
      });
      return res.json({ ok: true });
    }

    await order.save();
    return res.json({ ok: true, ignored: true });
  } catch (error) {
    next(error);
  }
};

const ADMIN_FETCH_STATUSES = ['confirmed', 'accepted', 'preparing', 'ready', 'delivered', 'cancelled', 'failed'];

const getOrders = async (req, res, next) => {
  try {
    const { status, startDate, endDate } = req.query;
    const query = {
      tenantId: req.cafeContext.cafeId,
      status: { $in: ADMIN_FETCH_STATUSES },
    };

    if (status) {
      if (!ADMIN_FETCH_STATUSES.includes(status)) {
        return res.status(400).json({ message: 'Invalid order status filter.' });
      }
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
      status: { $in: PUBLIC_ORDER_STATUSES },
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
      status: { $in: ACTIVE_KITCHEN_STATUSES },
    }).sort({ createdAt: -1 });

    return res.json(orders);
  } catch (error) {
    next(error);
  }
};

const updateOrderStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!MANAGEABLE_ORDER_STATUSES.includes(status)) {
      return res.status(400).json({ message: 'Invalid order status.' });
    }

    const order = await Order.findOne({
      _id: id,
      tenantId: req.cafeContext.cafeId,
      status: { $in: PUBLIC_ORDER_STATUSES },
    });

    if (!order) {
      return res.status(404).json({ message: 'Order not found.' });
    }

    order.status = status;
    await order.save();
    emitOrderUpdate(req, order);

    return res.json(order);
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createCashOrder,
  createRazorpayCheckoutOrder,
  verifyRazorpayPaymentAndConfirmOrder,
  markPaymentAttemptState,
  handleRazorpayWebhook,
  getOrders,
  getOrderById,
  getPublicOrderById,
  getKitchenOrders,
  updateOrderStatus,
};
