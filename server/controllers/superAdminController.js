const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const Admin = require('../models/Admin');
const MenuItem = require('../models/MenuItem');
const Order = require('../models/Order');
const SuperAdmin = require('../models/SuperAdmin');
const Table = require('../models/Table');
const Tenant = require('../models/Tenant');
const { createSubAccount, createSubAccountOnboardingLink } = require('../utils/razorpay');

const PLATFORM_FEE_RATE = 0.1;
const PAYMENT_GATEWAY_COST_RATE = 0.03;

const generateSuperToken = (superAdminId) =>
  jwt.sign({ id: superAdminId, role: 'superadmin' }, process.env.JWT_SECRET, {
    expiresIn: '7d',
  });

const getPaymentStatus = (tenant) =>
  tenant?.stripeCustomerId ? 'active' : 'inactive';

const buildCafeMetrics = (tenant, orders = []) => {
  const totalOrders = orders.length;
  const grossRevenue = orders.reduce(
    (sum, order) => sum + Number(order.totalPrice || 0),
    0
  );
  const platformRevenue = Number(
    (grossRevenue * PLATFORM_FEE_RATE).toFixed(2)
  );
  const processingCost = Number(
    (
      grossRevenue *
      (tenant?.stripeCustomerId ? PAYMENT_GATEWAY_COST_RATE : 0)
    ).toFixed(2)
  );
  const platformProfit = Number(
    (platformRevenue - processingCost).toFixed(2)
  );
  const cafeNetRevenue = Number(
    (grossRevenue - platformRevenue - processingCost).toFixed(2)
  );

  return {
    totalOrders,
    grossRevenue,
    platformRevenue,
    processingCost,
    platformProfit,
    cafeNetRevenue,
    paymentStatus: getPaymentStatus(tenant),
  };
};

const superLogin = async (req, res, next) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res
        .status(400)
        .json({ message: 'Username and password are required.' });
    }

    const superAdmin = await SuperAdmin.findOne({ username: String(username).trim() });
    if (!superAdmin) {
      return res.status(401).json({ message: 'Invalid credentials.' });
    }

    const isMatch = await bcrypt.compare(password, superAdmin.password);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid credentials.' });
    }

    const token = generateSuperToken(superAdmin._id);
    return res.json({
      token,
      superAdmin: { id: superAdmin._id, username: superAdmin.username },
    });
  } catch (error) {
    return next(error);
  }
};

const getOverview = async (_req, res, next) => {
  try {
    const [tenants, orders] = await Promise.all([
      Tenant.find().sort({ createdAt: -1 }),
      Order.find().lean(),
    ]);

    const orderMap = new Map();
    orders.forEach((order) => {
      const key = String(order.tenantId);
      if (!orderMap.has(key)) {
        orderMap.set(key, []);
      }
      orderMap.get(key).push(order);
    });

    const summary = tenants.reduce(
      (acc, tenant) => {
        const metrics = buildCafeMetrics(
          tenant,
          orderMap.get(String(tenant._id)) || []
        );

        acc.totalCafes += 1;
        acc.activeSubscriptions += metrics.paymentStatus === 'active' ? 1 : 0;
        acc.inactiveSubscriptions += metrics.paymentStatus === 'inactive' ? 1 : 0;
        acc.totalOrders += metrics.totalOrders;
        acc.grossRevenue += metrics.grossRevenue;
        acc.platformRevenue += metrics.platformRevenue;
        acc.processingCost += metrics.processingCost;
        acc.platformProfit += metrics.platformProfit;
        acc.cafeNetRevenue += metrics.cafeNetRevenue;
        return acc;
      },
      {
        totalCafes: 0,
        activeSubscriptions: 0,
        inactiveSubscriptions: 0,
        totalOrders: 0,
        grossRevenue: 0,
        platformRevenue: 0,
        processingCost: 0,
        platformProfit: 0,
        cafeNetRevenue: 0,
      }
    );

    return res.json(summary);
  } catch (error) {
    return next(error);
  }
};

const getCafes = async (_req, res, next) => {
  try {
    const [tenants, admins, orders] = await Promise.all([
      Tenant.find().sort({ createdAt: -1 }).lean(),
      Admin.find().select('tenantId username').lean(),
      Order.find().lean(),
    ]);

    const adminMap = new Map(
      admins.map((admin) => [String(admin.tenantId), admin])
    );

    const orderMap = new Map();
    orders.forEach((order) => {
      const key = String(order.tenantId);
      if (!orderMap.has(key)) {
        orderMap.set(key, []);
      }
      orderMap.get(key).push(order);
    });

    const cafes = tenants.map((tenant) => {
      const admin = adminMap.get(String(tenant._id));
      const metrics = buildCafeMetrics(
        tenant,
        orderMap.get(String(tenant._id)) || []
      );

      return {
        ...tenant,
        admin: admin
          ? {
              id: admin._id,
              username: admin.username,
            }
          : null,
        metrics,
      };
    });

    return res.json(cafes);
  } catch (error) {
    return next(error);
  }
};

const getCafeAnalytics = async (req, res, next) => {
  try {
    const tenantId = req.params.id;

    const [tenant, admin, orders] = await Promise.all([
      Tenant.findById(tenantId).lean(),
      Admin.findOne({ tenantId }).select('username').lean(),
      Order.find({ tenantId }).sort({ createdAt: -1 }).lean(),
    ]);

    if (!tenant) {
      return res.status(404).json({ message: 'Cafe not found.' });
    }

    const metrics = buildCafeMetrics(tenant, orders);
    const latestOrders = orders.slice(0, 5).map((order) => ({
      _id: order._id,
      customerName: order.customerName,
      tableNumber: order.tableNumber,
      totalPrice: order.totalPrice,
      status: order.status,
      createdAt: order.createdAt,
    }));

    return res.json({
      cafe: {
        id: tenant._id,
        name: tenant.name,
        cafeCode: tenant.cafeCode,
        createdAt: tenant.createdAt,
        paymentStatus: metrics.paymentStatus,
        adminUsername: admin?.username || '',
      },
      metrics,
      latestOrders,
    });
  } catch (error) {
    return next(error);
  }
};

const createCafe = async (req, res, next) => {
  try {
    const {
      cafeName,
      cafeCode,
      username,
      password,
      stripeCustomerId,
    } = req.body;

    const nextCafeName = String(cafeName || '').trim();
    const nextCafeCode = String(cafeCode || '').trim().toLowerCase();
    const nextUsername = String(username || '').trim();
    const nextPassword = String(password || '');

    if (!nextCafeName || !nextCafeCode || !nextUsername || !nextPassword) {
      return res.status(400).json({
        message: 'Cafe name, cafe code, username, and password are required.',
      });
    }

    const [duplicateTenant, duplicateAdmin] = await Promise.all([
      Tenant.findOne({ cafeCode: nextCafeCode }).lean(),
      Admin.findOne({ username: nextUsername }).lean(),
    ]);

    if (duplicateTenant) {
      return res.status(400).json({ message: 'Cafe code is already in use.' });
    }

    if (duplicateAdmin) {
      return res.status(400).json({ message: 'Username is already in use.' });
    }

    const tenant = await Tenant.create({
      name: nextCafeName,
      cafeCode: nextCafeCode,
      ...(typeof stripeCustomerId === 'string' && stripeCustomerId.trim()
        ? { stripeCustomerId: stripeCustomerId.trim() }
        : {}),
    });

    const admin = await Admin.create({
      tenantId: tenant._id,
      username: nextUsername,
      password: await bcrypt.hash(nextPassword, 10),
    });

    return res.status(201).json({
      message: 'Cafe created successfully.',
      cafe: {
        id: tenant._id,
        name: tenant.name,
        cafeCode: tenant.cafeCode,
        stripeCustomerId: tenant.stripeCustomerId || '',
        admin: {
          id: admin._id,
          username: admin.username,
        },
      },
    });
  } catch (error) {
    return next(error);
  }
};

const deleteCafe = async (req, res, next) => {
  try {
    const tenantId = req.params.id;

    const tenant = await Tenant.findById(tenantId);
    if (!tenant) {
      return res.status(404).json({ message: 'Cafe not found.' });
    }

    await Promise.all([
      Admin.deleteMany({ tenantId }),
      MenuItem.deleteMany({ tenantId }),
      Order.deleteMany({ tenantId }),
      Table.deleteMany({ tenantId }),
    ]);

    await Tenant.deleteOne({ _id: tenantId });

    return res.json({
      message: 'Cafe deleted successfully.',
      deletedCafe: {
        id: tenantId,
        name: tenant.name,
        cafeCode: tenant.cafeCode,
      },
    });
  } catch (error) {
    return next(error);
  }
};

// Superadmin: create Razorpay sub-account for a tenant
const createTenantRazorpaySubAccount = async (req, res, next) => {
  try {
    const tenantId = req.params.id;
    const tenant = await Tenant.findById(tenantId);
    if (!tenant) return res.status(404).json({ message: 'Cafe not found.' });

    const { name, email, contact } = req.body;
    const payload = {
      name: String(name || tenant.name).trim(),
      email: String(email || '').trim(),
      contact: String(contact || '').trim(),
      type: 'merchant',
    };

    const result = await createSubAccount(payload);
    if (!result || !result.id) return res.status(500).json({ message: 'Failed to create sub-account' });

    tenant.razorpayAccountId = result.id;
    await tenant.save();

    return res.json({ ok: true, subAccount: result });
  } catch (err) {
    next(err);
  }
};

// Superadmin: create onboarding link for tenant's sub-account
const createTenantOnboardingLink = async (req, res, next) => {
  try {
    const tenantId = req.params.id;
    const tenant = await Tenant.findById(tenantId);
    if (!tenant || !tenant.razorpayAccountId) return res.status(400).json({ message: 'Tenant or sub-account not found.' });

    const { redirectUrl } = req.body;
    const payload = { redirect_url: redirectUrl || process.env.FRONTEND_URL || 'http://localhost:5173' };

    const link = await createSubAccountOnboardingLink(tenant.razorpayAccountId, payload);
    return res.json({ ok: true, link });
  } catch (err) {
    next(err);
  }
};

// Superadmin: update tenant subscription status (manual override)
const updateTenantSubscriptionStatus = async (req, res, next) => {
  try {
    const tenantId = req.params.id;
    const { subscriptionStatus } = req.body;
    if (!['active', 'inactive', 'past_due'].includes(subscriptionStatus)) {
      return res.status(400).json({ message: 'Invalid subscription status.' });
    }

    const tenant = await Tenant.findById(tenantId);
    if (!tenant) return res.status(404).json({ message: 'Tenant not found.' });

    tenant.subscriptionStatus = subscriptionStatus;
    await tenant.save();

    return res.json({ ok: true, subscriptionStatus: tenant.subscriptionStatus });
  } catch (err) {
    next(err);
  }
};

const updateCafeAccess = async (req, res, next) => {
  try {
    const tenantId = req.params.id;
    const {
      cafeName,
      cafeCode,
      username,
      password,
      stripeCustomerId,
    } = req.body;

    const tenant = await Tenant.findById(tenantId);
    if (!tenant) {
      return res.status(404).json({ message: 'Cafe not found.' });
    }

    const admin = await Admin.findOne({ tenantId });
    if (!admin) {
      return res
        .status(404)
        .json({ message: 'Cafe admin account not found for this cafe.' });
    }

    const nextCafeName = String(cafeName || tenant.name).trim();
    const nextCafeCode = String(cafeCode || tenant.cafeCode)
      .trim()
      .toLowerCase();
    const nextUsername = String(username || admin.username).trim();

    if (!nextCafeName || !nextCafeCode || !nextUsername) {
      return res.status(400).json({
        message: 'Cafe name, cafe code, and username are required.',
      });
    }

    const [duplicateTenant, duplicateAdmin] = await Promise.all([
      Tenant.findOne({
        cafeCode: nextCafeCode,
        _id: { $ne: tenantId },
      }).lean(),
      Admin.findOne({
        username: nextUsername,
        _id: { $ne: admin._id },
      }).lean(),
    ]);

    if (duplicateTenant) {
      return res.status(400).json({ message: 'Cafe code is already in use.' });
    }

    if (duplicateAdmin) {
      return res.status(400).json({ message: 'Username is already in use.' });
    }

    tenant.name = nextCafeName;
    tenant.cafeCode = nextCafeCode;

    if (typeof stripeCustomerId === 'string') {
      tenant.stripeCustomerId = stripeCustomerId.trim() || undefined;
    }

    admin.username = nextUsername;

    if (password) {
      admin.password = await bcrypt.hash(password, 10);
    }

    await Promise.all([tenant.save(), admin.save()]);

    return res.json({
      message: 'Cafe access updated successfully.',
      cafe: {
        id: tenant._id,
        name: tenant.name,
        cafeCode: tenant.cafeCode,
        stripeCustomerId: tenant.stripeCustomerId || '',
        admin: {
          id: admin._id,
          username: admin.username,
        },
      },
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  superLogin,
  getOverview,
  getCafes,
  getCafeAnalytics,
  createCafe,
  deleteCafe,
  updateCafeAccess,
  createTenantRazorpaySubAccount,
  createTenantOnboardingLink,
  updateTenantSubscriptionStatus,
};
