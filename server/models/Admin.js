const mongoose = require('mongoose');

const adminSchema = new mongoose.Schema({
  tenantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Tenant', required: true, index: true },
  username: { type: String, required: true, unique: true, trim: true },
  password: { type: String, required: true },
});

module.exports = mongoose.model('Admin', adminSchema);