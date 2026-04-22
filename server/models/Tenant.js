const mongoose = require('mongoose');

const tenantSchema = new mongoose.Schema({
  name: { type: String, required: true, unique: true, trim: true },
  cafeCode: { type: String, required: true, unique: true, trim: true },
  stripeCustomerId: { type: String },
  createdAt: { type: Date, default: Date.now },
  // Add more fields as needed (branding, contact info, etc)
});

module.exports = mongoose.model('Tenant', tenantSchema);