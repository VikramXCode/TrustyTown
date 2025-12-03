import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Name is required'],
    trim: true,
  },
  email: {
    type: String,
    required: [true, 'Email is required'],
    lowercase: true,
    trim: true,
  },
  password: {
    type: String,
    required: [true, 'Password is required'],
    minlength: 6,
    select: false,
  },
  phone: {
    type: String,
    required: [true, 'Phone number is required'],
  },
  role: {
    type: String,
    enum: ['user', 'admin', 'subadmin'],
    default: 'user',
  },
  profileImage: {
    type: String,
  },
  // User profile additional fields
  gender: {
    type: String,
    enum: ['Male', 'Female', 'Other', ''],
    default: '',
  },
  dateOfBirth: {
    type: Date,
  },
  addresses: [{
    label: {
      type: String,
      required: true,
      trim: true,
      maxlength: 50,
    },
    street: {
      type: String,
      required: true,
    },
    city: {
      type: String,
      required: true,
    },
    pincode: {
      type: String,
      required: true,
    },
    state: {
      type: String,
      required: true,
    },
    isPrimary: {
      type: Boolean,
      default: false,
    },
  }],
  referralTokens: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'ReferralToken',
  }],
  pinnedProviders: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Provider',
  }],
  successfulReferrals: {
    type: Number,
    default: 0,
    min: 0,
  },
  referralHistory: [
    {
      provider: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Provider',
      },
      token: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'ReferralToken',
      },
      status: {
        type: String,
        enum: ['generated', 'accepted', 'rejected', 'expired'],
        default: 'generated',
      },
      metadata: {
        type: mongoose.Schema.Types.Mixed,
        default: {},
      },
      createdAt: {
        type: Date,
        default: Date.now,
      },
    },
  ],
  // Account settings
  notificationPreferences: {
    email: {
      type: Boolean,
      default: true,
    },
    sms: {
      type: Boolean,
      default: true,
    },
    inApp: {
      type: Boolean,
      default: true,
    },
  },
  privacySettings: {
    showContactAfterBooking: {
      type: Boolean,
      default: true,
    },
    allowPromotionalMessages: {
      type: Boolean,
      default: true,
    },
  },
  language: {
    type: String,
    enum: ['English', 'Tamil', 'Hindi'],
    default: 'English',
  },
  // Payment preferences
  preferredPaymentMethod: {
    type: String,
    enum: ['Cash', 'UPI', 'Card'],
    default: 'Cash',
  },
  walletBalance: {
    type: Number,
    default: 0,
  },
  // Account metadata
  deviceInfo: {
    browser: String,
    os: String,
    lastLogin: Date,
  },
  accountStatus: {
    type: String,
    enum: ['active', 'deleted', 'suspended', 'banned'],
    default: 'active',
  },
  reportCount: {
    type: Number,
    default: 0,
  },
  isBanned: {
    type: Boolean,
    default: false,
  },
  bannedReason: {
    type: String,
  },
  bannedAt: {
    type: Date,
  },
  // roles array removed; users and providers are now separate collections
  emailVerified: {
    type: Boolean,
    default: false,
  },
  phoneVerified: {
    type: Boolean,
    default: false,
  },
  // location field removed from User; use addresses[] for user location context
}, {
  timestamps: true,
});

// Unique index on email for users collection
userSchema.index({ email: 1 }, { unique: true });

// Hash password before saving
userSchema.pre('save', async function(next) {
  if (!this.isModified('password')) {
    return next();
  }
  
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

// Method to compare password
userSchema.methods.comparePassword = async function(candidatePassword) {
  return await bcrypt.compare(candidatePassword, this.password);
};

const User = mongoose.model('User', userSchema);

export default User;
