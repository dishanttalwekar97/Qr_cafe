const mongoose = require('mongoose');

const tableSchema = new mongoose.Schema({
  tenantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Tenant', required: true, index: true },
  tableNumber: { type: Number, required: true },
  qrToken: { type: String, required: true, unique: true, index: true, trim: true },
  qrCode: { type: String, default: '' },
  createdAt: { type: Date, default: Date.now },
});

tableSchema.index({ tenantId: 1, tableNumber: 1 }, { unique: true });

module.exports = mongoose.model('Table', tableSchema);
