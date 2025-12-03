import mongoose from 'mongoose';

const referralTransactionSchema = new mongoose.Schema({
  token: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'ReferralToken',
    required: true,
    index: true,
  },
  booking: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Booking',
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
  commissionPercent: {
    type: Number,
    min: 0,
    max: 100,
  },
  commissionAmount: {
    type: Number,
    min: 0,
  },
  status: {
    type: String,
    enum: ['pending', 'awarded', 'cancelled', 'reversed'],
    default: 'pending',
    index: true,
  },
  notes: {
    type: String,
  },
  metadata: {
    type: mongoose.Schema.Types.Mixed,
    default: {},
  },
}, {
  timestamps: true,
});

referralTransactionSchema.index({ provider: 1, status: 1 });

const ReferralTransaction = mongoose.model('ReferralTransaction', referralTransactionSchema);

export default ReferralTransaction;
