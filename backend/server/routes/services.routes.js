import express from 'express';
import Provider from '../models/Provider.model.js';

const router = express.Router();

// GET /api/services/categories
// Return unique service categories with provider counts and availability
router.get('/categories', async (req, res) => {
  try {
    const categories = await Provider.aggregate([
      { $match: { isBlocked: { $ne: true } } },
      { $group: { _id: '$category', count: { $sum: 1 }, available: { $sum: { $cond: ['$isAvailable', 1, 0] } } } },
      { $project: { name: '$_id', _id: 0, count: 1, available: 1 } },
      { $sort: { name: 1 } }
    ]);

    res.json({ success: true, data: categories });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message || 'Server error' });
  }
});

export default router;
