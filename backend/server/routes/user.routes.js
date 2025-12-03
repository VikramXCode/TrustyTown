import express from 'express';
import User from '../models/User.model.js';
import Provider from '../models/Provider.model.js';
import Booking from '../models/Booking.model.js';
import { protect, authorize } from '../middleware/auth.middleware.js';

const router = express.Router();

// @route   GET /api/users/providers
// @desc    Get all providers
// @access  Public
router.get('/providers', async (req, res) => {
  try {
    const { category, search, sort } = req.query;

    // Build query for providers collection
    const andConditions = [];

    if (category && category !== 'all') {
      andConditions.push({
        $or: [
          { categories: category },
          { category },
        ],
      });
    }

    if (search) {
      const regex = { $regex: search, $options: 'i' };
      andConditions.push({
        $or: [
          { name: regex },
          { shopName: regex },
          { specialization: regex },
        ],
      });
    }

    const query = andConditions.length ? { $and: andConditions } : {};

    // Build sort
    let sortOption = {};
    if (sort === 'rating') {
      sortOption = { rating: -1 };
    } else if (sort === 'fast') {
      sortOption = { responseTime: 1 };
    } else {
      sortOption = { rating: -1 };
    }

    const providers = await Provider.find(query)
      .sort(sortOption)
      .select('-password -gallery -galleryCaptions');

    res.status(200).json({
      success: true,
      count: providers.length,
      data: providers,
    });
  } catch (error) {
    console.error('Get providers error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Server error',
    });
  }
});

// @route   GET /api/users/providers/:id
// @desc    Get provider by ID
// @access  Public
router.get('/providers/:id', async (req, res) => {
  try {
    const provider = await Provider.findById(req.params.id).select('-password -gallery -galleryCaptions');
    if (!provider) {
      return res.status(404).json({ success: false, message: 'Provider not found' });
    }
    res.status(200).json({ success: true, data: provider });
  } catch (error) {
    console.error('Get provider by id error:', error);
    res.status(500).json({ success: false, message: error.message || 'Server error' });
  }
});

// @route   GET /api/users/providers/:id/reviews
// @desc    Public: Get completed bookings with ratings for a provider
// @access  Public
router.get('/providers/:id/reviews', async (req, res) => {
  try {
    const providerId = req.params.id;
    const bookings = await Booking.find({
      provider: providerId,
      status: 'completed',
      rating: { $exists: true, $ne: null }
    })
      .populate('user', 'name')
      .sort({ completedAt: -1 })
      .limit(50)
      .lean();

    const reviews = bookings.map(b => ({
      id: b._id,
      serviceType: b.serviceType,
      completedDate: b.completedAt || b.updatedAt || b.createdAt,
      cost: b.finalPrice || b.estimatedPrice || 0,
      rating: b.rating,
      feedback: b.review || '',
      userName: b.user?.name || 'Customer'
    }));

    res.json({ success: true, data: reviews });
  } catch (error) {
    console.error('Get provider reviews error:', error);
    res.status(500).json({ success: false, message: error.message || 'Server error' });
  }
});

// @route   GET /api/users/profile
// @desc    Get current user's profile
// @access  Private
router.get('/profile', protect, async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('-password');

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    res.status(200).json({
      success: true,
      data: user,
    });
  } catch (error) {
    console.error('Get profile error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Server error',
    });
  }
});

// @route   GET /api/users/:id
// @desc    Get user by ID
// @access  Public
router.get('/:id', async (req, res) => {
  try {
    const user = await User.findById(req.params.id).select('-password');

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    res.status(200).json({
      success: true,
      data: user,
    });
  } catch (error) {
    console.error('Get user error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Server error',
    });
  }
});

// @route   PUT /api/users/:id
// @desc    Update user profile
// @access  Private
router.put('/:id', protect, async (req, res) => {
  try {
    // Check if user is updating their own profile
    if (req.user._id.toString() !== req.params.id) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to update this profile',
      });
    }

    const { name, phone } = req.body;

    const updateData = { name, phone };

    // Remove undefined fields
    Object.keys(updateData).forEach(key => 
      updateData[key] === undefined && delete updateData[key]
    );

    const user = await User.findByIdAndUpdate(
      req.params.id,
      updateData,
      { new: true, runValidators: true }
    ).select('-password');

    res.status(200).json({
      success: true,
      message: 'Profile updated successfully',
      data: user,
    });
  } catch (error) {
    console.error('Update user error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Server error',
    });
  }
});

// @route   GET /api/users
// @desc    Get all users (Admin only)
// @access  Private/Admin
router.get('/', protect, authorize('admin'), async (req, res) => {
  try {
    const users = await User.find().select('-password');

    res.status(200).json({
      success: true,
      count: users.length,
      data: users,
    });
  } catch (error) {
    console.error('Get users error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Server error',
    });
  }
});

export default router;
