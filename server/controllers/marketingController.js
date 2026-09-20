const Campaign = require('../models/Campaign');
const CampaignRecipient = require('../models/CampaignRecipient');
const Customer = require('../models/Customer');
const Tenant = require('../models/Tenant');
const { syncAllCustomersFromOrders } = require('../utils/customerHelper');
const { processCampaignQueue } = require('../utils/campaignWorker');
const { generateCampaignEmailContent } = require('../utils/aiEmailGenerator');

/**
 * Build Mongoose query for target customer segments
 */
const buildSegmentQuery = (tenantId, segment, minOrders = 1) => {
  const query = {
    tenantId,
    marketingOptIn: true,
  };

  if (minOrders && Number(minOrders) > 1) {
    query.totalOrders = { $gte: Number(minOrders) };
  }

  const now = new Date();

  if (segment === 'last_7') {
    const d = new Date(now);
    d.setDate(d.getDate() - 7);
    query.lastOrderAt = { $gte: d };
  } else if (segment === 'last_30') {
    const d = new Date(now);
    d.setDate(d.getDate() - 30);
    query.lastOrderAt = { $gte: d };
  } else if (segment === 'last_90') {
    const d = new Date(now);
    d.setDate(d.getDate() - 90);
    query.lastOrderAt = { $gte: d };
  } else if (segment === 'inactive_30') {
    const d = new Date(now);
    d.setDate(d.getDate() - 30);
    query.lastOrderAt = { $lte: d };
  } else if (segment === 'inactive_60') {
    const d = new Date(now);
    d.setDate(d.getDate() - 60);
    query.lastOrderAt = { $lte: d };
  } else if (segment === 'inactive_90') {
    const d = new Date(now);
    d.setDate(d.getDate() - 90);
    query.lastOrderAt = { $lte: d };
  }

  return query;
};

/**
 * GET /api/marketing/analytics
 */
const getMarketingAnalytics = async (req, res, next) => {
  try {
    const tenantId = req.cafeContext.cafeId;

    // Auto-sync customer records from past orders if Customer table is empty
    const existingCount = await Customer.countDocuments({ tenantId });
    if (existingCount === 0) {
      await syncAllCustomersFromOrders(tenantId);
    }

    const [totalCustomers, optInCustomers, totalCampaigns, campaigns] = await Promise.all([
      Customer.countDocuments({ tenantId }),
      Customer.countDocuments({ tenantId, marketingOptIn: true }),
      Campaign.countDocuments({ tenantId }),
      Campaign.find({ tenantId }).sort({ createdAt: -1 }),
    ]);

    const sentCount = campaigns.reduce((sum, c) => sum + (c.sentCount || 0), 0);
    const failedCount = campaigns.reduce((sum, c) => sum + (c.failedCount || 0), 0);
    const skippedCount = campaigns.reduce((sum, c) => sum + (c.skippedCount || 0), 0);
    const totalEmailsProcessed = sentCount + failedCount + skippedCount;

    return res.json({
      totalCustomers,
      optInCustomers,
      totalCampaigns,
      sentCount,
      failedCount,
      skippedCount,
      totalEmailsProcessed,
      recentCampaigns: campaigns.slice(0, 5),
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/marketing/customers
 */
const getCustomers = async (req, res, next) => {
  try {
    const tenantId = req.cafeContext.cafeId;
    const { segment = 'all', minOrders = 1 } = req.query;

    const query = buildSegmentQuery(tenantId, segment, minOrders);
    const customers = await Customer.find(query).sort({ lastOrderAt: -1 }).lean();

    return res.json({
      count: customers.length,
      customers,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/marketing/campaigns
 */
const getCampaigns = async (req, res, next) => {
  try {
    const tenantId = req.cafeContext.cafeId;
    const campaigns = await Campaign.find({ tenantId }).sort({ createdAt: -1 });
    return res.json(campaigns);
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/marketing/campaigns/:id
 */
const getCampaignById = async (req, res, next) => {
  try {
    const tenantId = req.cafeContext.cafeId;
    const { id } = req.params;

    const campaign = await Campaign.findOne({ _id: id, tenantId });
    if (!campaign) {
      return res.status(404).json({ message: 'Campaign not found.' });
    }

    const recipients = await CampaignRecipient.find({ campaignId: id }).sort({ createdAt: 1 });

    return res.json({
      campaign,
      recipients,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/marketing/campaigns
 */
const createCampaign = async (req, res, next) => {
  try {
    const tenantId = req.cafeContext.cafeId;
    const {
      name,
      offerTitle,
      discountType = 'percentage',
      discountValue,
      couponCode = '',
      startDate,
      endDate,
      subject,
      emailBody,
      targetSegment = 'all',
      minOrderCount = 1,
      scheduledAt,
    } = req.body;

    if (!name || !offerTitle || discountValue === undefined || !subject || !emailBody) {
      return res.status(400).json({
        message: 'name, offerTitle, discountValue, subject, and emailBody are required.',
      });
    }

    const isScheduled = scheduledAt && new Date(scheduledAt) > new Date();

    const campaign = await Campaign.create({
      tenantId,
      name: String(name).trim(),
      offerTitle: String(offerTitle).trim(),
      discountType,
      discountValue: Number(discountValue),
      couponCode: String(couponCode || '').trim().toUpperCase(),
      startDate: startDate ? new Date(startDate) : null,
      endDate: endDate ? new Date(endDate) : null,
      subject: String(subject).trim(),
      emailBody: String(emailBody),
      targetSegment,
      minOrderCount: Number(minOrderCount) || 1,
      scheduledAt: isScheduled ? new Date(scheduledAt) : null,
      status: isScheduled ? 'SCHEDULED' : 'DRAFT',
      createdBy: req.user?._id || null,
    });

    return res.status(201).json(campaign);
  } catch (error) {
    next(error);
  }
};

/**
 * PUT /api/marketing/campaigns/:id
 */
const updateCampaign = async (req, res, next) => {
  try {
    const tenantId = req.cafeContext.cafeId;
    const { id } = req.params;

    const campaign = await Campaign.findOne({ _id: id, tenantId });
    if (!campaign) {
      return res.status(404).json({ message: 'Campaign not found.' });
    }

    if (!['DRAFT', 'SCHEDULED'].includes(campaign.status)) {
      return res.status(400).json({ message: 'Only DRAFT or SCHEDULED campaigns can be edited.' });
    }

    const allowed = [
      'name',
      'offerTitle',
      'discountType',
      'discountValue',
      'couponCode',
      'startDate',
      'endDate',
      'subject',
      'emailBody',
      'targetSegment',
      'minOrderCount',
      'scheduledAt',
    ];

    allowed.forEach((field) => {
      if (req.body[field] !== undefined) {
        campaign[field] = req.body[field];
      }
    });

    if (campaign.scheduledAt && new Date(campaign.scheduledAt) > new Date()) {
      campaign.status = 'SCHEDULED';
    } else if (campaign.status === 'SCHEDULED') {
      campaign.status = 'DRAFT';
    }

    await campaign.save();
    return res.json(campaign);
  } catch (error) {
    next(error);
  }
};

/**
 * DELETE /api/marketing/campaigns/:id
 */
const deleteCampaign = async (req, res, next) => {
  try {
    const tenantId = req.cafeContext.cafeId;
    const { id } = req.params;

    const campaign = await Campaign.findOne({ _id: id, tenantId });
    if (!campaign) {
      return res.status(404).json({ message: 'Campaign not found.' });
    }

    if (['SENDING', 'QUEUED'].includes(campaign.status)) {
      return res.status(400).json({ message: 'Cannot delete a campaign that is currently sending or queued.' });
    }

    await CampaignRecipient.deleteMany({ campaignId: id });
    await campaign.deleteOne();

    return res.json({ message: 'Campaign deleted successfully.' });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/marketing/campaigns/:id/preview
 */
const previewCampaign = async (req, res, next) => {
  try {
    const tenantId = req.cafeContext.cafeId;
    const { targetSegment = 'all', minOrderCount = 1 } = req.body;

    const query = buildSegmentQuery(tenantId, targetSegment, minOrderCount);
    const customers = await Customer.find(query).select('name email totalOrders lastOrderAt').limit(50).lean();

    return res.json({
      estimatedRecipients: customers.length,
      sampleCustomers: customers,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/marketing/campaigns/:id/send
 */
const sendCampaign = async (req, res, next) => {
  try {
    const tenantId = req.cafeContext.cafeId;
    const { id } = req.params;

    const campaign = await Campaign.findOne({ _id: id, tenantId });
    if (!campaign) {
      return res.status(404).json({ message: 'Campaign not found.' });
    }

    if (['SENDING', 'QUEUED', 'COMPLETED'].includes(campaign.status)) {
      return res.status(400).json({ message: `Campaign is already ${campaign.status}.` });
    }

    // Query target customers
    const query = buildSegmentQuery(tenantId, campaign.targetSegment, campaign.minOrderCount);
    const customers = await Customer.find(query).lean();

    if (!customers.length) {
      return res.status(400).json({ message: 'No eligible customers found for this target segment.' });
    }

    // Populate CampaignRecipient records idempotently
    const recipientOps = customers.map((cust) => ({
      updateOne: {
        filter: { campaignId: campaign._id, email: cust.email },
        update: {
          $setOnInsert: {
            tenantId,
            campaignId: campaign._id,
            customerId: cust._id,
            email: cust.email,
            customerName: cust.name || 'Valued Guest',
            status: 'PENDING',
          },
        },
        upsert: true,
      },
    }));

    await CampaignRecipient.bulkWrite(recipientOps);

    campaign.totalRecipients = customers.length;
    campaign.status = campaign.scheduledAt && new Date(campaign.scheduledAt) > new Date() ? 'SCHEDULED' : 'QUEUED';
    await campaign.save();

    if (campaign.status === 'QUEUED') {
      processCampaignQueue().catch((err) => console.error('Campaign worker trigger error:', err));
    }

    return res.json(campaign);
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/marketing/campaigns/:id/cancel
 */
const cancelCampaign = async (req, res, next) => {
  try {
    const tenantId = req.cafeContext.cafeId;
    const { id } = req.params;

    const campaign = await Campaign.findOne({ _id: id, tenantId });
    if (!campaign) {
      return res.status(404).json({ message: 'Campaign not found.' });
    }

    campaign.status = 'CANCELLED';
    await campaign.save();

    await CampaignRecipient.updateMany(
      { campaignId: id, status: 'PENDING' },
      { $set: { status: 'SKIPPED', errorMessage: 'Campaign cancelled by admin' } }
    );

    return res.json(campaign);
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/marketing/campaigns/:id/retry-failed
 */
const retryFailedRecipients = async (req, res, next) => {
  try {
    const tenantId = req.cafeContext.cafeId;
    const { id } = req.params;

    const campaign = await Campaign.findOne({ _id: id, tenantId });
    if (!campaign) {
      return res.status(404).json({ message: 'Campaign not found.' });
    }

    const failedRecipients = await CampaignRecipient.find({ campaignId: id, status: 'FAILED' });
    if (!failedRecipients.length) {
      return res.status(400).json({ message: 'No failed recipients to retry.' });
    }

    await CampaignRecipient.updateMany(
      { campaignId: id, status: 'FAILED' },
      { $set: { status: 'PENDING', errorMessage: '' } }
    );

    campaign.status = 'QUEUED';
    await campaign.save();

    processCampaignQueue().catch((err) => console.error('Campaign retry trigger error:', err));

    return res.json({
      message: `Retrying ${failedRecipients.length} failed recipients.`,
      campaign,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/marketing/ai/generate
 */
const generateAiEmail = async (req, res, next) => {
  try {
    const tenantId = req.cafeContext.cafeId;
    const tenant = await Tenant.findById(tenantId).select('name').lean();
    const cafeName = tenant?.name || 'Smart QR Cafe';

    const { offerTitle, discountType, discountValue, couponCode, targetAudience, tone } = req.body;

    const content = await generateCampaignEmailContent({
      offerTitle,
      discountType,
      discountValue,
      couponCode,
      targetAudience,
      tone,
      cafeName,
    });

    return res.json(content);
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/marketing/unsubscribe (Public endpoint)
 */
const unsubscribeCustomer = async (req, res, next) => {
  try {
    const { tenantId, email } = req.query;

    if (!tenantId || !email) {
      return res.status(400).send('Invalid unsubscribe link.');
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    await Customer.updateOne(
      { tenantId, email: normalizedEmail },
      { $set: { marketingOptIn: false } }
    );

    return res.send(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>Unsubscribed Successfully</title>
        <style>
          body { font-family: sans-serif; background: #0f172a; color: #f8fafc; text-align: center; padding: 50px 20px; }
          .card { max-width: 480px; margin: 0 auto; background: #1e293b; border: 1px solid #334155; padding: 32px; border-radius: 16px; }
          h1 { color: #f97316; font-size: 24px; }
          p { color: #94a3b8; font-size: 15px; }
        </style>
      </head>
      <body>
        <div class="card">
          <h1>Unsubscribed</h1>
          <p>You have successfully unsubscribed from promotional marketing emails from this cafe.</p>
          <p>You will still receive essential transactional emails such as order bills and payment receipts.</p>
        </div>
      </body>
      </html>
    `);
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getMarketingAnalytics,
  getCustomers,
  getCampaigns,
  getCampaignById,
  createCampaign,
  updateCampaign,
  deleteCampaign,
  previewCampaign,
  sendCampaign,
  cancelCampaign,
  retryFailedRecipients,
  generateAiEmail,
  unsubscribeCustomer,
};
