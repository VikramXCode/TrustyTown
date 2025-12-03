import mongoose from 'mongoose';
import ReferralToken from '../models/ReferralToken.model.js';
import ReferralTransaction from '../models/ReferralTransaction.model.js';
import Provider from '../models/Provider.model.js';
import User from '../models/User.model.js';
import Booking from '../models/Booking.model.js';
import {
  getReferralConfig,
  ensureProviderEligibleForReferral,
  ensureReferralRequestWithinLimits,
  ensureProviderAvailability,
  createReferralToken,
  attachReferralToUser,
  incrementReferralSentCounter,
  refreshProviderReferralTier,
  calculateCommissionAmount,
  createReferralTransaction,
  updateProviderReferralPerformance,
  markReferralHistoryStatus,
} from '../services/referral.service.js';

const ensureProviderRole = (req) => {
  if (req.user?.role !== 'provider') {
    const error = new Error('Only providers can perform this action');
    error.statusCode = 403;
    throw error;
  }
};

const ensureUserRole = (req) => {
  if (req.user?.role !== 'user') {
    const error = new Error('Only users can perform this action');
    error.statusCode = 403;
    throw error;
  }
};

export const generateReferralToken = async (req, res) => {
  const session = await mongoose.startSession();
  try {
    ensureProviderRole(req);

    const { userId, requestedCommissionPercent, metadata = {} } = req.body;
    if (!userId) {
      return res.status(400).json({ success: false, message: 'Target user is required' });
    }

    session.startTransaction();

    const [provider, user, config] = await Promise.all([
      Provider.findById(req.user._id).session(session),
      User.findById(userId).session(session),
      getReferralConfig(),
    ]);

    if (!user) {
      await session.abortTransaction();
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    ensureProviderEligibleForReferral(provider, config);
    await ensureReferralRequestWithinLimits(provider._id, provider, config, session);
    await ensureProviderAvailability(provider._id, metadata?.scheduledTime);

    const tierMax = await refreshProviderReferralTier(provider, config, session);
    if (requestedCommissionPercent && requestedCommissionPercent > tierMax) {
      await session.abortTransaction();
      return res.status(400).json({
        success: false,
        message: `Requested commission exceeds your allowed maximum of ${tierMax}%`,
      });
    }

    const token = await createReferralToken({
      provider,
      user,
      requestedCommissionPercent,
      metadata,
      config,
      session,
    });

    await attachReferralToUser({
      userId: user._id,
      tokenId: token._id,
      providerId: provider._id,
      session,
    });

    await incrementReferralSentCounter(provider, session);

    await session.commitTransaction();

    res.status(201).json({
      success: true,
      data: {
        id: token._id,
        token: token.token,
        expiresAt: token.expiresAt,
        requestedCommissionPercent: token.requestedCommissionPercent,
        metadata: token.metadata,
      },
    });
  } catch (error) {
    await session.abortTransaction().catch(() => {});
    res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || 'Failed to generate referral token',
    });
  } finally {
    session.endSession();
  }
};

export const listReferralTokens = async (req, res) => {
  try {
    const { status } = req.query;
    const filter = {};

    if (req.user?.role === 'provider') {
      filter.provider = req.user._id;
    } else if (req.user?.role === 'user') {
      filter.user = req.user._id;
    } else {
      return res.status(403).json({ success: false, message: 'Unauthorized' });
    }

    if (status) {
      filter.status = status;
    }

    const tokens = await ReferralToken.find(filter)
      .populate('user', 'name email phone')
      .populate('provider', 'name category referralTierMaxPercent referralSuccessRate')
      .sort({ createdAt: -1 });

    res.json({ success: true, data: tokens });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message || 'Failed to load referral tokens' });
  }
};

export const acceptReferralToken = async (req, res) => {
  const session = await mongoose.startSession();
  try {
    ensureUserRole(req);
    const { token: tokenString, bookingId, commissionPercent, bookingAmount } = req.body;
    if (!tokenString) {
      return res.status(400).json({ success: false, message: 'Token is required' });
    }

    session.startTransaction();
    const token = await ReferralToken.findOne({ token: tokenString }).session(session);
    if (!token) {
      await session.abortTransaction();
      return res.status(404).json({ success: false, message: 'Referral token not found' });
    }

    if (token.user.toString() !== req.user._id.toString()) {
      await session.abortTransaction();
      return res.status(403).json({ success: false, message: 'Not authorized to accept this token' });
    }

    if (token.status !== 'generated' && token.status !== 'shared') {
      await session.abortTransaction();
      return res.status(400).json({ success: false, message: `Cannot accept token in ${token.status} status` });
    }

    if (token.expiresAt < new Date()) {
      token.status = 'expired';
      await token.save({ session, validateBeforeSave: false });
      await session.commitTransaction();
      return res.status(410).json({ success: false, message: 'Referral token has expired' });
    }

    const [provider, config] = await Promise.all([
      Provider.findById(token.provider).session(session),
      getReferralConfig(),
    ]);

    if (!provider) {
      await session.abortTransaction();
      return res.status(404).json({ success: false, message: 'Provider not found' });
    }

    const maxPercent = await refreshProviderReferralTier(provider, config, session);
    const requested = commissionPercent ?? token.requestedCommissionPercent ?? maxPercent;
    const approvedPercent = Math.min(requested, maxPercent);

    token.status = 'accepted';
    token.approvedCommissionPercent = approvedPercent;

    if (bookingId) {
      const booking = await Booking.findById(bookingId).session(session);
      if (!booking) {
        await session.abortTransaction();
        return res.status(404).json({ success: false, message: 'Booking not found' });
      }
      token.booking = booking._id;
      booking.referralToken = token._id;
      booking.referralCommissionPercent = approvedPercent;
      booking.referralStatus = 'pending';
      await booking.save({ session, validateBeforeSave: false });
    }

    const commissionAmount = calculateCommissionAmount({
      baseAmount: bookingAmount,
      percent: approvedPercent,
      cap: token.maxCommissionCap,
    });
    token.commissionAmount = commissionAmount;

    token.claimHistory.push({
      action: 'accepted',
      actorType: 'user',
      actor: req.user._id,
      createdAt: new Date(),
      description: 'User accepted referral token',
    });

    await token.save({ session, validateBeforeSave: false });

    await createReferralTransaction({
      tokenId: token._id,
      bookingId: token.booking,
      providerId: token.provider,
      userId: token.user,
      commissionPercent: approvedPercent,
      commissionAmount,
      metadata: { acceptedBy: req.user._id },
      session,
    });

    await markReferralHistoryStatus({
      userId: req.user._id,
      tokenId: token._id,
      status: 'accepted',
      metadata: { commissionPercent: approvedPercent },
      session,
    });

    await session.commitTransaction();

    res.json({
      success: true,
      message: 'Referral token accepted',
      data: {
        commissionPercent: approvedPercent,
        commissionAmount,
      },
    });
  } catch (error) {
    await session.abortTransaction().catch(() => {});
    res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || 'Failed to accept referral token',
    });
  } finally {
    session.endSession();
  }
};

export const rejectReferralToken = async (req, res) => {
  const session = await mongoose.startSession();
  try {
    ensureUserRole(req);
    const { token: tokenString, reason } = req.body;
    if (!tokenString) {
      return res.status(400).json({ success: false, message: 'Token is required' });
    }

    session.startTransaction();
    const token = await ReferralToken.findOne({ token: tokenString }).session(session);
    if (!token) {
      await session.abortTransaction();
      return res.status(404).json({ success: false, message: 'Referral token not found' });
    }

    if (token.user.toString() !== req.user._id.toString()) {
      await session.abortTransaction();
      return res.status(403).json({ success: false, message: 'Not authorized to reject this token' });
    }

    if (token.status !== 'generated' && token.status !== 'shared') {
      await session.abortTransaction();
      return res.status(400).json({ success: false, message: 'Token cannot be rejected in its current status' });
    }

    token.status = 'rejected';
    token.claimHistory.push({
      action: 'rejected',
      actorType: 'user',
      actor: req.user._id,
      createdAt: new Date(),
      description: reason || 'User rejected referral token',
    });
    await token.save({ session, validateBeforeSave: false });

    const config = await getReferralConfig();
    await updateProviderReferralPerformance({
      providerId: token.provider,
      success: false,
      config,
      session,
    });

    await markReferralHistoryStatus({
      userId: req.user._id,
      tokenId: token._id,
      status: 'rejected',
      metadata: { reason },
      session,
    });

    await session.commitTransaction();

    res.json({ success: true, message: 'Referral token rejected' });
  } catch (error) {
    await session.abortTransaction().catch(() => {});
    res.status(error.statusCode || 500).json({ success: false, message: error.message || 'Failed to reject token' });
  } finally {
    session.endSession();
  }
};

export const referralAnalytics = async (req, res) => {
  try {
    ensureProviderRole(req);

    const providerId = req.user._id;
    const [tokens, transactions, provider] = await Promise.all([
      ReferralToken.find({ provider: providerId }),
      ReferralTransaction.find({ provider: providerId }),
      Provider.findById(providerId).select('referralCount referralEarnings referralSuccessRate referralTierMaxPercent referralSentTodayCount'),
    ]);

    const analytics = {
      totalTokens: tokens.length,
      activeTokens: tokens.filter((token) => ['generated', 'shared'].includes(token.status)).length,
      acceptedTokens: tokens.filter((token) => token.status === 'accepted').length,
      rejectedTokens: tokens.filter((token) => token.status === 'rejected').length,
      expiredTokens: tokens.filter((token) => token.status === 'expired').length,
      transactions: transactions.length,
      pendingTransactions: transactions.filter((txn) => txn.status === 'pending').length,
      awardedTransactions: transactions.filter((txn) => txn.status === 'awarded').length,
      earnings: provider?.referralEarnings || 0,
      referralCount: provider?.referralCount || 0,
      successRate: provider?.referralSuccessRate || 0,
      tierMaxPercent: provider?.referralTierMaxPercent || 0,
      sentToday: provider?.referralSentTodayCount || 0,
    };

    res.json({ success: true, data: analytics });
  } catch (error) {
    res.status(error.statusCode || 500).json({ success: false, message: error.message || 'Failed to load analytics' });
  }
};

export const listPinnedProviders = async (req, res) => {
  try {
    ensureUserRole(req);
    const config = await getReferralConfig();
    const user = await User.findById(req.user._id)
      .populate({
        path: 'pinnedProviders',
        select: 'name category rating referralSuccessRate referralCount referralTierMaxPercent reputationScore',
      })
      .lean();

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const providers = (user.pinnedProviders || []).sort((a, b) => {
      const scoreA = (a.referralSuccessRate || 0) * 0.6 + (a.rating || 0) * 0.4;
      const scoreB = (b.referralSuccessRate || 0) * 0.6 + (b.rating || 0) * 0.4;
      return scoreB - scoreA;
    });

    res.json({
      success: true,
      data: {
        totalPinned: providers.length,
        limit: config.pinnedProvidersLimit,
        providers,
      },
    });
  } catch (error) {
    res.status(error.statusCode || 500).json({ success: false, message: error.message || 'Failed to load pinned providers' });
  }
};

export const pinProvider = async (req, res) => {
  try {
    ensureUserRole(req);
    const { providerId } = req.params;
    const config = await getReferralConfig();

    const provider = await Provider.findById(providerId);
    if (!provider) {
      return res.status(404).json({ success: false, message: 'Provider not found' });
    }

    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    user.pinnedProviders = user.pinnedProviders || [];
    if (user.pinnedProviders.length >= config.pinnedProvidersLimit && !user.pinnedProviders.includes(provider._id)) {
      return res.status(400).json({ success: false, message: 'Pinned providers limit reached' });
    }

    if (!user.pinnedProviders.find((id) => id.toString() === provider._id.toString())) {
      user.pinnedProviders.push(provider._id);
      await user.save();
    }

    res.status(201).json({ success: true, message: 'Provider pinned successfully' });
  } catch (error) {
    res.status(error.statusCode || 500).json({ success: false, message: error.message || 'Failed to pin provider' });
  }
};

export const unpinProvider = async (req, res) => {
  try {
    ensureUserRole(req);
    const { providerId } = req.params;

    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const next = (user.pinnedProviders || []).filter((id) => id.toString() !== providerId);
    user.pinnedProviders = next;
    await user.save();

    res.json({ success: true, message: 'Provider unpinned successfully' });
  } catch (error) {
    res.status(error.statusCode || 500).json({ success: false, message: error.message || 'Failed to unpin provider' });
  }
};
