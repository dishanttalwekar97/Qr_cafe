const mongoose = require('mongoose');

const tenantSchema = new mongoose.Schema({
  name: { type: String, required: true, unique: true, trim: true },
  cafeCode: { type: String, required: true, unique: true, trim: true },
  stripeCustomerId: { type: String },
  // Razorpay connect account id for this cafe (sub-account / partner account)
  razorpayAccountId: { type: String, default: '' },
  // KYC and subscription status
  kycStatus: { type: String, enum: ['pending', 'completed', 'rejected'], default: 'pending' },
  subscriptionStatus: { type: String, enum: ['active', 'inactive', 'past_due', 'expired'], default: 'active' },
  subscriptionPlan: { type: String, enum: ['1_month', '2_months', '3_months', '6_months', '12_months'], default: '1_month' },
  subscriptionDurationMonths: { type: Number, default: 1 },
  subscriptionStartDate: { type: Date, default: Date.now },
  subscriptionEndDate: { type: Date },
  licenseKey: { type: String },
  planPrice: { type: Number, default: 0 },
  createdAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model('Tenant', tenantSchema);