import express from 'express';
import { protect } from '../middleware/auth.middleware.js';
import {
  generateReferralToken,
  listReferralTokens,
  acceptReferralToken,
  rejectReferralToken,
  referralAnalytics,
  listPinnedProviders,
  pinProvider,
  unpinProvider,
} from '../controllers/referral.controller.js';

const router = express.Router();

router.post('/tokens', protect, generateReferralToken);
router.get('/tokens', protect, listReferralTokens);
router.post('/tokens/accept', protect, acceptReferralToken);
router.post('/tokens/reject', protect, rejectReferralToken);
router.get('/analytics', protect, referralAnalytics);
router.get('/pinned', protect, listPinnedProviders);
router.post('/pinned/:providerId', protect, pinProvider);
router.delete('/pinned/:providerId', protect, unpinProvider);

export default router;
