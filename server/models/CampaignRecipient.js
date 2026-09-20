const mongoose = require('mongoose');

const campaignRecipientSchema = new mongoose.Schema(
  {
    tenantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Tenant', required: true, index: true },
    campaignId: { type: mongoose.Schema.Types.ObjectId, ref: 'Campaign', required: true, index: true },
    customerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', default: null },
    email: { type: String, required: true, trim: true, lowercase: true },
    customerName: { type: String, trim: true, default: 'Valued Customer' },
    status: {
      type: String,
      enum: ['PENDING', 'SENT', 'FAILED', 'SKIPPED'],
      default: 'PENDING',
      index: true,
    },
    sentAt: { type: Date, default: null },
    failedAt: { type: Date, default: null },
    errorMessage: { type: String, default: '' },
  },
  {
    timestamps: true,
  }
);

campaignRecipientSchema.index({ campaignId: 1, status: 1 });
campaignRecipientSchema.index({ campaignId: 1, email: 1 }, { unique: true });

module.exports = mongoose.model('CampaignRecipient', campaignRecipientSchema);
