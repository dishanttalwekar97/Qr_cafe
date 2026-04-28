const mongoose = require('mongoose');

const tenantSchema = new mongoose.Schema({
  name: { type: String, required: true, unique: true, trim: true },
  cafeCode: { type: String, required: true, unique: true, trim: true },
  stripeCustomerId: { type: String },
  // Razorpay connect account id for this cafe (sub-account / partner account)
  razorpayAccountId: { type: String, default: '' },
  // KYC and subscription status
  kycStatus: { type: String, enum: ['pending', 'completed', 'rejected'], default: 'pending' },
  subscriptionStatus: { type: String, enum: ['active', 'inactive', 'past_due'], default: 'inactive' },
  createdAt: { type: Date, default: Date.now },
  // Add more fields as needed (branding, contact info, etc)
});

module.exports = mongoose.model('Tenant', tenantSchema);