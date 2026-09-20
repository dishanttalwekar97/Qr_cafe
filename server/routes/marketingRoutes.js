const express = require('express');
const {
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
} = require('../controllers/marketingController');
const { protect } = require('../middleware/authMiddleware');
const { attachAuthenticatedCafeContext } = require('../middleware/cafeContextMiddleware');

const router = express.Router();

// Public Unsubscribe Endpoint
router.get('/unsubscribe', unsubscribeCustomer);

// Protected Multi-Tenant Marketing Endpoints
router.use(protect, attachAuthenticatedCafeContext);

router.get('/analytics', getMarketingAnalytics);
router.get('/customers', getCustomers);
router.get('/campaigns', getCampaigns);
router.post('/campaigns', createCampaign);
router.get('/campaigns/:id', getCampaignById);
router.put('/campaigns/:id', updateCampaign);
router.delete('/campaigns/:id', deleteCampaign);

router.post('/campaigns/preview', previewCampaign);
router.post('/campaigns/:id/send', sendCampaign);
router.post('/campaigns/:id/cancel', cancelCampaign);
router.post('/campaigns/:id/retry-failed', retryFailedRecipients);

router.post('/ai/generate', generateAiEmail);

module.exports = router;
