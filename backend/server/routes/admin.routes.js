import express from 'express';
import { protect, authorize } from '../middleware/auth.middleware.js';
import User from '../models/User.model.js';
import Provider from '../models/Provider.model.js';
import Booking from '../models/Booking.model.js';
import {
  getReferralSettings,
  updateReferralSettings,
  listReferralTransactionsForAdmin,
  referralDashboard,
} from '../controllers/adminReferral.controller.js';
import {
  listSubAdmins,
  createSubAdmin,
  updateSubAdminStatus,
} from '../controllers/subAdmin.controller.js';
import {
  updateUserBanStatus,
  updateProviderBanStatus,
} from '../controllers/adminAccount.controller.js';

const router = express.Router();

// GET /api/admin/overview
router.get('/overview', protect, authorize('admin', 'subadmin'), async (req, res) => {
  try {
    const [users, providers, bookings] = await Promise.all([
      User.countDocuments({}),
      Provider.countDocuments({}),
      Booking.countDocuments({}),
    ]);
    const pendingBookings = await Booking.countDocuments({ status: 'pending' });
    const completedBookings = await Booking.countDocuments({ status: 'completed' });
    res.json({ success: true, data: { users, providers, bookings, pendingBookings, completedBookings } });
  } catch (e) {
    res.status(500).json({ success: false, message: e.message });
  }
});

// GET /api/admin/users
router.get('/users', protect, authorize('admin', 'subadmin'), async (req, res) => {
  const data = await User.find().select('-password').lean();
  res.json({ success: true, data });
});

// GET /api/admin/providers
router.get('/providers', protect, authorize('admin', 'subadmin'), async (req, res) => {
  const data = await Provider.find().select('-password').lean();
  res.json({ success: true, data });
});

// PATCH /api/admin/providers/:id/verify
router.patch('/providers/:id/verify', protect, authorize('admin', 'subadmin'), async (req, res) => {
  const { verified } = req.body;
  const prov = await Provider.findByIdAndUpdate(req.params.id, { verified: !!verified }, { new: true }).select('-password');
  if (!prov) return res.status(404).json({ success: false, message: 'Provider not found' });
  res.json({ success: true, data: prov });
});

// PATCH /api/admin/providers/:id/block
router.patch('/providers/:id/block', protect, authorize('admin', 'subadmin'), async (req, res) => {
  const { isBlocked } = req.body;
  const prov = await Provider.findByIdAndUpdate(req.params.id, { isBlocked: !!isBlocked }, { new: true }).select('-password');
  if (!prov) return res.status(404).json({ success: false, message: 'Provider not found' });
  res.json({ success: true, data: prov });
});

router.patch('/users/:id/ban', protect, authorize('admin'), updateUserBanStatus);
router.patch('/providers/:id/ban', protect, authorize('admin'), updateProviderBanStatus);

router.get('/referrals/settings', protect, authorize('admin', 'subadmin'), getReferralSettings);
router.post('/referrals/settings', protect, authorize('admin'), updateReferralSettings);
router.get('/referrals/transactions', protect, authorize('admin', 'subadmin'), listReferralTransactionsForAdmin);
router.get('/referrals/dashboard', protect, authorize('admin', 'subadmin'), referralDashboard);

router.get('/sub-admins', protect, authorize('admin'), listSubAdmins);
router.post('/sub-admins', protect, authorize('admin'), createSubAdmin);
router.patch('/sub-admins/:id/status', protect, authorize('admin'), updateSubAdminStatus);

export default router;
