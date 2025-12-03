import express from 'express';
import mongoose from 'mongoose';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import Booking from '../models/Booking.model.js';
import Provider from '../models/Provider.model.js';
import Notification from '../models/Notification.model.js';
import Report from '../models/Report.model.js';
import User from '../models/User.model.js';
import { protect, authorize } from '../middleware/auth.middleware.js';
import { emitNotification, emitBookingUpdate, emitProviderBookingUpdate } from '../socket.js';
import { buildBusyWindow, BUSY_STATUSES } from '../utils/busyWindows.js';
import { settleReferralOnBookingCompletion, getReferralConfig } from '../services/referral.service.js';

const normalizeCategories = (input) => {
  if (input === undefined || input === null) return null;
  const list = Array.isArray(input) ? input : [input];
  const cleaned = list
    .map((value) => (typeof value === 'string' ? value.trim() : ''))
    .filter((value) => value.length > 0);
  return Array.from(new Set(cleaned));
};

const router = express.Router();

// Multer setup for gallery uploads
const uploadsRoot = path.join(path.dirname(new URL(import.meta.url).pathname), '..', 'uploads');
const galleryPath = path.join(uploadsRoot, 'gallery');
try {
  if (!fs.existsSync(uploadsRoot)) fs.mkdirSync(uploadsRoot);
  if (!fs.existsSync(galleryPath)) fs.mkdirSync(galleryPath);
} catch {}

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, galleryPath),
  filename: (req, file, cb) => {
    const safe = file.originalname.replace(/[^a-zA-Z0-9.\-_]/g, '_');
    const unique = `${Date.now()}-${Math.round(Math.random()*1e6)}-${safe}`;
    cb(null, unique);
  }
});
const fileFilter = (req, file, cb) => {
  const ok = ['image/jpeg', 'image/png', 'image/webp', 'image/jpg'].includes(file.mimetype);
  cb(ok ? null : new Error('Invalid file type'), ok);
};
const upload = multer({ storage, fileFilter, limits: { fileSize: 5 * 1024 * 1024 } });

// Get provider earnings and stats
router.get('/earnings', protect, async (req, res) => {
  try {
    const providerId = req.user._id;

    // Get all completed bookings for this provider
    const completedBookings = await Booking.find({
      provider: providerId,
      status: 'completed'
    }).populate('user', 'name');

    const totalEarnings = completedBookings.reduce((sum, booking) => sum + (booking.finalPrice || booking.estimatedPrice || 0), 0);
    const completedJobs = completedBookings.length;

    // Calculate monthly earnings (last 6 months)
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);

    const monthlyData = {};
    completedBookings.forEach(booking => {
      if (booking.completedAt && new Date(booking.completedAt) >= sixMonthsAgo) {
        const month = new Date(booking.completedAt).toLocaleDateString('en-US', { month: 'short' });
        if (!monthlyData[month]) {
          monthlyData[month] = { month, earnings: 0, jobs: 0 };
        }
        monthlyData[month].earnings += booking.finalPrice || booking.estimatedPrice || 0;
        monthlyData[month].jobs += 1;
      }
    });

    const monthlyEarnings = Object.values(monthlyData);

    // Get referral earnings
    const referralBookings = await Booking.find({
      provider: providerId,
      referralToken: { $exists: true, $ne: null },
    }).select('referralCommissionAmount referralStatus');
    const referralEarnings = referralBookings.reduce((sum, booking) => sum + (booking.referralCommissionAmount || 0), 0);
    const referralCount = referralBookings.filter((booking) => booking.referralStatus === 'awarded').length;

    // Recent transactions
    const recentTransactions = completedBookings
      .slice(-10)
      .reverse()
      .map(booking => ({
        id: booking._id,
        userName: booking.user?.name || 'Unknown',
        serviceType: booking.serviceType,
        amount: booking.finalPrice || booking.estimatedPrice,
        completedDate: booking.completedAt,
        isReferral: !!booking.referredBy
      }));

    res.json({
      success: true,
      data: {
        totalEarnings,
        referralEarnings,
        completedJobs,
        referralCount,
        monthlyEarnings,
        recentTransactions
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Get provider profile
router.get('/profile', protect, authorize('provider'), async (req, res) => {
  try {
    const provider = await Provider.findById(req.user._id).select('-password');
    if (!provider) {
      return res.status(404).json({ success: false, message: 'Provider not found' });
    }
    res.json({ success: true, data: provider });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

router.get('/profile/reviews', protect, authorize('provider'), async (req, res) => {
  try {
    const providerId = req.user._id;
    const reviewedBookings = await Booking.find({
      provider: providerId,
      status: 'completed',
      $or: [
        { rating: { $exists: true, $ne: null } },
        { review: { $exists: true, $ne: null } },
        { 'review.rating': { $exists: true, $ne: null } },
      ],
    })
      .populate('user', 'name')
      .sort({ completedAt: -1, updatedAt: -1 })
      .limit(100)
      .lean();

    const reviews = reviewedBookings.map((booking) => {
      const rating = typeof booking.rating === 'number'
        ? booking.rating
        : booking.review && typeof booking.review === 'object' && typeof booking.review.rating === 'number'
          ? booking.review.rating
          : null;
      let feedback = '';
      if (typeof booking.review === 'string') {
        feedback = booking.review;
      } else if (booking.review && typeof booking.review === 'object') {
        feedback = booking.review.comment || booking.review.text || '';
      }

      return {
        id: booking._id,
        serviceType: booking.serviceType,
        completedDate: booking.completedAt || booking.updatedAt || booking.createdAt,
        rating,
        feedback,
        userName: booking.user?.name || 'Customer',
        amount: booking.finalPrice || booking.estimatedPrice || 0,
      };
    });

    const rated = reviews.filter((review) => typeof review.rating === 'number');
    const averageRating = rated.length
      ? Math.round((rated.reduce((sum, review) => sum + (review.rating || 0), 0) / rated.length) * 10) / 10
      : 0;

    res.json({
      success: true,
      data: {
        reviews,
        averageRating,
        totalReviews: rated.length,
      },
    });
  } catch (error) {
    console.error('Provider reviews fetch error:', error);
    res.status(500).json({ success: false, message: error.message || 'Failed to load reviews' });
  }
});

// Update provider profile
router.put('/profile', protect, authorize('provider'), async (req, res) => {
  try {
    const {
      name,
      phone,
      email,
      category,
      categories: rawCategories,
      shopName,
      address,
      specialization,
      badges,
      estimatedPrice,
      responseTime,
      profileImage,
      location,
      gallery,
      galleryCaptions,
    } = req.body;

      const update = {
      name,
      phone,
      email,
      shopName,
      address,
      specialization,
      estimatedPrice,
      responseTime,
      profileImage,
    };
      const normalizedCategories = normalizeCategories(rawCategories);
      if (normalizedCategories) {
        if (!normalizedCategories.length) {
          return res.status(400).json({ success: false, message: 'Select at least one service category' });
        }
        update.categories = normalizedCategories;
        update.category = normalizedCategories[0];
      } else if (typeof category === 'string' && category.trim()) {
        update.category = category.trim();
        update.categories = [category.trim()];
      }
    if (Array.isArray(badges)) update.badges = badges;
    if (Array.isArray(gallery)) update.gallery = gallery;
    if (Array.isArray(galleryCaptions)) update.galleryCaptions = galleryCaptions;
    if (location && location.type === 'Point' && Array.isArray(location.coordinates)) {
      update.location = location;
    }
    Object.keys(update).forEach((k) => {
      if (update[k] === undefined) {
        delete update[k];
      }
    });

    // Enforce gallery size limit if arrays provided
    if (Array.isArray(update.gallery) && update.gallery.length > 20) {
      return res.status(400).json({ success: false, message: 'Gallery cannot exceed 20 images' });
    }
    const provider = await Provider.findByIdAndUpdate(req.user._id, update, {
      new: true,
      runValidators: true,
      context: 'query',
    }).select('-password');

    if (!provider) {
      return res.status(404).json({ success: false, message: 'Provider not found' });
    }

    res.json({ success: true, message: 'Provider profile updated', data: provider });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message || 'Failed to update provider profile' });
  }
});

// Export earnings report
router.get('/earnings/export', protect, async (req, res) => {
  try {
    const providerId = req.user._id;

    const completedBookings = await Booking.find({
      provider: providerId,
      status: 'completed'
    }).populate('user', 'name email');

    // Generate CSV
    let csv = 'Date,Service Type,Customer Name,Customer Email,Amount\n';
    completedBookings.forEach(booking => {
      const date = booking.completedAt ? new Date(booking.completedAt).toLocaleDateString() : 'N/A';
      csv += `${date},${booking.serviceType},${booking.user?.name || 'N/A'},${booking.user?.email || 'N/A'},${booking.finalPrice || booking.estimatedPrice || 0}\n`;
    });

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename=earnings.csv');
    res.send(csv);
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Get provider notifications
router.get('/notifications', protect, async (req, res) => {
  try {
    const providerId = req.user._id;

    const notifications = await Notification.find({ user: providerId })
      .sort({ createdAt: -1 })
      .limit(50);

    res.json({ success: true, data: notifications });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Mark notification as read
router.patch('/notifications/:id/read', protect, async (req, res) => {
  try {
    const { id } = req.params;
    const providerId = req.user._id;

    const notification = await Notification.findOneAndUpdate(
      { _id: id, user: providerId },
      { read: true },
      { new: true }
    );

    if (!notification) {
      return res.status(404).json({ success: false, message: 'Notification not found' });
    }

    res.json({ success: true, data: notification });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Mark all notifications as read
router.patch('/notifications/read-all', protect, async (req, res) => {
  try {
    const providerId = req.user._id;

    await Notification.updateMany(
      { user: providerId, read: false },
      { read: true }
    );

    res.json({ success: true, message: 'All notifications marked as read' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Delete notification
router.delete('/notifications/:id', protect, async (req, res) => {
  try {
    const { id } = req.params;
    const providerId = req.user._id;

    await Notification.findOneAndDelete({ _id: id, user: providerId });

    res.json({ success: true, message: 'Notification deleted' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Get provider bookings with filters
router.get('/bookings', protect, async (req, res) => {
  try {
    const providerId = req.user._id;
    const { status } = req.query;

    const query = { 
      provider: providerId
    };
    if (status && status !== 'all') {
      query.status = status;
    }

    const bookings = await Booking.find(query)
      .populate('user', 'name email phone')
      .populate('reschedule.referral.provider', 'name shopName category rating referralSuccessRate referralTierMaxPercent completedJobs')
      .sort({ scheduledTime: -1 });

    res.json({ success: true, data: bookings });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Update booking status
router.patch('/bookings/:id/status', protect, async (req, res) => {
  try {
    const { id } = req.params;
    const { status, durationMinutes } = req.body;
    const providerId = req.user._id;

    const booking = await Booking.findById(id);

    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found' });
    }

    const assignedProviderId = booking.provider && typeof booking.provider === 'object' && booking.provider._id
      ? booking.provider._id.toString()
      : booking.provider?.toString();

    if (!assignedProviderId || assignedProviderId !== providerId.toString()) {
      console.warn('Provider attempted to update unassigned booking', {
        bookingId: booking._id?.toString?.(),
        bookingProvider: assignedProviderId,
        requestingProvider: providerId.toString(),
      });
      return res.status(403).json({ success: false, message: 'You are not assigned to this booking' });
    }

    // Check if booking was cancelled before confirming
    if (status === 'confirmed' && booking.status === 'cancelled') {
      return res.status(409).json({ 
        success: false, 
        message: 'This booking has been cancelled by the customer and cannot be confirmed',
        bookingStatus: 'cancelled'
      });
    }

    booking.status = status;
    if (status === 'confirmed') {
      // Require durationMinutes when confirming booking
      const dur = parseInt(durationMinutes, 10);
      if (!dur || isNaN(dur) || dur <= 0 || dur > 24 * 60) {
        return res.status(400).json({ success: false, message: 'Valid durationMinutes (1-1440) required on confirm' });
      }
      booking.durationMinutes = dur;
      booking.confirmedAt = new Date();
      const createdWindow = buildBusyWindow(booking);
      if (!createdWindow) {
        return res.status(400).json({ success: false, message: 'Unable to determine booking window for confirmation' });
      }

      // Check overlapping confirmed/working bookings (rare race condition if multiple confirms at once)
      const overlapping = await Booking.find({
        _id: { $ne: booking._id },
        provider: providerId,
        status: { $in: BUSY_STATUSES },
      }).select('scheduledTime confirmedAt durationMinutes status');

      const conflict = overlapping
        .map((b) => buildBusyWindow(b))
        .filter(Boolean)
        .find((window) => window.start < createdWindow.end && createdWindow.start < window.end);

      if (conflict) {
        return res.status(409).json({ success: false, message: 'Cannot confirm: overlapping confirmed booking window' });
      }
    }
    if (status === 'completed') {
      booking.completedAt = new Date();
    }
    await booking.save();

    if (status === 'completed') {
      try {
        await settleReferralOnBookingCompletion({
          bookingId: booking._id,
          finalAmount: booking.finalPrice || booking.estimatedPrice,
        });
      } catch (referralError) {
        console.warn('Failed to settle referral on completion:', referralError?.message || referralError);
      }
    }

    // Create notification for user
    let confirmationNote = `Your booking for ${booking.serviceType} has been ${status}.`;
    if (status === 'confirmed' && booking.durationMinutes) {
      confirmationNote += ' Estimated time includes the provider\'s travel from the previous location.';
    }
    if (status === 'confirmed') {
      confirmationNote += ' The provider will reach your location within 10 to 15 minutes from the selected time. For more queries you can call the provider directly.';
    }

    const notification = await Notification.create({
      user: booking.user,
      type: 'booking',
      title: `Booking ${status}`,
      message: confirmationNote,
      relatedBooking: booking._id
    });

    // Emit real-time updates
    emitBookingUpdate(booking.user.toString(), booking);
    emitNotification(booking.user.toString(), notification);
    emitProviderBookingUpdate(providerId.toString(), booking);

    res.json({ success: true, data: booking });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Get dashboard stats
router.get('/dashboard/stats', protect, async (req, res) => {
  try {
    const providerId = req.user._id;

    const [totalJobs, pendingRequests, completedBookings] = await Promise.all([
      Booking.countDocuments({ provider: providerId, status: 'completed' }),
      Booking.countDocuments({ provider: providerId, status: 'pending' }),
      Booking.find({ provider: providerId, status: 'completed' })
    ]);

    const totalEarnings = completedBookings.reduce((sum, booking) => sum + (booking.finalPrice || booking.estimatedPrice || 0), 0);

    // Get provider rating
  const provider = await Provider.findById(providerId);
    const averageRating = provider?.rating || 0;

    // Get upcoming bookings
    const upcomingBookings = await Booking.find({
      provider: providerId,
      status: { $in: ['pending', 'confirmed', 'working'] },
      scheduledTime: { $gte: new Date() }
    })
      .populate('user', 'name email phone')
      .sort({ scheduledTime: 1 })
      .limit(5);

    res.json({
      success: true,
      data: {
        totalJobs,
        pendingRequests,
        totalEarnings,
        averageRating,
        upcomingBookings
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Update work details for a booking
router.patch('/bookings/:id/work-details', protect, authorize('provider'), async (req, res) => {
  try {
    const { id } = req.params;
    const { description, itemsUsed, laborCost, images } = req.body;
    const providerId = req.user._id;

    const booking = await Booking.findOne({ _id: id, provider: providerId });

    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found' });
    }

    if (booking.status !== 'working' && booking.status !== 'completed') {
      return res.status(400).json({ success: false, message: 'Can only add work details for working or completed bookings' });
    }

    // Calculate total cost
    const itemsCost = (itemsUsed || []).reduce((sum, item) => sum + (item.cost || 0), 0);
    const totalCost = (laborCost || 0) + itemsCost;

    booking.workDetails = {
      description: description || booking.workDetails?.description,
      itemsUsed: itemsUsed || booking.workDetails?.itemsUsed || [],
      images: images || booking.workDetails?.images || [],
      laborCost: laborCost || booking.workDetails?.laborCost,
      totalCost,
      startedAt: booking.workDetails?.startedAt || (booking.status === 'working' ? new Date() : undefined),
      completedAt: booking.status === 'completed' ? (booking.workDetails?.completedAt || booking.completedAt) : undefined,
    };

    booking.finalPrice = totalCost;

    await booking.save();

    // Emit real-time updates to both user and provider
    const userId = booking.user.toString();
    emitBookingUpdate(userId, booking);
    emitProviderBookingUpdate(providerId.toString(), booking);

    res.json({ success: true, message: 'Work details updated', data: booking });
  } catch (error) {
    console.error('Update work details error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// Report a user for cancellation abuse
router.post('/report-user', protect, authorize('provider'), async (req, res) => {
  try {
    const { userId, bookingId, reason, description } = req.body;
    const providerId = req.user._id;

    // Validate inputs
    if (!userId || !bookingId || !reason || !description) {
      return res.status(400).json({ success: false, message: 'All fields are required' });
    }

    // Verify the booking exists and was cancelled
    const booking = await Booking.findOne({ 
      _id: bookingId, 
      provider: providerId,
      user: userId,
      status: 'cancelled'
    });

    if (!booking) {
      return res.status(404).json({ success: false, message: 'Cancelled booking not found' });
    }

    // Check if already reported
    const existingReport = await Report.findOne({ 
      booking: bookingId, 
      reportedBy: providerId 
    });

    if (existingReport) {
      return res.status(409).json({ success: false, message: 'You have already reported this booking' });
    }

    // Create the report
    const report = await Report.create({
      reportedUser: userId,
      reportedBy: providerId,
      booking: bookingId,
      reason,
      description,
    });

    // Increment user's report count
    const user = await User.findById(userId);
    if (user) {
      user.reportCount = (user.reportCount || 0) + 1;

      // Auto-ban if report count >= 5
      if (user.reportCount >= 5 && !user.isBanned) {
        user.isBanned = true;
        user.accountStatus = 'banned';
        user.bannedReason = 'Multiple reports for booking cancellations';
        user.bannedAt = new Date();
      }

      await user.save();
    }

    // Notify admin
    await Notification.create({
      user: '000000000000000000000000', // Admin notification (placeholder ID)
      type: 'report',
      title: 'New User Report',
      message: `Provider reported user for: ${reason}`,
      relatedBooking: bookingId,
    });

    res.status(201).json({ 
      success: true, 
      message: 'Report submitted successfully',
      data: { report, userReportCount: user?.reportCount || 0 }
    });
  } catch (error) {
    console.error('Report user error:', error);
    res.status(500).json({ success: false, message: error.message || 'Failed to submit report' });
  }
});

router.get('/referrals/pinned', protect, authorize('provider'), async (req, res) => {
  try {
    const [provider, config] = await Promise.all([
      Provider.findById(req.user._id)
        .populate('pinnedProviders', 'name shopName category rating referralSuccessRate referralTierMaxPercent completedJobs')
        .lean(),
      getReferralConfig(),
    ]);

    if (!provider) {
      return res.status(404).json({ success: false, message: 'Provider not found' });
    }

    res.json({
      success: true,
      data: {
        providers: provider.pinnedProviders || [],
        limit: config?.pinnedProvidersLimit ?? 10,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message || 'Failed to load pinned providers' });
  }
});

router.post('/referrals/pinned/:id', protect, authorize('provider'), async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid provider id' });
    }

    if (id === req.user._id.toString()) {
      return res.status(400).json({ success: false, message: 'You cannot pin yourself' });
    }

    const [provider, target, config] = await Promise.all([
      Provider.findById(req.user._id).select('pinnedProviders'),
      Provider.findById(id).select('name'),
      getReferralConfig(),
    ]);

    if (!provider) {
      return res.status(404).json({ success: false, message: 'Provider profile not found' });
    }

    if (!target) {
      return res.status(404).json({ success: false, message: 'Referral provider not found' });
    }

    const alreadyPinned = (provider.pinnedProviders || []).some((entry) => entry.toString() === id);
    if (alreadyPinned) {
      return res.json({ success: true, message: 'Provider already pinned', data: provider.pinnedProviders.map((entry) => entry.toString()) });
    }

    const limit = config?.pinnedProvidersLimit ?? 10;
    if ((provider.pinnedProviders || []).length >= limit) {
      return res.status(400).json({ success: false, message: 'Pinned providers limit reached' });
    }

    provider.pinnedProviders = provider.pinnedProviders || [];
    provider.pinnedProviders.push(target._id);
    await provider.save();

    res.status(201).json({
      success: true,
      message: 'Provider pinned successfully',
      data: provider.pinnedProviders.map((entry) => entry.toString()),
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message || 'Failed to pin provider' });
  }
});

router.delete('/referrals/pinned/:id', protect, authorize('provider'), async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid provider id' });
    }

    const provider = await Provider.findById(req.user._id).select('pinnedProviders');
    if (!provider) {
      return res.status(404).json({ success: false, message: 'Provider profile not found' });
    }

    const next = (provider.pinnedProviders || []).filter((entry) => entry.toString() !== id);
    provider.pinnedProviders = next;
    await provider.save();

    res.json({ success: true, message: 'Provider unpinned', data: next.map((entry) => entry.toString()) });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message || 'Failed to unpin provider' });
  }
});

export default router;

// Upload provider gallery image
router.post('/gallery/upload', protect, authorize('provider'), upload.single('image'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ success: false, message: 'No file uploaded' });
    const filename = req.file.filename;
    const urlPath = `/uploads/gallery/${filename}`;
    // Enforce gallery size limit (max 20)
    const provider = await Provider.findById(req.user._id).select('gallery');
    if (provider && Array.isArray(provider.gallery) && provider.gallery.length >= 20) {
      try { fs.unlinkSync(path.join(galleryPath, filename)); } catch {}
      return res.status(400).json({ success: false, message: 'Gallery limit reached (max 20 images)' });
    }
    return res.json({ success: true, data: { url: urlPath, filename } });
  } catch (err) {
    return res.status(500).json({ success: false, message: err?.message || 'Upload failed' });
  }
});

// Delete gallery image and remove from provider document
router.delete('/gallery', protect, authorize('provider'), async (req, res) => {
  try {
    const { url, filename } = req.body || {};
    const provider = await Provider.findById(req.user._id).select('-password');
    if (!provider) return res.status(404).json({ success: false, message: 'Provider not found' });

    const toRemove = filename || (typeof url === 'string' ? url.split('/').pop() : null);
    if (!toRemove) return res.status(400).json({ success: false, message: 'filename or url required' });

    const fullUrl = `/uploads/gallery/${toRemove}`;
    const idx = (provider.gallery || []).indexOf(fullUrl);
    if (idx === -1) return res.status(404).json({ success: false, message: 'Image not found in gallery' });

    provider.gallery.splice(idx, 1);
    if (Array.isArray(provider.galleryCaptions)) provider.galleryCaptions.splice(idx, 1);
    await provider.save();

    try { fs.unlinkSync(path.join(galleryPath, toRemove)); } catch {}

    return res.json({ success: true, message: 'Image removed', data: provider });
  } catch (err) {
    return res.status(500).json({ success: false, message: err?.message || 'Failed to remove image' });
  }
});
