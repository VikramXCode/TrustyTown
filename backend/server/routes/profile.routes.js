import express from 'express';
import User from '../models/User.model.js';
import Provider from '../models/Provider.model.js';
import Booking from '../models/Booking.model.js';
import bcrypt from 'bcryptjs';
import { protect } from '../middleware/auth.middleware.js';

const getBookingRating = (booking) => {
  if (!booking) return 0;
  if (typeof booking.rating === 'number') return booking.rating;
  if (booking.review && typeof booking.review === 'object' && typeof booking.review.rating === 'number') {
    return booking.review.rating;
  }
  if (typeof booking.review === 'number') return booking.review;
  return 0;
};

const router = express.Router();

// @route   GET /api/profile
// @desc    Get full user profile
// @access  Private
router.get('/', protect, async (req, res) => {
  try {
    const isProvider = req.user?.role === 'provider';
    const Model = isProvider ? Provider : User;

    const account = await Model.findById(req.user._id).select('-password');

    if (!account) {
      return res.status(404).json({
        success: false,
        message: isProvider ? 'Provider not found' : 'User not found',
      });
    }

    const matchField = isProvider ? { provider: req.user._id } : { user: req.user._id };

    const bookingStats = await Booking.aggregate([
      { $match: matchField },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
        },
      },
    ]);

    const stats = {
      total: 0,
      pending: 0,
      confirmed: 0,
      completed: 0,
      cancelled: 0,
    };

    bookingStats.forEach((stat) => {
      stats.total += stat.count;
      stats[stat._id] = stat.count;
    });

    let avgRating = 0;
    const ratingCriteria = {
      status: 'completed',
      $or: [
        { rating: { $exists: true, $ne: null } },
        { 'review.rating': { $exists: true, $ne: null } },
      ],
    };

    if (isProvider) {
      const ratedBookings = await Booking.find({
        ...ratingCriteria,
        provider: req.user._id,
      }).select('rating review');

      if (ratedBookings.length > 0) {
        avgRating = ratedBookings.reduce((sum, booking) => sum + getBookingRating(booking), 0) / ratedBookings.length;
      }
    } else {
      const completedBookings = await Booking.find({
        ...ratingCriteria,
        user: req.user._id,
      }).select('rating review');

      if (completedBookings.length > 0) {
        avgRating = completedBookings.reduce((sum, booking) => sum + getBookingRating(booking), 0) / completedBookings.length;
      }
    }

    const responseUser = account.toObject ? account.toObject() : { ...account };

    if (isProvider) {
      if (!responseUser.addresses) {
        responseUser.addresses = responseUser.address
          ? [{
              label: 'Workplace',
              street: responseUser.address,
              city: '',
              state: '',
              pincode: '',
              isPrimary: true,
            }]
          : [];
      }
      if (responseUser.emailVerified === undefined) {
        responseUser.emailVerified = true;
      }
      if (responseUser.phoneVerified === undefined) {
        responseUser.phoneVerified = true;
      }
    }

    res.status(200).json({
      success: true,
      data: {
        user: responseUser,
        stats: {
          ...stats,
          avgRatingGiven: Math.round(avgRating * 10) / 10,
        },
      },
    });
  } catch (error) {
    console.error('Get profile error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Server error',
    });
  }
});

// @route   PUT /api/profile/personal
// @desc    Update personal information
// @access  Private
router.put('/personal', protect, async (req, res) => {
  try {
    const { name, gender, dateOfBirth, profileImage } = req.body;

    const updateData = {};
    if (name) updateData.name = name;
    if (gender !== undefined) updateData.gender = gender;
    if (dateOfBirth) updateData.dateOfBirth = dateOfBirth;
    if (profileImage) updateData.profileImage = profileImage;

    const user = await User.findByIdAndUpdate(
      req.user._id,
      updateData,
      { new: true, runValidators: true }
    ).select('-password');

    res.status(200).json({
      success: true,
      message: 'Profile updated successfully ✅',
      data: user,
    });
  } catch (error) {
    console.error('Update personal info error:', error);
    res.status(400).json({
      success: false,
      message: error.message || 'Failed to update profile',
    });
  }
});

// @route   PUT /api/profile/contact
// @desc    Update email or phone with verification
// @access  Private
router.put('/contact', protect, async (req, res) => {
  try {
    const { email, phone, verificationToken } = req.body;

    // TODO: Implement OTP verification logic
    // For now, we'll skip verification in development
    const updateData = {};
    if (email) {
      updateData.email = email;
      updateData.emailVerified = false; // Require re-verification
    }
    if (phone) {
      updateData.phone = phone;
      updateData.phoneVerified = false; // Require re-verification
    }

    const user = await User.findByIdAndUpdate(
      req.user._id,
      updateData,
      { new: true, runValidators: true }
    ).select('-password');

    res.status(200).json({
      success: true,
      message: 'Contact information updated. Please verify your new details.',
      data: user,
    });
  } catch (error) {
    console.error('Update contact error:', error);
    res.status(400).json({
      success: false,
      message: error.message || 'Failed to update contact',
    });
  }
});

// @route   POST /api/profile/addresses
// @desc    Add new address
// @access  Private
router.post('/addresses', protect, async (req, res) => {
  try {
    const { label, street, city, pincode, state, isPrimary } = req.body;

    const user = await User.findById(req.user._id);

    // If this is primary, unset other primary addresses
    if (isPrimary) {
      user.addresses.forEach(addr => addr.isPrimary = false);
    }

    // If this is the first address, make it primary
    const isFirst = user.addresses.length === 0;

    user.addresses.push({
      label,
      street,
      city,
      pincode,
      state,
      isPrimary: isPrimary || isFirst,
    });

    await user.save();

    res.status(201).json({
      success: true,
      message: 'Address added successfully',
      data: user.addresses,
    });
  } catch (error) {
    console.error('Add address error:', error);
    res.status(400).json({
      success: false,
      message: error.message || 'Failed to add address',
    });
  }
});

// @route   PUT /api/profile/addresses/:addressId
// @desc    Update address
// @access  Private
router.put('/addresses/:addressId', protect, async (req, res) => {
  try {
    const { label, street, city, pincode, state, isPrimary } = req.body;

    const user = await User.findById(req.user._id);
    const address = user.addresses.id(req.params.addressId);

    if (!address) {
      return res.status(404).json({
        success: false,
        message: 'Address not found',
      });
    }

    // If setting as primary, unset others
    if (isPrimary) {
      user.addresses.forEach(addr => {
        if (addr._id.toString() !== req.params.addressId) {
          addr.isPrimary = false;
        }
      });
    }

    if (label) address.label = label;
    if (street) address.street = street;
    if (city) address.city = city;
    if (pincode) address.pincode = pincode;
    if (state) address.state = state;
    if (isPrimary !== undefined) address.isPrimary = isPrimary;

    await user.save();

    res.status(200).json({
      success: true,
      message: 'Address updated successfully',
      data: user.addresses,
    });
  } catch (error) {
    console.error('Update address error:', error);
    res.status(400).json({
      success: false,
      message: error.message || 'Failed to update address',
    });
  }
});

// @route   DELETE /api/profile/addresses/:addressId
// @desc    Delete address
// @access  Private
router.delete('/addresses/:addressId', protect, async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    const address = user.addresses.id(req.params.addressId);

    if (!address) {
      return res.status(404).json({
        success: false,
        message: 'Address not found',
      });
    }

    const wasPrimary = address.isPrimary;
    address.deleteOne();

    // If deleted address was primary, make first address primary
    if (wasPrimary && user.addresses.length > 0) {
      user.addresses[0].isPrimary = true;
    }

    await user.save();

    res.status(200).json({
      success: true,
      message: 'Address deleted successfully',
      data: user.addresses,
    });
  } catch (error) {
    console.error('Delete address error:', error);
    res.status(400).json({
      success: false,
      message: error.message || 'Failed to delete address',
    });
  }
});

// @route   PUT /api/profile/settings
// @desc    Update account settings
// @access  Private
router.put('/settings', protect, async (req, res) => {
  try {
    const {
      notificationPreferences,
      privacySettings,
      language,
      preferredPaymentMethod,
    } = req.body;

    const updateData = {};
    if (notificationPreferences) updateData.notificationPreferences = notificationPreferences;
    if (privacySettings) updateData.privacySettings = privacySettings;
    if (language) updateData.language = language;
    if (preferredPaymentMethod) updateData.preferredPaymentMethod = preferredPaymentMethod;

    const user = await User.findByIdAndUpdate(
      req.user._id,
      updateData,
      { new: true, runValidators: true }
    ).select('-password');

    res.status(200).json({
      success: true,
      message: 'Settings updated successfully',
      data: user,
    });
  } catch (error) {
    console.error('Update settings error:', error);
    res.status(400).json({
      success: false,
      message: error.message || 'Failed to update settings',
    });
  }
});

// @route   PUT /api/profile/password
// @desc    Change password
// @access  Private
router.put('/password', protect, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        message: 'Please provide current and new password',
      });
    }

    // Get user with password
    const user = await User.findById(req.user._id).select('+password');

    // Verify current password
    const isMatch = await user.comparePassword(currentPassword);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Current password is incorrect',
      });
    }

    // Update password
    user.password = newPassword;
    await user.save();

    res.status(200).json({
      success: true,
      message: 'Password changed successfully',
    });
  } catch (error) {
    console.error('Change password error:', error);
    res.status(400).json({
      success: false,
      message: error.message || 'Failed to change password',
    });
  }
});

// @route   DELETE /api/profile
// @desc    Delete account (soft delete)
// @access  Private
router.delete('/', protect, async (req, res) => {
  try {
    // Check for active bookings
    const activeBookings = await Booking.countDocuments({
      user: req.user._id,
      status: { $in: ['pending', 'confirmed'] },
    });

    if (activeBookings > 0) {
      return res.status(400).json({
        success: false,
        message: 'You have active bookings. Please cancel them before deleting your account.',
      });
    }

    // Soft delete - set status to deleted
    await User.findByIdAndUpdate(req.user._id, {
      accountStatus: 'deleted',
    });

    res.status(200).json({
      success: true,
  message: 'Your Trusty Town account has been deleted successfully.',
    });
  } catch (error) {
    console.error('Delete account error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to delete account',
    });
  }
});

export default router;
