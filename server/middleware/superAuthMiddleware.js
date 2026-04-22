const jwt = require('jsonwebtoken');
const SuperAdmin = require('../models/SuperAdmin');

const superProtect = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ')
      ? authHeader.split(' ')[1]
      : null;
    if (!token) {
      return res.status(401).json({ message: 'Unauthorized: token missing' });
    }
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    if (decoded.role !== 'superadmin') {
      return res.status(401).json({ message: 'Unauthorized: not super admin' });
    }
    const superAdmin = await SuperAdmin.findById(decoded.id);
    if (!superAdmin) {
      return res.status(401).json({ message: 'Unauthorized: super admin not found' });
    }
    req.superAdmin = superAdmin;
    next();
  } catch (error) {
    return res.status(401).json({ message: 'Unauthorized: invalid token' });
  }
};

module.exports = { superProtect };