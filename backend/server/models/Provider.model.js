import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const SERVICE_CATEGORIES = [
  'Electrician',
  'Plumber',
  'AC Repair',
  'Cleaner',
  'Carpenter',
  'Painter',
  'Home Cleaning',
  'Appliance Repair',
  'Other Services',
];

const providerSchema = new mongoose.Schema({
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
    unique: true,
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
    enum: ['provider'],
    default: 'provider',
  },
  // Provider business profile
  category: {
    type: String,
    enum: SERVICE_CATEGORIES,
    required: true,
  },
  categories: {
    type: [{
      type: String,
      enum: SERVICE_CATEGORIES,
    }],
    default: [],
  },
  shopName: {
    type: String,
  },
  address: {
    type: String,
  },
  specialization: {
    type: String,
  },
  badges: [{
    type: String,
  }],
  pinnedProviders: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Provider',
  }],
  // Metrics
  rating: {
    type: Number,
    default: 0,
    min: 0,
    max: 5,
  },
  completedJobs: {
    type: Number,
    default: 0,
  },
  referralCount: {
    type: Number,
    default: 0,
    min: 0,
  },
  referralEarnings: {
    type: Number,
    default: 0,
    min: 0,
  },
  referralTierMaxPercent: {
    type: Number,
    default: 10,
    min: 0,
    max: 100,
  },
  referralSuspendedUntil: {
    type: Date,
    default: null,
  },
  referralSentTodayCount: {
    type: Number,
    default: 0,
    min: 0,
  },
  referralSentTodayAt: {
    type: Date,
    default: null,
  },
  referralFailedAttempts: {
    type: Number,
    default: 0,
    min: 0,
  },
  referralSuccessRate: {
    type: Number,
    default: 1.0,
    min: 0,
    max: 1,
  },
  reputationScore: {
    type: Number,
    default: 0,
  },
  verified: {
    type: Boolean,
    default: false,
  },
  isBlocked: {
    type: Boolean,
    default: false,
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
  isAvailable: {
    type: Boolean,
    default: true,
  },
  referralPoints: {
    type: Number,
    default: 0,
  },
  estimatedPrice: {
    type: Number,
  },
  responseTime: {
    type: String,
  },
  profileImage: {
    type: String,
  },
  // Work gallery
  gallery: {
    type: [String],
    default: [],
  },
  galleryCaptions: {
    type: [String],
    default: [],
  },
  // Geolocation (for nearby searches)
  location: {
    type: {
      type: String,
      enum: ['Point'],
      default: 'Point',
    },
    coordinates: {
      type: [Number],
      default: [0, 0],
    },
  },
}, {
  timestamps: true,
});

providerSchema.index({ location: '2dsphere' });

providerSchema.pre('validate', function syncCategories(next) {
  if (!this.category && Array.isArray(this.categories) && this.categories.length > 0) {
    this.category = this.categories[0];
  }

  if (this.category && (!Array.isArray(this.categories) || this.categories.length === 0)) {
    this.categories = [this.category];
  }

  if (Array.isArray(this.categories)) {
    const cleaned = Array.from(new Set(this.categories.filter(Boolean)));
    if (!cleaned.length && this.category) {
      cleaned.push(this.category);
    }
    if (!cleaned.length) {
      return next(new Error('At least one service category is required'));
    }
    this.categories = cleaned;
    if (!this.category || this.category !== cleaned[0]) {
      this.category = cleaned[0];
    }
  }
  next();
});

// Hash password before saving
providerSchema.pre('save', async function(next) {
  if (!this.isModified('password')) {
    return next();
  }
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

// Method to compare password
providerSchema.methods.comparePassword = async function(candidatePassword) {
  return await bcrypt.compare(candidatePassword, this.password);
};

const Provider = mongoose.model('Provider', providerSchema);

export default Provider;
