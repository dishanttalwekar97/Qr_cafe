const mongoose = require('mongoose');

const campaignSchema = new mongoose.Schema(
  {
    tenantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Tenant', required: true, index: true },
    name: { type: String, required: true, trim: true },
    offerTitle: { type: String, required: true, trim: true },
    discountType: {
      type: String,
      enum: ['percentage', 'fixed'],
      default: 'percentage',
    },
    discountValue: { type: Number, required: true, min: 0 },
    couponCode: { type: String, trim: true, uppercase: true, default: '' },
    startDate: { type: Date, default: null },
    endDate: { type: Date, default: null },
    subject: { type: String, required: true, trim: true },
    emailBody: { type: String, required: true },
    targetSegment: {
      type: String,
      enum: ['all', 'last_7', 'last_30', 'last_90', 'inactive_30', 'inactive_60', 'inactive_90'],
      default: 'all',
    },
    minOrderCount: { type: Number, default: 1, min: 1 },
    scheduledAt: { type: Date, default: null, index: true },
    status: {
      type: String,
      enum: [
        'DRAFT',
        'SCHEDULED',
        'QUEUED',
        'SENDING',
        'COMPLETED',
        'PARTIALLY_COMPLETED',
        'FAILED',
        'CANCELLED',
      ],
      default: 'DRAFT',
      index: true,
    },
    totalRecipients: { type: Number, default: 0 },
    sentCount: { type: Number, default: 0 },
    failedCount: { type: Number, default: 0 },
    skippedCount: { type: Number, default: 0 },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin' },
  },
  {
    timestamps: true,
  }
);

campaignSchema.index({ tenantId: 1, status: 1, scheduledAt: 1 });

module.exports = mongoose.model('Campaign', campaignSchema);
