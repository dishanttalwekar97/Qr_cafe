const mongoose = require('mongoose');

const customerSchema = new mongoose.Schema(
  {
    tenantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Tenant', required: true, index: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true, lowercase: true },
    phone: { type: String, trim: true, default: '' },
    totalOrders: { type: Number, default: 1, min: 0 },
    totalSpent: { type: Number, default: 0, min: 0 },
    firstOrderAt: { type: Date, default: Date.now },
    lastOrderAt: { type: Date, default: Date.now },
    marketingOptIn: { type: Boolean, default: true, index: true },
  },
  {
    timestamps: true,
  }
);

// Compound index to guarantee uniqueness per tenant & email
customerSchema.index({ tenantId: 1, email: 1 }, { unique: true });
customerSchema.index({ tenantId: 1, lastOrderAt: -1 });

module.exports = mongoose.model('Customer', customerSchema);
