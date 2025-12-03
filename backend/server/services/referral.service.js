import crypto from 'crypto';
import mongoose from 'mongoose';
import ReferralConfig from '../models/ReferralConfig.model.js';
import ReferralToken from '../models/ReferralToken.model.js';
import ReferralTransaction from '../models/ReferralTransaction.model.js';
import Booking from '../models/Booking.model.js';
import Provider from '../models/Provider.model.js';
import User from '../models/User.model.js';
import { BUSY_STATUSES, buildBusyWindow } from '../utils/busyWindows.js';

const DEFAULT_CONFIG = {
  totalReferralLimit: 100,
  pendingBookingLimit: 5,
  perDayReferralLimit: 10,
  referralExpiryHours: 48,
  referralCooldownHours: 6,
  referralSuspensionDays: 3,
  pinnedProvidersLimit: 10,
  tierThresholds: {
    tier1Min: 0,
    tier2Min: 11,
    tier3Min: 31,
    tier1Max: 10,
    tier2Max: 15,
    tier3Max: 20,
  },
};

const startOfDay = (value = new Date()) => {
  const date = new Date(value);
  date.setHours(0, 0, 0, 0);
  return date;
};

const mergeConfig = (overrides) => {
  if (!overrides) return { ...DEFAULT_CONFIG };
  const merged = { ...DEFAULT_CONFIG, ...overrides };
  merged.tierThresholds = {
    ...DEFAULT_CONFIG.tierThresholds,
    ...(overrides.tierThresholds || {}),
  };
  return merged;
};

export const getReferralConfig = async () => {
  const latest = await ReferralConfig.findOne({}, null, { sort: { createdAt: -1 } }).lean();
  return mergeConfig(latest);
};

export const computeTierMaxPercent = (referralCount, config) => {
  const { tierThresholds } = config;
  if (referralCount >= tierThresholds.tier3Min) return tierThresholds.tier3Max;
  if (referralCount >= tierThresholds.tier2Min) return tierThresholds.tier2Max;
  return tierThresholds.tier1Max;
};

export const refreshProviderReferralTier = async (provider, config, session) => {
  const maxPercent = computeTierMaxPercent(provider.referralCount || 0, config);
  if (provider.referralTierMaxPercent !== maxPercent) {
    provider.referralTierMaxPercent = maxPercent;
    await provider.save({ session, validateBeforeSave: false });
  }
  return maxPercent;
};

export const resetDailyReferralCounter = (provider) => {
  const today = startOfDay();
  if (!provider.referralSentTodayAt || startOfDay(provider.referralSentTodayAt).getTime() !== today.getTime()) {
    provider.referralSentTodayAt = today;
    provider.referralSentTodayCount = 0;
  }
};

export const ensureProviderEligibleForReferral = (provider, config) => {
  if (!provider) {
    const error = new Error('Provider record not found');
    error.statusCode = 404;
    throw error;
  }
  if (provider.referralSuspendedUntil && provider.referralSuspendedUntil > new Date()) {
    const error = new Error('Referral privileges temporarily suspended. Please try again later.');
    error.statusCode = 423;
    throw error;
  }
  if ((provider.referralCount || 0) >= config.totalReferralLimit) {
    const error = new Error('Total referral limit reached');
    error.statusCode = 429;
    throw error;
  }
};

export const ensureReferralRequestWithinLimits = async (providerId, providerDoc, config, session) => {
  resetDailyReferralCounter(providerDoc);

  if (providerDoc.referralSentTodayCount >= config.perDayReferralLimit) {
    const error = new Error('Daily referral limit reached');
    error.statusCode = 429;
    throw error;
  }

  let query = ReferralToken.countDocuments({
    provider: providerId,
    status: { $in: ['generated', 'shared'] },
  });
  if (session) {
    query = query.session(session);
  }
  const pendingTokens = await query;

  if (pendingTokens >= config.pendingBookingLimit) {
    const error = new Error('Pending referral limit reached');
    error.statusCode = 429;
    throw error;
  }
};

export const ensureProviderAvailability = async (providerId, requestedSlot) => {
  const upcoming = await Booking.find({
    provider: providerId,
    status: { $in: BUSY_STATUSES },
  }).select('scheduledTime confirmedAt durationMinutes');

  let reference = Date.now();
  if (requestedSlot) {
    const requested = new Date(requestedSlot);
    if (!Number.isNaN(requested.getTime())) {
      reference = requested.getTime();
    }
  }
  const conflict = upcoming
    .map(buildBusyWindow)
    .filter(Boolean)
    .find((window) => window && reference >= window.start && reference < window.end);

  if (conflict) {
    const error = new Error('Provider currently busy with another booking');
    error.statusCode = 409;
    throw error;
  }
};

const recordClaimHistory = (tokenDoc, entry) => {
  tokenDoc.claimHistory.push({
    action: entry.action,
    actorType: entry.actorType || 'system',
    actor: entry.actor,
    description: entry.description,
  });
};

const generateTokenString = () => crypto.randomBytes(24).toString('hex');

export const createReferralToken = async ({ provider, user, requestedCommissionPercent, metadata = {}, config, session }) => {
  const expiresAt = new Date(Date.now() + config.referralExpiryHours * 60 * 60 * 1000);
  const tokenValue = generateTokenString();

  const token = new ReferralToken({
    token: tokenValue,
    provider: provider._id,
    user: user._id,
    status: 'generated',
    expiresAt,
    requestedCommissionPercent,
    maxCommissionCap: metadata.maxCommissionCap,
    metadata,
  });
  recordClaimHistory(token, {
    action: 'generated',
    actorType: 'provider',
    actor: provider._id,
    description: 'Referral token generated',
  });
  await token.save({ session });
  return token;
};

export const attachReferralToUser = async ({ userId, tokenId, providerId, session }) => {
  await User.findByIdAndUpdate(
    userId,
    {
      $addToSet: {
        referralTokens: tokenId,
      },
      $push: {
        referralHistory: {
          provider: providerId,
          token: tokenId,
          status: 'generated',
          createdAt: new Date(),
        },
      },
    },
    { session }
  );
};

export const incrementReferralSentCounter = async (provider, session) => {
  provider.referralSentTodayCount += 1;
  provider.referralSentTodayAt = new Date();
  await provider.save({ session, validateBeforeSave: false });
};

export const calculateCommissionAmount = ({ baseAmount, percent, cap }) => {
  if (!percent || percent <= 0) return 0;
  const raw = (baseAmount || 0) * (percent / 100);
  return cap ? Math.min(raw, cap) : raw;
};

export const createReferralTransaction = async ({ tokenId, bookingId, providerId, userId, commissionPercent, commissionAmount, metadata = {}, session }) => {
  const transaction = new ReferralTransaction({
    token: tokenId,
    booking: bookingId,
    provider: providerId,
    user: userId,
    commissionPercent,
    commissionAmount,
    status: 'pending',
    metadata,
  });
  await transaction.save({ session });
  return transaction;
};

export const updateProviderReferralPerformance = async ({ providerId, success, commissionAmount = 0, config, session }) => {
  const provider = await Provider.findById(providerId).session(session);
  if (!provider) return null;

  if (success) {
    provider.referralCount += 1;
    provider.referralEarnings += commissionAmount;
  } else {
    provider.referralFailedAttempts += 1;
  }

  const successes = provider.referralCount;
  const failures = provider.referralFailedAttempts;
  const total = successes + failures;
  provider.referralSuccessRate = total ? Number((successes / total).toFixed(2)) : 1;

  await refreshProviderReferralTier(provider, config, session);

  if (!success && provider.referralSuccessRate < 0.4) {
    const suspension = new Date();
    suspension.setDate(suspension.getDate() + config.referralSuspensionDays);
    provider.referralSuspendedUntil = suspension;
  }

  await provider.save({ session, validateBeforeSave: false });
  return provider;
};

export const markReferralHistoryStatus = async ({ userId, tokenId, status, metadata = {}, session }) => {
  await User.updateOne(
    { _id: userId, 'referralHistory.token': tokenId },
    {
      $set: {
        'referralHistory.$.status': status,
        'referralHistory.$.metadata': metadata,
      },
    },
    { session }
  );
};

export const applyReferralOnManualBooking = async ({ bookingId, referralTokenString, actorUserId, finalAmount }, session = null) => {
  if (!referralTokenString) return null;

  const token = await ReferralToken.findOne({ token: referralTokenString }).session(session);
  if (!token) {
    const error = new Error('Referral token not found');
    error.statusCode = 404;
    throw error;
  }

  if (token.status !== 'accepted') {
    const error = new Error('Referral token is not in accepted state');
    error.statusCode = 400;
    throw error;
  }

  if (token.booking && token.booking.toString() !== bookingId.toString()) {
    const error = new Error('Referral token already linked to another booking');
    error.statusCode = 409;
    throw error;
  }

  const booking = await Booking.findById(bookingId).session(session);
  if (!booking) {
    const error = new Error('Booking not found for referral application');
    error.statusCode = 404;
    throw error;
  }

  const commissionAmount = calculateCommissionAmount({
    baseAmount: finalAmount || booking.estimatedPrice,
    percent: token.approvedCommissionPercent,
    cap: token.maxCommissionCap,
  });

  booking.referralToken = token._id;
  booking.referralCommissionPercent = token.approvedCommissionPercent;
  booking.referralCommissionAmount = commissionAmount;
  booking.referralStatus = 'pending';
  await booking.save({ session, validateBeforeSave: false });

  token.booking = booking._id;
  token.commissionAmount = commissionAmount;
  await token.save({ session, validateBeforeSave: false });

  await createReferralTransaction({
    tokenId: token._id,
    bookingId: booking._id,
    providerId: token.provider,
    userId: token.user,
    commissionPercent: token.approvedCommissionPercent,
    commissionAmount,
    metadata: { appliedBy: actorUserId },
    session,
  });

  await markReferralHistoryStatus({
    userId: token.user,
    tokenId: token._id,
    status: 'accepted',
    metadata: { bookingId: booking._id },
    session,
  });

  return booking;
};

export const expireStaleTokens = async () => {
  const now = new Date();
  const tokens = await ReferralToken.find({ status: { $in: ['generated', 'shared'] }, expiresAt: { $lt: now } });
  if (!tokens.length) return 0;

  const bulk = tokens.map((token) => ({
    updateOne: {
      filter: { _id: token._id },
      update: {
        $set: { status: 'expired' },
        $push: {
          claimHistory: {
            action: 'expired',
            actorType: 'system',
            createdAt: now,
            description: 'Referral token expired',
          },
        },
      },
    },
  }));
  await ReferralToken.bulkWrite(bulk);
  return tokens.length;
};

export const settleReferralOnBookingCompletion = async ({ bookingId, finalAmount, session }) => {
  const booking = await Booking.findById(bookingId).session(session);
  if (!booking || !booking.referralToken) return null;

  const token = await ReferralToken.findById(booking.referralToken).session(session);
  if (!token) return null;

  const commissionAmount = calculateCommissionAmount({
    baseAmount: finalAmount,
    percent: token.approvedCommissionPercent,
    cap: token.maxCommissionCap,
  });

  booking.referralCommissionAmount = commissionAmount;
  booking.referralStatus = 'awarded';
  await booking.save({ session, validateBeforeSave: false });

  token.commissionAmount = commissionAmount;
  await token.save({ session, validateBeforeSave: false });

  await ReferralTransaction.updateOne(
    { token: token._id },
    {
      $set: {
        commissionAmount,
        status: 'awarded',
      },
    },
    { session }
  );

  const config = await getReferralConfig();
  await updateProviderReferralPerformance({
    providerId: token.provider,
    success: true,
    commissionAmount,
    config,
    session,
  });
  await User.findByIdAndUpdate(token.user, { $inc: { successfulReferrals: 1 } }, { session });
  await markReferralHistoryStatus({
    userId: token.user,
    tokenId: token._id,
    status: 'awarded',
    metadata: { commissionAmount },
    session,
  });
  return commissionAmount;
};
