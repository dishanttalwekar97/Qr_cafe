const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const Admin = require('../models/Admin');

const generateToken = (adminId) => {
  return jwt.sign({ id: adminId }, process.env.JWT_SECRET, { expiresIn: '7d' });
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
    const { username, password } = req.body;
    const normalizedUsername = String(username || '').trim();

    if (!normalizedUsername || !password) {
      return res
        .status(400)
        .json({ message: 'Username and password are required.' });
    }

    const adminCount = await Admin.countDocuments();
    if (adminCount > 0) {
      return res.status(403).json({
        message: 'Admin registration is disabled after first admin creation.',
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const admin = await Admin.create({
      username: normalizedUsername,
      password: hashedPassword,
    });

    const token = generateToken(admin._id);

    return res.status(201).json({
      token,
      admin: {
        id: admin._id,
        username: admin.username,
      },
    });
  } catch (error) {
    next(error);
  }
};

const login = async (req, res, next) => {
  try {
    const { username, password } = req.body;
    const normalizedUsername = String(username || '').trim();

    if (!normalizedUsername || !password) {
      return res
        .status(400)
        .json({ message: 'Username and password are required.' });
    }

    let admin = await Admin.findOne({ username: normalizedUsername });
    let isMatch = false;

    if (admin) {
      isMatch = await bcrypt.compare(password, admin.password);
    }

    if (!isMatch) {
      const fallbackAdmin = await loginWithEnvFallback({
        normalizedUsername,
        password,
      });

      if (!fallbackAdmin) {
        return res.status(401).json({ message: 'Invalid credentials.' });
      }

      admin = fallbackAdmin;
    }

    const token = generateToken(admin._id);

    return res.json({
      token,
      admin: {
        id: admin._id,
        username: admin.username,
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