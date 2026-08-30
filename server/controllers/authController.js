const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const Admin = require('../models/Admin');

const generateToken = (adminId, tenantId) => {
  return jwt.sign({ id: adminId, tenantId }, process.env.JWT_SECRET, { expiresIn: '7d' });
};

const loginWithEnvFallback = async ({ normalizedUsername, password }) => {
  const envUsername = String(process.env.ADMIN_USERNAME || '').trim();
  const envPassword = process.env.ADMIN_PASSWORD || '';

  if (!envUsername || !envPassword) {
    return null;
  }

  if (normalizedUsername !== envUsername || password !== envPassword) {
    return null;
  }

  const hashedPassword = await bcrypt.hash(envPassword, 10);
  const admin = await Admin.findOneAndUpdate(
    { username: envUsername },
    { username: envUsername, password: hashedPassword },
    { new: true, upsert: true, setDefaultsOnInsert: true }
  );

  return admin;
};

const register = async (req, res, next) => {
  try {
    const { username, password, tenantName, cafeCode } = req.body;
    const normalizedUsername = String(username || '').trim();
    const normalizedTenantName = String(tenantName || '').trim();
    const normalizedCafeCode = String(cafeCode || '').trim().toLowerCase();

    if (!normalizedUsername || !password || !normalizedTenantName || !normalizedCafeCode) {
      return res
        .status(400)
        .json({ message: 'Username, password, tenant name, and cafe code are required.' });
    }

    const adminCount = await Admin.countDocuments();
    if (adminCount > 0) {
      return res.status(403).json({
        message: 'Admin registration is disabled after first admin creation.',
      });
    }

    // Create tenant
    const Tenant = require('../models/Tenant');
    let tenant = await Tenant.findOne({ cafeCode: normalizedCafeCode });
    if (!tenant) {
      tenant = await Tenant.create({ name: normalizedTenantName, cafeCode: normalizedCafeCode });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const admin = await Admin.create({
      username: normalizedUsername,
      password: hashedPassword,
      tenantId: tenant._id,
    });

    const token = generateToken(admin._id, tenant._id);

    return res.status(201).json({
      token,
      admin: {
        id: admin._id,
        username: admin.username,
        tenantId: tenant._id,
        tenantName: tenant.name,
        cafeCode: tenant.cafeCode,
      },
    });
  } catch (error) {
    next(error);
  }
};

const login = async (req, res, next) => {
  try {
    const { username, password, cafeCode } = req.body;
    const normalizedUsername = String(username || '').trim();
    const normalizedCafeCode = String(cafeCode || '').trim().toLowerCase();

    if (!normalizedUsername || !password || !normalizedCafeCode) {
      return res
        .status(400)
        .json({ message: 'Cafe code, username and password are required.' });
    }

    // Find tenant by cafeCode or cafe name (case-insensitive)
    const Tenant = require('../models/Tenant');
    const escapedCode = normalizedCafeCode.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const tenant = await Tenant.findOne({
      $or: [
        { cafeCode: normalizedCafeCode },
        { cafeCode: { $regex: new RegExp(`^${escapedCode}$`, 'i') } },
        { name: { $regex: new RegExp(`^${escapedCode}$`, 'i') } },
      ],
    });

    if (!tenant) {
      return res.status(401).json({ message: 'Invalid cafe code. Please check your cafe code or name.' });
    }

    const escapedUsername = normalizedUsername.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    let admin = await Admin.findOne({
      tenantId: tenant._id,
      username: { $regex: new RegExp(`^${escapedUsername}$`, 'i') },
    });
    if (!admin) {
      admin = await Admin.findOne({ username: normalizedUsername, tenantId: tenant._id });
    }
    let isMatch = false;

    if (admin) {
      isMatch = await bcrypt.compare(password, admin.password);
    }

    if (!isMatch) {
      // fallback only for super admin
      const fallbackAdmin = await loginWithEnvFallback({
        normalizedUsername,
        password,
      });

      if (!fallbackAdmin) {
        return res.status(401).json({ message: 'Invalid credentials.' });
      }

      admin = fallbackAdmin;
    }

    const token = generateToken(admin._id, tenant._id);

    return res.json({
      token,
      admin: {
        id: admin._id,
        username: admin.username,
        tenantId: tenant._id,
        tenantName: tenant.name,
        cafeCode: tenant.cafeCode,
      },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  login,
  register,
};