const express = require('express');

const {
  superLogin,
  getOverview,
  getCafes,
  getCafeAnalytics,
  createCafe,
  updateCafeAccess,
} = require('../controllers/superAdminController');
const { superProtect } = require('../middleware/superAuthMiddleware');

const router = express.Router();

router.post('/login', superLogin);
router.get('/overview', superProtect, getOverview);
router.get('/cafes', superProtect, getCafes);
router.post('/cafes', superProtect, createCafe);
router.get('/cafes/:id/analytics', superProtect, getCafeAnalytics);
router.put('/cafes/:id/access', superProtect, updateCafeAccess);

module.exports = router;
