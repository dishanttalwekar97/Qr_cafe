const Table = require('../models/Table');

const normalizeQrToken = (value) => String(value || '').trim();

const buildTableRoom = ({ tenantId, tableId }) => `table-${tenantId}-${tableId}`;
const buildAdminRoom = (tenantId) => `admin-${tenantId}`;

const attachAuthenticatedCafeContext = (req, res, next) => {
  if (!req.user?.tenantId) {
    return res.status(401).json({ message: 'Unauthorized: cafe context missing.' });
  }

  // attach basic tenant info; include razorpay account if available
  const Tenant = require('../models/Tenant');
  Tenant.findById(req.user.tenantId)
    .select('_id razorpayAccountId kycStatus subscriptionStatus')
    .lean()
    .then((tenant) => {
      req.cafeContext = {
        cafeId: req.user.tenantId,
        tenantId: req.user.tenantId,
        source: 'auth',
        razorpayAccountId: tenant?.razorpayAccountId || '',
        kycStatus: tenant?.kycStatus || 'pending',
        subscriptionStatus: tenant?.subscriptionStatus || 'inactive',
      };
      return next();
    })
    .catch(next);

  return next();
};

const requirePublicCafeContext = async (req, res, next) => {
  try {
    const qrToken = normalizeQrToken(
      req.params.qrToken || req.body.qrToken || req.query.qrToken || req.headers['x-qr-token']
    );

    if (!qrToken) {
      return res.status(400).json({ message: 'QR token is required.' });
    }

    const table = await Table.findOne({ qrToken })
      .select('_id tenantId tableNumber qrToken')
      .lean();

    if (!table) {
      return res.status(404).json({ message: 'Invalid or expired QR code.' });
    }

    // include tenant razorpay info
    const Tenant = require('../models/Tenant');
    const tenant = await Tenant.findById(table.tenantId).select('_id razorpayAccountId kycStatus subscriptionStatus').lean();

    req.cafeContext = {
      cafeId: table.tenantId,
      tenantId: table.tenantId,
      tableId: table._id,
      tableNumber: table.tableNumber,
      qrToken: table.qrToken,
      source: 'qr',
      razorpayAccountId: tenant?.razorpayAccountId || '',
      kycStatus: tenant?.kycStatus || 'pending',
      subscriptionStatus: tenant?.subscriptionStatus || 'inactive',
    };

    return next();
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  attachAuthenticatedCafeContext,
  requirePublicCafeContext,
  buildTableRoom,
  buildAdminRoom,
};
