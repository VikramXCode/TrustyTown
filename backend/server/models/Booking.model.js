import mongoose from 'mongoose';

const bookingSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  provider: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Provider',
    required: true,
  },
  serviceType: {
    type: String,
    required: true,
    enum: [
      'Electrician',
      'Plumber',
      'AC Repair',
      'Cleaner',
      'Carpenter',
      'Painter',
      'Home Cleaning',
      'Appliance Repair',
      'Other Services',
    ],
  },
  scheduledTime: {
    type: Date,
    required: true,
  },
  // Actual duration confirmed by provider at confirmation time
  durationMinutes: {
    type: Number,
  },
  confirmedAt: {
    type: Date,
  },
  estimatedPrice: {
    type: Number,
    required: true,
  },
  finalPrice: {
    type: Number,
  },
  // Work details added by provider during/after work
  workDetails: {
    description: {
      type: String,
    },
    itemsUsed: [{
      name: {
        type: String,
      },
      cost: {
        type: Number,
      },
    }],
    images: [{
      type: String, // URLs to uploaded images
    }],
    laborCost: {
      type: Number,
    },
    totalCost: {
      type: Number,
    },
    startedAt: {
      type: Date,
    },
    completedAt: {
      type: Date,
    },
  },
  status: {
    type: String,
    enum: ['pending', 'confirmed', 'working', 'completed', 'declined', 'cancelled'],
    default: 'pending',
  },
  address: {
    type: String,
    required: true,
  },
  notes: {
    type: String,
  },
  referredBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
  },
  referralToken: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'ReferralToken',
  },
  referralCommissionPercent: {
    type: Number,
    min: 0,
  },
  referralCommissionAmount: {
    type: Number,
    min: 0,
  },
  referralStatus: {
    type: String,
    enum: ['pending', 'awarded', 'rejected', 'expired', null],
    default: null,
  },
  rating: {
    type: Number,
    min: 1,
    max: 5,
  },
  review: {
    type: String,
  },
  completedAt: {
    type: Date,
  },
  cancellationReason: {
    type: String,
    enum: [
      'Provider not responding',
      'Provider cancelled',
      'Provider quality concerns',
      'Found another provider',
      'Changed my mind',
      'Schedule conflict',
      'Price too high',
      'Emergency/Personal reasons',
      'Other'
    ],
  },
  cancelledBy: {
    type: String,
    enum: ['user', 'provider'],
  },
  hiddenFromProvider: {
    type: Boolean,
    default: false,
  },
  reschedule: {
    status: {
      type: String,
      enum: ['pending', 'accepted', 'declined', 'cancelled'],
    },
    requestedBy: {
      type: String,
      enum: ['user', 'provider'],
    },
    proposedTime: {
      type: Date,
    },
    reason: {
      type: String,
      trim: true,
      maxlength: 500,
    },
    requestedAt: {
      type: Date,
    },
    respondedAt: {
      type: Date,
    },
    responseBy: {
      type: String,
      enum: ['user', 'provider', 'system'],
    },
    responseNote: {
      type: String,
      trim: true,
      maxlength: 500,
    },
    referral: {
      provider: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Provider',
      },
      providerName: {
        type: String,
        trim: true,
      },
      providerShopName: {
        type: String,
        trim: true,
      },
      providerCategory: {
        type: String,
        trim: true,
      },
      providerRating: {
        type: Number,
        min: 0,
        max: 5,
      },
      commissionPercent: {
        type: Number,
        min: 0,
        max: 100,
      },
      isPinned: {
        type: Boolean,
        default: false,
      },
    },
  },
  rescheduleHistory: {
    type: [
      {
      requestedBy: {
        type: String,
        enum: ['user', 'provider'],
      },
      responseBy: {
        type: String,
        enum: ['user', 'provider', 'system'],
      },
      from: {
        type: Date,
      },
      to: {
        type: Date,
      },
      reason: {
        type: String,
        trim: true,
        maxlength: 500,
      },
      status: {
        type: String,
        enum: ['pending', 'accepted', 'declined', 'cancelled', 'applied'],
      },
      requestedAt: {
        type: Date,
      },
      respondedAt: {
        type: Date,
      },
      responseNote: {
        type: String,
        trim: true,
        maxlength: 500,
      },
      referral: {
        provider: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'Provider',
        },
        providerName: {
          type: String,
          trim: true,
        },
        providerShopName: {
          type: String,
          trim: true,
        },
        providerCategory: {
          type: String,
          trim: true,
        },
        providerRating: {
          type: Number,
          min: 0,
          max: 5,
        },
        commissionPercent: {
          type: Number,
          min: 0,
          max: 100,
        },
        isPinned: {
          type: Boolean,
          default: false,
        },
      },
      },
    ],
    default: [],
  },
}, {
  timestamps: true,
});

// Index for faster queries
bookingSchema.index({ user: 1, createdAt: -1 });
bookingSchema.index({ provider: 1, createdAt: -1 });
bookingSchema.index({ status: 1 });

const Booking = mongoose.model('Booking', bookingSchema);

export default Booking;
