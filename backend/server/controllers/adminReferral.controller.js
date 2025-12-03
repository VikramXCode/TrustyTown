import ReferralConfig from '../models/ReferralConfig.model.js';
import ReferralToken from '../models/ReferralToken.model.js';
import ReferralTransaction from '../models/ReferralTransaction.model.js';
import Provider from '../models/Provider.model.js';
import { getReferralConfig } from '../services/referral.service.js';

const ensureAdmin = (req) => {
  if (!['admin', 'subadmin'].includes(req.user?.role)) {
    const error = new Error('Admin privileges required');
    error.statusCode = 403;
    throw error;
  }
};

export const getReferralSettings = async (req, res) => {
  try {
    ensureAdmin(req);
    const config = await getReferralConfig();
    res.json({ success: true, data: config });
  } catch (error) {
    res.status(error.statusCode || 500).json({ success: false, message: error.message || 'Failed to load referral settings' });
  }
};

export const updateReferralSettings = async (req, res) => {
  try {
    ensureAdmin(req);
    const allowed = [
      'totalReferralLimit',
      'pendingBookingLimit',
      'perDayReferralLimit',
      'referralExpiryHours',
      'referralCooldownHours',
      'referralSuspensionDays',
      'pinnedProvidersLimit',
      'tierThresholds',
    ];

    const payload = {};
    allowed.forEach((key) => {
      if (req.body[key] !== undefined) {
        payload[key] = req.body[key];
      }
    });

    payload.updatedBy = req.user._id;

    const config = await ReferralConfig.create(payload);
    res.status(201).json({ success: true, message: 'Referral settings updated', data: config });
  } catch (error) {
    res.status(error.statusCode || 500).json({ success: false, message: error.message || 'Failed to update referral settings' });
  }
};

export const listReferralTransactionsForAdmin = async (req, res) => {
  try {
    ensureAdmin(req);
    const { status, providerId } = req.query;
    const filter = {};
    if (status) filter.status = status;
    if (providerId) filter.provider = providerId;

    const transactions = await ReferralTransaction.find(filter)
      .populate('provider', 'name category referralSuccessRate referralCount')
      .populate('user', 'name email')
      .populate('booking', 'serviceType scheduledTime status');

    res.json({ success: true, data: transactions });
  } catch (error) {
    res.status(error.statusCode || 500).json({ success: false, message: error.message || 'Failed to load referral transactions' });
  }
};

export const referralDashboard = async (req, res) => {
  try {
    ensureAdmin(req);

    const [config, tokenStats, providerStats] = await Promise.all([
      getReferralConfig(),
      ReferralToken.aggregate([
        {
          $group: {
            _id: '$status',
            count: { $sum: 1 },
          },
        },
      ]),
      Provider.aggregate([
        {
          $project: {
            referralCount: 1,
            referralEarnings: 1,
            referralSuccessRate: 1,
            name: 1,
          },
        },
      ]),
    ]);

    const tokenSummary = tokenStats.reduce((acc, entry) => {
      acc[entry._id] = entry.count;
      return acc;
    }, {});

    const topProviders = providerStats
      .sort((a, b) => (b.referralEarnings || 0) - (a.referralEarnings || 0))
      .slice(0, 10);

    res.json({
      success: true,
      data: {
        config,
        tokenSummary,
        topProviders,
      },
    });
  } catch (error) {
    res.status(error.statusCode || 500).json({ success: false, message: error.message || 'Failed to load referral dashboard' });
  }
};
