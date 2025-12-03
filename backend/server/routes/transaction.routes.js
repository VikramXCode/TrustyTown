import express from 'express';
import Transaction from '../models/Transaction.model.js';
import User from '../models/User.model.js';
import { protect } from '../middleware/auth.middleware.js';

const router = express.Router();

// @route   GET /api/transactions
// @desc    Get user's transaction history
// @access  Private
router.get('/', protect, async (req, res) => {
  try {
    const { limit = 10 } = req.query;

    const transactions = await Transaction.find({ userId: req.user._id })
      .sort({ createdAt: -1 })
      .limit(parseInt(limit))
      .populate('bookingId', 'serviceDate status');

    res.status(200).json({
      success: true,
      count: transactions.length,
      data: transactions,
    });
  } catch (error) {
    console.error('Get transactions error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Server error',
    });
  }
});

// @route   GET /api/transactions/refunds
// @desc    Get user's refund transactions
// @access  Private
router.get('/refunds', protect, async (req, res) => {
  try {
    const refunds = await Transaction.find({
      userId: req.user._id,
      type: 'refund',
    })
      .sort({ createdAt: -1 })
      .populate('bookingId', 'serviceDate status');

    res.status(200).json({
      success: true,
      count: refunds.length,
      data: refunds,
    });
  } catch (error) {
    console.error('Get refunds error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Server error',
    });
  }
});

// @route   GET /api/transactions/wallet
// @desc    Get wallet balance
// @access  Private
router.get('/wallet', protect, async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('walletBalance');

    res.status(200).json({
      success: true,
      data: {
        balance: user.walletBalance || 0,
      },
    });
  } catch (error) {
    console.error('Get wallet error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Server error',
    });
  }
});

// @route   POST /api/transactions
// @desc    Create new transaction (mock payment)
// @access  Private
router.post('/', protect, async (req, res) => {
  try {
    const { bookingId, amount, paymentMethod, type = 'payment' } = req.body;

    if (!amount || !paymentMethod) {
      return res.status(400).json({
        success: false,
        message: 'Please provide amount and payment method',
      });
    }

    // Create transaction
    const transaction = await Transaction.create({
      userId: req.user._id,
      bookingId,
      type,
      amount,
      paymentMethod,
      status: 'completed', // Mock success
      description: `Payment for booking ${bookingId || 'N/A'}`,
    });

    // If wallet payment, deduct from balance
    if (paymentMethod === 'Wallet') {
      await User.findByIdAndUpdate(req.user._id, {
        $inc: { walletBalance: -amount },
      });
    }

    res.status(201).json({
      success: true,
      message: 'Transaction completed successfully',
      data: transaction,
    });
  } catch (error) {
    console.error('Create transaction error:', error);
    res.status(400).json({
      success: false,
      message: error.message || 'Transaction failed',
    });
  }
});

export default router;
