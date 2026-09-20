const Customer = require('../models/Customer');
const Order = require('../models/Order');

/**
 * Upsert customer record when an order is created or paid.
 */
const syncCustomerFromOrder = async (order) => {
  try {
    const email = String(order.customerEmail || order.email || '').trim().toLowerCase();
    if (!email || !order.tenantId) {
      return null;
    }

    const name = String(order.customerName || 'Valued Customer').trim();
    const phone = String(order.phone || '').trim();
    const amount = Number(order.totalPrice || 0);
    const orderDate = new Date(order.createdAt || Date.now());

    let customer = await Customer.findOne({ tenantId: order.tenantId, email });

    if (customer) {
      customer.totalOrders += 1;
      customer.totalSpent += amount;
      customer.lastOrderAt = orderDate;
      if (name && customer.name === 'Valued Customer') {
        customer.name = name;
      }
      if (phone && !customer.phone) {
        customer.phone = phone;
      }
      await customer.save();
    } else {
      customer = await Customer.create({
        tenantId: order.tenantId,
        name,
        email,
        phone,
        totalOrders: 1,
        totalSpent: amount,
        firstOrderAt: orderDate,
        lastOrderAt: orderDate,
        marketingOptIn: true,
      });
    }

    return customer;
  } catch (error) {
    console.error('[CustomerHelper] Error syncing customer from order:', error.message || error);
    return null;
  }
};

/**
 * Backfill & synchronize all customers from past orders for a tenant.
 */
const syncAllCustomersFromOrders = async (tenantId) => {
  try {
    if (!tenantId) return 0;

    const orders = await Order.find({ tenantId })
      .select('tenantId customerName phone customerEmail totalPrice createdAt')
      .sort({ createdAt: 1 })
      .lean();

    const customerMap = new Map();

    for (const order of orders) {
      const email = String(order.customerEmail || '').trim().toLowerCase();
      if (!email) continue;

      const name = String(order.customerName || 'Valued Customer').trim();
      const phone = String(order.phone || '').trim();
      const amount = Number(order.totalPrice || 0);
      const orderDate = new Date(order.createdAt || Date.now());

      if (!customerMap.has(email)) {
        customerMap.set(email, {
          tenantId,
          name,
          email,
          phone,
          totalOrders: 1,
          totalSpent: amount,
          firstOrderAt: orderDate,
          lastOrderAt: orderDate,
          marketingOptIn: true,
        });
      } else {
        const existing = customerMap.get(email);
        existing.totalOrders += 1;
        existing.totalSpent += amount;
        existing.lastOrderAt = orderDate;
        if (name && existing.name === 'Valued Customer') {
          existing.name = name;
        }
        if (phone && !existing.phone) {
          existing.phone = phone;
        }
      }
    }

    const bulkOps = [];
    for (const [email, data] of customerMap.entries()) {
      bulkOps.push({
        updateOne: {
          filter: { tenantId, email },
          update: {
            $setOnInsert: {
              tenantId: data.tenantId,
              email: data.email,
              firstOrderAt: data.firstOrderAt,
              marketingOptIn: true,
            },
            $set: {
              name: data.name,
              phone: data.phone,
              totalOrders: data.totalOrders,
              totalSpent: data.totalSpent,
              lastOrderAt: data.lastOrderAt,
            },
          },
          upsert: true,
        },
      });
    }

    if (bulkOps.length > 0) {
      await Customer.bulkWrite(bulkOps);
    }

    return customerMap.size;
  } catch (error) {
    console.error('[CustomerHelper] Error backfilling customers:', error.message || error);
    return 0;
  }
};

module.exports = {
  syncCustomerFromOrder,
  syncAllCustomersFromOrders,
};
