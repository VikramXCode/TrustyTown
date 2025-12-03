import mongoose from 'mongoose';

const claimHistorySchema = new mongoose.Schema({
  action: {
    type: String,
    enum: ['generated', 'shared', 'accepted', 'rejected', 'expired', 'cancelled'],
    required: true,
  },
  actorType: {
    type: String,
    enum: ['provider', 'user', 'admin', 'system'],
    default: 'system',
  },
  actor: {
    type: mongoose.Schema.Types.ObjectId,
  },
  description: {
    type: String,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
}, { _id: false });

const referralTokenSchema = new mongoose.Schema({
  token: {
    type: String,
    required: true,
    unique: true,
    index: true,
  },
  provider: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Provider',
    required: true,
    index: true,
  },
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true,
  },
  booking: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Booking',
  },
  status: {
    type: String,
    enum: ['generated', 'shared', 'accepted', 'rejected', 'expired', 'cancelled'],
    default: 'generated',
    index: true,
  },
  expiresAt: {
    type: Date,
    required: true,
    index: { expires: 0 },
  },
  requestedCommissionPercent: {
    type: Number,
    min: 0,
    max: 100,
  },
  approvedCommissionPercent: {
    type: Number,
    min: 0,
    max: 100,
  },
  commissionAmount: {
    type: Number,
    min: 0,
  },
  maxCommissionCap: {
    type: Number,
    min: 0,
  },
  metadata: {
    type: mongoose.Schema.Types.Mixed,
    default: {},
  },
  claimHistory: {
    type: [claimHistorySchema],
    default: [],
  },
}, {
  timestamps: true,
});

referralTokenSchema.index({ provider: 1, status: 1 });
referralTokenSchema.index({ user: 1, status: 1 });

const ReferralToken = mongoose.model('ReferralToken', referralTokenSchema);

export default ReferralToken;
