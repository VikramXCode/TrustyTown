import express from 'express';
import mongoose from 'mongoose';
import Booking from '../models/Booking.model.js';
import User from '../models/User.model.js';
import Provider from '../models/Provider.model.js';
import { protect } from '../middleware/auth.middleware.js';
import Notification from '../models/Notification.model.js';
import { emitProviderBookingUpdate, emitProviderNotification, emitNotification, emitBookingUpdate } from '../socket.js';
import { buildBusyWindow, BUSY_STATUSES } from '../utils/busyWindows.js';
import { applyReferralOnManualBooking, getReferralConfig } from '../services/referral.service.js';

const PROVIDER_BOOKING_PROJECTION = 'name shopName phone email address category rating completedJobs referralPoints';

const formatISTDateTime = (value) => {
  try {
    return new Date(value).toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata',
      dateStyle: 'medium',
      timeStyle: 'short',
    });
  } catch {
    return new Date(value).toISOString();
  }
};

const ensureFutureSlot = (isoString) => {
  const date = new Date(isoString);
  if (!isoString || Number.isNaN(date.getTime())) {
    const error = new Error('Valid scheduledTime is required');
    error.statusCode = 400;
    throw error;
  }
  if (date <= new Date()) {
    const error = new Error('Please choose a future time slot');
    error.statusCode = 400;
    throw error;
  }
  if (date.getUTCSeconds() !== 0 || date.getUTCMilliseconds() !== 0) {
    const error = new Error('Times must be on 15 minute boundaries');
    error.statusCode = 400;
    throw error;
  }
  if (date.getUTCMinutes() % 15 !== 0) {
    const error = new Error('Times must be on 15 minute boundaries');
    error.statusCode = 400;
    throw error;
  }
  return date;
};

const checkProviderAvailability = async (providerId, requestedDate, excludeBookingId) => {
  try {
    const criteria = {
      provider: providerId,
      status: { $in: BUSY_STATUSES },
    };
    if (excludeBookingId) {
      criteria._id = { $ne: excludeBookingId };
    }
    const active = await Booking.find(criteria).select('scheduledTime confirmedAt durationMinutes');
    const requestedMs = requestedDate.getTime();
    const conflict = active
      .map(buildBusyWindow)
      .filter(Boolean)
      .find((window) => window && requestedMs >= window.start && requestedMs < window.end);
    if (!conflict) {
      return null;
    }
    const busyUntilIST = new Date(conflict.end).toLocaleTimeString('en-IN', {
      timeZone: 'Asia/Kolkata',
      hour: '2-digit',
      minute: '2-digit',
    });
    return `Provider busy until ${busyUntilIST} IST due to another confirmed booking`;
  } catch (error) {
    console.warn('Busy window check failed:', error?.message || error);
    return null;
  }
};

const router = express.Router();
// @route   POST /api/bookings
// @desc    Create a new booking
// @access  Private
router.post('/', protect, async (req, res) => {
  try {
    const { providerId, serviceType, scheduledTime, estimatedPrice, address, notes, referredBy, referralToken } = req.body;

    let scheduledDateTime;
    try {
      scheduledDateTime = ensureFutureSlot(scheduledTime);
    } catch (validationError) {
      return res.status(validationError?.statusCode || 400).json({
        success: false,
        message: validationError.message || 'Invalid scheduled time',
      });
    }

    // Check if provider exists
    const provider = await Provider.findById(providerId);
    if (!provider) {
      return res.status(404).json({
        success: false,
        message: 'Provider not found',
      });
    }

    // Reject if provider busy (current or upcoming) in a confirmed/working window
    try {
      const active = await Booking.find({
        provider: providerId,
        status: { $in: BUSY_STATUSES },
      }).select('scheduledTime confirmedAt durationMinutes');

      const requestedMs = scheduledDateTime.getTime();
      const busyWindow = active
        .map(buildBusyWindow)
        .filter(Boolean)
        .find((window) => window && requestedMs >= window.start && requestedMs < window.end);

      if (busyWindow) {
        const busyUntilIST = new Date(busyWindow.end).toLocaleTimeString('en-IN', {
          timeZone: 'Asia/Kolkata',
          hour: '2-digit',
          minute: '2-digit',
        });
        return res.status(409).json({
          success: false,
          message: `Provider busy until ${busyUntilIST} IST due to another confirmed booking`,
        });
      }
    } catch (e) {
      console.warn('Busy window check failed:', e?.message || e);
    }

    const booking = await Booking.create({
      user: req.user._id,
      provider: providerId,
      serviceType,
      scheduledTime,
      estimatedPrice,
      address,
      notes,
      referredBy,
    });
    if (referralToken) {
      try {
        await applyReferralOnManualBooking({
          bookingId: booking._id,
          referralTokenString: referralToken,
          actorUserId: req.user._id,
          finalAmount: estimatedPrice,
        });
      } catch (referralError) {
        await Booking.findByIdAndDelete(booking._id);
        return res.status(referralError.statusCode || 400).json({
          success: false,
          message: referralError.message || 'Unable to apply referral token to this booking',
        });
      }
    }

    await booking.populate('provider', PROVIDER_BOOKING_PROJECTION);
    await booking.populate('user', 'name phone email');

    // Create a notification for the provider about new booking request
    let providerNotification;
    try {
      providerNotification = await Notification.create({
        user: providerId, // using provider id as recipient in Notification model
        type: 'booking',
        title: 'New booking request',
        message: `You have a new ${serviceType} booking request`,
        relatedBooking: booking._id,
        actionUrl: `/provider/bookings/${booking._id}`,
      });
    } catch (e) {
      console.error('Failed to create provider notification for booking:', e);
    }

    // Emit real-time events to provider room
    try {
      // Emit as newBooking for creation
      const { getIO } = await import('../socket.js');
      getIO().to(`provider_${providerId.toString()}`).emit('newBooking', booking);
      console.log(`📤 Emitted newBooking to provider_${providerId.toString()}`);
      
      if (providerNotification) {
        emitProviderNotification(providerId.toString(), providerNotification);
      }
    } catch (e) {
      console.warn('Socket emit failed (provider booking/notification):', e?.message || e);
    }

    try {
      emitBookingUpdate(req.user._id.toString(), booking);
    } catch (e) {
      console.warn('Socket emit failed (user booking update):', e?.message || e);
    }

    res.status(201).json({
      success: true,
      message: 'Booking created successfully',
      data: booking,
    });
  } catch (error) {
    console.error('Create booking error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Server error',
    });
  }
});

// @route   GET /api/bookings
// @desc    Get user's bookings
// @access  Private
router.get('/', protect, async (req, res) => {
  try {
    let query = {};

    // If user, get their bookings. If provider, get bookings for them
    if (req.user.role === 'provider') {
      query.provider = req.user._id;
    } else {
      query.user = req.user._id;
    }

    const bookings = await Booking.find(query)
      .populate('user', 'name phone')
      .populate('provider', PROVIDER_BOOKING_PROJECTION)
      .populate('reschedule.referral.provider', 'name shopName category rating referralSuccessRate referralTierMaxPercent completedJobs')
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: bookings.length,
      data: bookings,
    });
  } catch (error) {
    console.error('Get bookings error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Server error',
    });
  }
});

// @route   GET /api/bookings/provider/:providerId/busy-windows
// @desc    Get confirmed/active busy windows for a provider
// @access  Private
router.get('/provider/:providerId/busy-windows', protect, async (req, res) => {
  try {
    const { providerId } = req.params;

    if (!providerId) {
      return res.status(400).json({ success: false, message: 'providerId is required' });
    }

    const active = await Booking.find({
      provider: providerId,
      status: { $in: BUSY_STATUSES },
    }).select('scheduledTime confirmedAt durationMinutes');

    const windows = active
      .map(buildBusyWindow)
      .filter(Boolean)
      .sort((a, b) => (a.start ?? 0) - (b.start ?? 0))
      .map((window) => ({
        bookingId: window.bookingId,
        start: new Date(window.start).toISOString(),
        end: new Date(window.end).toISOString(),
      }));

    res.json({ success: true, data: windows });
  } catch (error) {
    console.error('Provider busy windows error:', error);
    res.status(500).json({ success: false, message: error.message || 'Failed to load provider availability' });
  }
});


// @route   GET /api/bookings/:id
// @desc    Get booking by ID
// @access  Private
router.get('/:id', protect, async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id)
      .populate('user', 'name phone')
      .populate('provider', PROVIDER_BOOKING_PROJECTION);

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: 'Booking not found',
      });
    }

    // Check if user is authorized to view this booking
    if (
      booking.user._id.toString() !== req.user._id.toString() &&
      booking.provider._id.toString() !== req.user._id.toString() &&
      req.user.role !== 'admin'
    ) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to view this booking',
      });
    }

    res.status(200).json({
      success: true,
      data: booking,
    });
  } catch (error) {
    console.error('Get booking error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Server error',
    });
  }
});

// @route   PUT /api/bookings/:id/status
// @desc    Update booking status
// @access  Private
router.put('/:id/status', protect, async (req, res) => {
  try {
    const { status } = req.body;

    const booking = await Booking.findById(req.params.id);

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: 'Booking not found',
      });
    }

    // Provider or user can update booking status
    const isProvider = booking.provider.toString() === req.user._id.toString();
    const isUser = booking.user.toString() === req.user._id.toString();

    if (!isProvider && !isUser) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to update this booking',
      });
    }

    booking.status = status;

    if (status === 'completed') {
      booking.completedAt = Date.now();
      
      // Update provider's completed jobs count
      await Provider.findByIdAndUpdate(booking.provider, {
        $inc: { completedJobs: 1 },
      });
    }

    await booking.save();

    // Store original IDs before populate
    const userId = booking.user.toString();
    const providerId = booking.provider.toString();

    // Populate booking before emitting
    await booking.populate('user', 'name email phone');
    await booking.populate('provider', PROVIDER_BOOKING_PROJECTION);

    // Create appropriate notification & emit socket events
    try {
      if (isProvider) {
        // Provider changed status -> notify user
        let confirmationMessage = `Your booking for ${booking.serviceType} has been ${status}.`;
        if (status === 'confirmed' && booking.durationMinutes) {
          confirmationMessage += ' Estimated time includes the provider\'s travel from the previous location.';
        }
        if (status === 'confirmed') {
          confirmationMessage += ' The provider will reach your location within 10 to 15 minutes from the selected time. For more queries you can call the provider directly.';
        }

        const userNotif = await Notification.create({
          user: userId,
          type: 'booking',
          title: `Booking ${status}`,
          message: confirmationMessage,
          relatedBooking: booking._id,
        });
        emitBookingUpdate(userId, booking);
        emitNotification(userId, userNotif);
      } else if (isUser) {
        // User changed status -> notify provider (e.g. cancelled)
        const providerNotif = await Notification.create({
          user: providerId,
          type: 'booking',
          title: `Booking ${status}`,
          message: `The booking for ${booking.serviceType} was ${status} by customer.`,
          relatedBooking: booking._id,
        });
        emitProviderBookingUpdate(providerId, booking);
        emitProviderNotification(providerId, providerNotif);
      }
    } catch (e) {
      console.warn('Failed to create/emit booking status notification:', e?.message || e);
    }

    res.status(200).json({
      success: true,
      message: 'Booking status updated',
      data: booking,
    });
  } catch (error) {
    console.error('Update booking status error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Server error',
    });
  }
});

// @route   PATCH /api/bookings/:id/status
// @desc    Update booking status (alternative endpoint)
// @access  Private
router.patch('/:id/status', protect, async (req, res) => {
  try {
    const { status, cancellationReason, cancelledBy } = req.body;
    console.log(`🔄 PATCH /api/bookings/${req.params.id}/status - Status: ${status}, Reason: ${cancellationReason}, By: ${cancelledBy}`);

    const booking = await Booking.findById(req.params.id);

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: 'Booking not found',
      });
    }

    // Provider or user can update booking status
    const isProvider = booking.provider.toString() === req.user._id.toString();
    const isUser = booking.user.toString() === req.user._id.toString();

    console.log(`🔍 Auth check - isProvider: ${isProvider}, isUser: ${isUser}, User ID: ${req.user._id}, Booking User: ${booking.user}, Booking Provider: ${booking.provider}`);

    if (!isProvider && !isUser) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to update this booking',
      });
    }

    booking.status = status;

    if (status === 'completed') {
      booking.completedAt = Date.now();
      
      // Update provider's completed jobs count
      await Provider.findByIdAndUpdate(booking.provider, {
        $inc: { completedJobs: 1 },
      });
    }

    // Handle cancellation logic
    if (status === 'cancelled' && cancellationReason && cancelledBy) {
      booking.cancellationReason = cancellationReason;
      booking.cancelledBy = cancelledBy;

      // Always show cancellations to provider (removed hiddenFromProvider logic)
      booking.hiddenFromProvider = false;
    }

    await booking.save();

    // Store original IDs before populate
    const userId = booking.user.toString();
    const providerId = booking.provider.toString();

    // Populate booking before emitting
    await booking.populate('user', 'name email phone');
    await booking.populate('provider', PROVIDER_BOOKING_PROJECTION);

    console.log(`📤 Booking updated - Status: ${status}, Hidden: ${booking.hiddenFromProvider}, Provider: ${providerId}`);

    // Create appropriate notification & emit socket events (duplicate logic for PATCH endpoint)
    try {
      if (isProvider) {
        let confirmationMessage = `Your booking for ${booking.serviceType} has been ${status}.`;
        if (status === 'confirmed' && booking.durationMinutes) {
          confirmationMessage += ' Estimated time includes the provider\'s travel from the previous location.';
        }
        if (status === 'confirmed') {
          confirmationMessage += ' The provider will reach your location within 10 to 15 minutes from the selected time. For more queries you can call the provider directly.';
        }

        const userNotif = await Notification.create({
          user: userId,
          type: 'booking',
          title: `Booking ${status}`,
          message: confirmationMessage,
          relatedBooking: booking._id,
        });
        emitBookingUpdate(userId, booking);
        emitNotification(userId, userNotif);
      } else if (isUser) {
        const providerNotif = await Notification.create({
          user: providerId,
          type: 'booking',
          title: `Booking ${status}`,
          message: `The booking for ${booking.serviceType} was ${status} by customer.`,
          relatedBooking: booking._id,
        });
        console.log(`📤 Emitting bookingUpdate to provider_${providerId}`);
        emitProviderBookingUpdate(providerId, booking);
        emitProviderNotification(providerId, providerNotif);
      }
    } catch (e) {
      console.warn('Failed to create/emit booking status notification (PATCH):', e?.message || e);
    }

    res.status(200).json({
      success: true,
      message: 'Booking status updated',
      data: booking,
    });
  } catch (error) {
    console.error('Update booking status error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Server error',
    });
  }
});

// @route   POST /api/bookings/:id/reschedule
// @desc    Create a reschedule request or immediately reschedule if allowed
// @access  Private
router.post('/:id/reschedule', protect, async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id);
    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found' });
    }

    const isProvider = booking.provider.toString() === req.user._id.toString();
    const isUser = booking.user.toString() === req.user._id.toString();

    if (!isProvider && !isUser) {
      return res.status(403).json({ success: false, message: 'Not authorized to reschedule this booking' });
    }

    if (booking.reschedule?.status === 'pending') {
      return res.status(409).json({ success: false, message: 'A reschedule request is already pending for this booking' });
    }

    const requestedDate = ensureFutureSlot(req.body.scheduledTime);
    const currentScheduledMs = booking.scheduledTime ? new Date(booking.scheduledTime).getTime() : null;
    if (currentScheduledMs && requestedDate.getTime() === currentScheduledMs) {
      return res.status(400).json({ success: false, message: 'The new time must be different from the current schedule' });
    }

    const reason = typeof req.body.reason === 'string' ? req.body.reason.trim() : '';
    if (isProvider && !reason) {
      return res.status(400).json({ success: false, message: 'Reason is required when provider requests a reschedule' });
    }

    const previousTime = booking.scheduledTime ? new Date(booking.scheduledTime) : null;
    const now = new Date();
    let referralInfo = null;

    if (isProvider) {
      const conflictMessage = await checkProviderAvailability(booking.provider, requestedDate, booking._id);
      if (conflictMessage) {
        return res.status(409).json({
          success: false,
          message: 'You have another booking at that time. Please choose a different slot.',
          details: conflictMessage,
        });
      }

      const referralPayload = req.body?.referral;
      if (referralPayload && typeof referralPayload === 'object') {
        const { providerId, commissionPercent, isPinned } = referralPayload;

        if (!providerId || !mongoose.Types.ObjectId.isValid(providerId)) {
          return res.status(400).json({ success: false, message: 'Select a valid referral provider' });
        }

        if (providerId.toString() === booking.provider.toString()) {
          return res.status(400).json({ success: false, message: 'Choose a different provider for referral' });
        }

        const [referrerDoc, referredDoc, config] = await Promise.all([
          Provider.findById(booking.provider).select('pinnedProviders referralTierMaxPercent category categories'),
          Provider.findById(providerId).select('name shopName category categories rating referralSuccessRate'),
          getReferralConfig(),
        ]);

        if (!referrerDoc) {
          return res.status(404).json({ success: false, message: 'Provider profile not found' });
        }

        if (!referredDoc) {
          return res.status(404).json({ success: false, message: 'Referral provider not found' });
        }

        const bookingCategory = booking.serviceType;
        const referredCategories = new Set([
          referredDoc.category,
          ...(Array.isArray(referredDoc.categories) ? referredDoc.categories : []),
        ].filter(Boolean));

        if (bookingCategory && referredCategories.size && !referredCategories.has(bookingCategory)) {
          return res.status(400).json({ success: false, message: 'Referral provider must offer the same service category' });
        }

        const rawCommission = typeof commissionPercent === 'string' ? commissionPercent.trim() : commissionPercent;

        if (rawCommission === undefined || rawCommission === null || rawCommission === '') {
          return res.status(400).json({ success: false, message: 'Referral commission percent is required' });
        }

        const parsedCommission = Number(rawCommission);
        if (!Number.isFinite(parsedCommission)) {
          return res.status(400).json({ success: false, message: 'Commission percent must be a number' });
        }

        if (parsedCommission < 0) {
          return res.status(400).json({ success: false, message: 'Commission percent cannot be negative' });
        }

        const tierCap = Number.isFinite(referrerDoc.referralTierMaxPercent)
          ? referrerDoc.referralTierMaxPercent
          : (config?.tierThresholds?.tier1Max ?? 10);

        if (parsedCommission > tierCap) {
          return res.status(400).json({ success: false, message: `Commission percent cannot exceed ${tierCap}%` });
        }

        const alreadyPinned = (referrerDoc.pinnedProviders || []).some(
          (id) => id.toString() === referredDoc._id.toString(),
        );

        referralInfo = {
          provider: referredDoc._id,
          providerName: referredDoc.name,
          providerShopName: referredDoc.shopName,
          providerCategory: referredDoc.category,
          providerRating: referredDoc.rating,
          commissionPercent: parsedCommission,
          isPinned: Boolean(isPinned || alreadyPinned),
        };
      }
    }

    if (isUser && booking.status === 'pending') {
      const conflictMessage = await checkProviderAvailability(booking.provider, requestedDate, booking._id);
      if (conflictMessage) {
        return res.status(409).json({ success: false, message: conflictMessage });
      }

      booking.scheduledTime = requestedDate;
      booking.reschedule = undefined;
      booking.markModified('reschedule');
      booking.rescheduleHistory = booking.rescheduleHistory || [];
      booking.rescheduleHistory.push({
        requestedBy: 'user',
        responseBy: 'system',
        from: previousTime,
        to: requestedDate,
        reason: reason || undefined,
        status: 'applied',
        requestedAt: now,
        respondedAt: now,
      });

      await booking.save();

      const userId = booking.user.toString();
      const providerId = booking.provider.toString();

      await booking.populate('user', 'name email phone');
      await booking.populate('provider', PROVIDER_BOOKING_PROJECTION);

      try {
        const providerNotif = await Notification.create({
          user: providerId,
          type: 'booking',
          title: 'Booking rescheduled',
          message: `Customer rescheduled the booking to ${formatISTDateTime(requestedDate)}.`,
          relatedBooking: booking._id,
        });
        emitProviderBookingUpdate(providerId, booking);
        emitProviderNotification(providerId, providerNotif);
      } catch (notifyError) {
        console.warn('Failed to notify provider about immediate reschedule:', notifyError?.message || notifyError);
      }

      emitBookingUpdate(userId, booking);

      return res.status(200).json({
        success: true,
        message: 'Booking rescheduled successfully',
        data: booking,
      });
    }

    booking.reschedule = {
      status: 'pending',
      requestedBy: isProvider ? 'provider' : 'user',
      proposedTime: requestedDate,
      reason: reason || undefined,
      requestedAt: now,
      referral: referralInfo || undefined,
    };
    booking.markModified('reschedule');

    await booking.save();

    const userId = booking.user.toString();
    const providerId = booking.provider.toString();

    await booking.populate('user', 'name email phone');
    await booking.populate('provider', PROVIDER_BOOKING_PROJECTION);

    try {
      if (isUser) {
        const providerNotif = await Notification.create({
          user: providerId,
          type: 'booking',
          title: 'Reschedule request',
          message: `Customer requested to reschedule the booking to ${formatISTDateTime(requestedDate)}.`,
          relatedBooking: booking._id,
        });
        emitProviderBookingUpdate(providerId, booking);
        emitProviderNotification(providerId, providerNotif);
      } else {
        const note = reason ? ` Reason: ${reason}` : '';
        const userNotif = await Notification.create({
          user: userId,
          type: 'booking',
          title: 'Reschedule request',
          message: `Provider requested to reschedule your booking to ${formatISTDateTime(requestedDate)}.${note}`.trim(),
          relatedBooking: booking._id,
        });
        emitBookingUpdate(userId, booking);
        emitNotification(userId, userNotif);
      }
    } catch (notifyError) {
      console.warn('Failed to create reschedule notification:', notifyError?.message || notifyError);
    }

    if (isUser) {
      emitBookingUpdate(userId, booking);
    } else {
      emitProviderBookingUpdate(providerId, booking);
    }

    return res.status(200).json({
      success: true,
      message: 'Reschedule request sent',
      data: booking,
    });
  } catch (error) {
    console.error('Reschedule request error:', error);
    const status = error?.statusCode || 500;
    res.status(status).json({
      success: false,
      message: error.message || 'Failed to reschedule booking',
    });
  }
});

// @route   POST /api/bookings/:id/reschedule/respond
// @desc    Respond to a reschedule request (accept, decline, cancel)
// @access  Private
router.post('/:id/reschedule/respond', protect, async (req, res) => {
  try {
    const { action, note } = req.body;
    const trimmedNote = typeof note === 'string' ? note.trim() : '';
    if (!['accept', 'decline', 'cancel'].includes(action)) {
      return res.status(400).json({ success: false, message: 'Invalid action' });
    }

    const booking = await Booking.findById(req.params.id);
    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found' });
    }

    const { reschedule } = booking;
    if (!reschedule || reschedule.status !== 'pending') {
      return res.status(400).json({ success: false, message: 'No pending reschedule request to respond to' });
    }

    const isProvider = booking.provider.toString() === req.user._id.toString();
    const isUser = booking.user.toString() === req.user._id.toString();

    if (!isProvider && !isUser) {
      return res.status(403).json({ success: false, message: 'Not authorized to respond to this reschedule request' });
    }

    const responderRole = isProvider ? 'provider' : 'user';
    const requestedBy = reschedule.requestedBy;

    if (action === 'cancel') {
      if (responderRole !== requestedBy) {
        return res.status(403).json({ success: false, message: 'Only the requester can cancel a reschedule request' });
      }
    } else if (responderRole === requestedBy) {
      return res.status(403).json({ success: false, message: 'Only the other party can respond to this request' });
    }

    const previousTime = booking.scheduledTime ? new Date(booking.scheduledTime) : null;
    const proposedTime = reschedule.proposedTime ? new Date(reschedule.proposedTime) : null;
    const now = new Date();
    let statusForHistory = 'pending';

    if (action === 'accept') {
      if (!proposedTime) {
        return res.status(400).json({ success: false, message: 'Proposed time missing for reschedule acceptance' });
      }

      const conflictMessage = await checkProviderAvailability(booking.provider, proposedTime, booking._id);
      if (conflictMessage) {
        return res.status(409).json({ success: false, message: conflictMessage });
      }

      booking.scheduledTime = proposedTime;
      if (requestedBy === 'provider') {
        if (booking.status !== 'confirmed') {
          booking.status = 'confirmed';
        }
        if (!booking.confirmedAt) {
          booking.confirmedAt = now;
        }
      }
      statusForHistory = 'accepted';
    } else if (action === 'decline') {
      statusForHistory = 'declined';
    } else {
      statusForHistory = 'cancelled';
    }

    booking.rescheduleHistory = booking.rescheduleHistory || [];
    booking.rescheduleHistory.push({
      requestedBy,
      responseBy: action === 'cancel' ? requestedBy : responderRole,
      from: previousTime,
      to: proposedTime,
      reason: reschedule.reason,
      status: statusForHistory,
      requestedAt: reschedule.requestedAt,
      respondedAt: now,
      responseNote: trimmedNote || undefined,
      referral: reschedule.referral || undefined,
    });

    booking.reschedule = undefined;
    booking.markModified('reschedule');

    await booking.save();

    const userId = booking.user.toString();
    const providerId = booking.provider.toString();

    await booking.populate('user', 'name email phone');
    await booking.populate('provider', PROVIDER_BOOKING_PROJECTION);

    const isRequesterUser = requestedBy === 'user';
    const targetTimeText = proposedTime ? formatISTDateTime(proposedTime) : '';

    try {
      if (action === 'accept') {
        if (isRequesterUser) {
          // Provider accepted user's request
          const userNotif = await Notification.create({
            user: userId,
            type: 'booking',
            title: 'Reschedule confirmed',
            message: `Provider accepted your reschedule request for ${targetTimeText}.`,
            relatedBooking: booking._id,
          });
          emitNotification(userId, userNotif);
        } else {
          const providerNotif = await Notification.create({
            user: providerId,
            type: 'booking',
            title: 'Reschedule confirmed',
            message: `Customer accepted your reschedule request for ${targetTimeText}.`,
            relatedBooking: booking._id,
          });
          emitProviderNotification(providerId, providerNotif);
        }
      } else if (action === 'decline') {
        if (isRequesterUser) {
          const userNotif = await Notification.create({
            user: userId,
            type: 'booking',
            title: 'Reschedule declined',
            message: 'Provider declined your request to reschedule.',
            relatedBooking: booking._id,
          });
          emitNotification(userId, userNotif);
        } else {
          const providerNotif = await Notification.create({
            user: providerId,
            type: 'booking',
            title: 'Reschedule declined',
            message: 'Customer declined your reschedule request.',
            relatedBooking: booking._id,
          });
          emitProviderNotification(providerId, providerNotif);
        }
      } else if (action === 'cancel') {
        if (isRequesterUser) {
          const providerNotif = await Notification.create({
            user: providerId,
            type: 'booking',
            title: 'Reschedule cancelled',
            message: 'Customer cancelled their reschedule request.',
            relatedBooking: booking._id,
          });
          emitProviderNotification(providerId, providerNotif);
        } else {
          const userNotif = await Notification.create({
            user: userId,
            type: 'booking',
            title: 'Reschedule cancelled',
            message: 'Provider withdrew the reschedule request.',
            relatedBooking: booking._id,
          });
          emitNotification(userId, userNotif);
        }
      }
    } catch (notifyError) {
      console.warn('Failed to emit reschedule notification:', notifyError?.message || notifyError);
    }

    emitBookingUpdate(userId, booking);
    emitProviderBookingUpdate(providerId, booking);

    return res.status(200).json({
      success: true,
      message: action === 'accept' ? 'Reschedule request accepted' : action === 'decline' ? 'Reschedule request declined' : 'Reschedule request cancelled',
      data: booking,
    });
  } catch (error) {
    console.error('Reschedule response error:', error);
    const status = error?.statusCode || 500;
    res.status(status).json({
      success: false,
      message: error.message || 'Failed to respond to reschedule request',
    });
  }
});

// @route   PUT /api/bookings/:id/review
// @desc    Add review and rating to booking
// @access  Private
router.put('/:id/review', protect, async (req, res) => {
  try {
    const { rating, review } = req.body;

    const booking = await Booking.findById(req.params.id);

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: 'Booking not found',
      });
    }

    // Only user who made the booking can review
    if (booking.user.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to review this booking',
      });
    }

    // Only completed bookings can be reviewed
    if (booking.status !== 'completed') {
      return res.status(400).json({
        success: false,
        message: 'Can only review completed bookings',
      });
    }

    booking.rating = rating;
    booking.review = review;
    await booking.save();

    // Update provider's average rating
    const providerBookings = await Booking.find({
      provider: booking.provider,
      rating: { $exists: true },
    });

    const avgRating = providerBookings.reduce((acc, curr) => acc + curr.rating, 0) / providerBookings.length;

    await Provider.findByIdAndUpdate(booking.provider, {
      rating: Number.isFinite(avgRating) ? Number(avgRating.toFixed(1)) : 0,
    });

    res.status(200).json({
      success: true,
      message: 'Review added successfully',
      data: booking,
    });
  } catch (error) {
    console.error('Add review error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Server error',
    });
  }
});

// @route   POST /api/bookings/:id/review
// @desc    Add review and rating to booking (alternative endpoint)
// @access  Private
router.post('/:id/review', protect, async (req, res) => {
  try {
    const { rating, review } = req.body;

    const booking = await Booking.findById(req.params.id);

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: 'Booking not found',
      });
    }

    // Only user who made the booking can review
    if (booking.user.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to review this booking',
      });
    }

    // Only completed bookings can be reviewed
    if (booking.status !== 'completed') {
      return res.status(400).json({
        success: false,
        message: 'Can only review completed bookings',
      });
    }

    booking.rating = rating;
    booking.review = review;
    await booking.save();

    // Update provider's average rating
    const providerBookings = await Booking.find({
      provider: booking.provider,
      rating: { $exists: true },
    });

    const avgRating = providerBookings.reduce((acc, curr) => acc + curr.rating, 0) / providerBookings.length;

    await Provider.findByIdAndUpdate(booking.provider, {
      rating: Number.isFinite(avgRating) ? Number(avgRating.toFixed(1)) : 0,
    });

    res.status(200).json({
      success: true,
      message: 'Review added successfully',
      data: booking,
    });
  } catch (error) {
    console.error('Add review error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Server error',
    });
  }
});

export default router;
