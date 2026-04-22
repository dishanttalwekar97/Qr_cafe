const crypto = require('crypto');

const generateQrToken = () => crypto.randomBytes(24).toString('base64url');

const buildTableScanUrl = (qrToken) => {
  const frontendUrl = (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/+$/, '');
  return `${frontendUrl}/scan/${qrToken}`;
};

module.exports = {
  generateQrToken,
  buildTableScanUrl,
};
