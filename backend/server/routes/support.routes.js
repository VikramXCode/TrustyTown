import express from 'express';
import SupportTicket from '../models/SupportTicket.model.js';
import { protect } from '../middleware/auth.middleware.js';

const router = express.Router();

// @route   GET /api/support
// @desc    Get user's support tickets
// @access  Private
router.get('/', protect, async (req, res) => {
  try {
    const tickets = await SupportTicket.find({ userId: req.user._id })
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: tickets.length,
      data: tickets,
    });
  } catch (error) {
    console.error('Get tickets error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Server error',
    });
  }
});

// @route   GET /api/support/:id
// @desc    Get single support ticket
// @access  Private
router.get('/:id', protect, async (req, res) => {
  try {
    const ticket = await SupportTicket.findOne({
      _id: req.params.id,
      userId: req.user._id,
    });

    if (!ticket) {
      return res.status(404).json({
        success: false,
        message: 'Ticket not found',
      });
    }

    res.status(200).json({
      success: true,
      data: ticket,
    });
  } catch (error) {
    console.error('Get ticket error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Server error',
    });
  }
});

// @route   POST /api/support
// @desc    Create new support ticket
// @access  Private
router.post('/', protect, async (req, res) => {
  try {
    const { subject, description, category } = req.body;

    if (!subject || !description || !category) {
      return res.status(400).json({
        success: false,
        message: 'Please provide subject, description, and category',
      });
    }

    const ticket = await SupportTicket.create({
      userId: req.user._id,
      subject,
      description,
      category,
    });

    res.status(201).json({
      success: true,
      message: 'Support ticket created successfully',
      data: ticket,
    });
  } catch (error) {
    console.error('Create ticket error:', error);
    res.status(400).json({
      success: false,
      message: error.message || 'Failed to create ticket',
    });
  }
});

// @route   POST /api/support/:id/reply
// @desc    Add reply to ticket
// @access  Private
router.post('/:id/reply', protect, async (req, res) => {
  try {
    const { message } = req.body;

    if (!message) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a message',
      });
    }

    const ticket = await SupportTicket.findOne({
      _id: req.params.id,
      userId: req.user._id,
    });

    if (!ticket) {
      return res.status(404).json({
        success: false,
        message: 'Ticket not found',
      });
    }

    ticket.replies.push({
      from: 'user',
      message,
    });

    await ticket.save();

    res.status(200).json({
      success: true,
      message: 'Reply added successfully',
      data: ticket,
    });
  } catch (error) {
    console.error('Add reply error:', error);
    res.status(400).json({
      success: false,
      message: error.message || 'Failed to add reply',
    });
  }
});

export default router;
