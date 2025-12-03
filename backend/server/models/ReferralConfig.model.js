import mongoose from 'mongoose';

const tierSchema = new mongoose.Schema({
  tier1Min: { type: Number, default: 0 },
  tier2Min: { type: Number, default: 11 },
  tier3Min: { type: Number, default: 31 },
  tier1Max: { type: Number, default: 10 },
  tier2Max: { type: Number, default: 15 },
  tier3Max: { type: Number, default: 20 },
}, { _id: false });

const referralConfigSchema = new mongoose.Schema({
  totalReferralLimit: { type: Number, default: 100 },
  pendingBookingLimit: { type: Number, default: 5 },
  perDayReferralLimit: { type: Number, default: 10 },
  referralExpiryHours: { type: Number, default: 48 },
  referralCooldownHours: { type: Number, default: 6 },
  referralSuspensionDays: { type: Number, default: 3 },
  pinnedProvidersLimit: { type: Number, default: 10 },
  tierThresholds: {
    type: tierSchema,
    default: () => ({}),
  },
  updatedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Admin',
  },
}, {
  timestamps: true,
});

const ReferralConfig = mongoose.model('ReferralConfig', referralConfigSchema);

export default ReferralConfig;
