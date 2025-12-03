import express from 'express';
import User from '../models/User.model.js';
import Provider from '../models/Provider.model.js';
import jwt from 'jsonwebtoken';

const router = express.Router();

// Generate JWT Token
const generateToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET, {
    expiresIn: '30d',
  });
};

// @route   POST /api/auth/register
// @desc    Register a new user
// @access  Public
const normalizeCategories = (input, fallback) => {
  const seed =
    input !== undefined && input !== null
      ? input
      : fallback !== undefined && fallback !== null
        ? fallback
        : [];
  const list = Array.isArray(seed) ? seed : [seed];
  const cleaned = list
    .map((value) => (typeof value === 'string' ? value.trim() : ''))
    .filter((value) => value.length > 0);
  return Array.from(new Set(cleaned));
};

router.post('/register', async (req, res) => {
  try {
    const { name, email, password, phone, role, category, categories, shopName, address } = req.body;

    if (role === 'provider') {
      // Provider registration
      const exists = await Provider.findOne({ email });
      if (exists) {
        return res.status(400).json({ success: false, message: 'Provider with this email already exists' });
      }
      const normalizedCategories = normalizeCategories(categories, category);
      if (!normalizedCategories.length) {
        return res.status(400).json({ success: false, message: 'Select at least one service category' });
      }
      const provider = await Provider.create({
        name,
        email,
        password,
        phone,
        category: normalizedCategories[0],
        categories: normalizedCategories,
        shopName,
        address,
      });
      const token = generateToken(provider._id);
      return res.status(201).json({
        success: true,
        message: 'Provider registered successfully',
        data: {
          user: {
            id: provider._id,
            name: provider.name,
            email: provider.email,
            phone: provider.phone,
            role: provider.role,
            category: provider.category,
            categories: provider.categories,
            shopName: provider.shopName,
          },
          token,
        },
      });
    } else {
      // User registration
      const exists = await User.findOne({ email });
      if (exists) {
        // Check if banned
        if (exists.isBanned) {
          return res.status(403).json({ 
            success: false, 
            message: 'This email is banned and cannot create a new account. Please contact support.',
            banned: true
          });
        }
        return res.status(400).json({ success: false, message: 'User with this email already exists' });
      }
      const user = await User.create({ name, email, password, phone });
      const token = generateToken(user._id);
      return res.status(201).json({
        success: true,
        message: 'User registered successfully',
        data: {
          user: {
            id: user._id,
            name: user.name,
            email: user.email,
            phone: user.phone,
            role: user.role,
          },
          token,
        },
      });
    }
  } catch (error) {
    console.error('Register error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Server error',
    });
  }
});

// @route   POST /api/auth/login
// @desc    Login user
// @access  Public
router.post('/login', async (req, res) => {
  try {
    const { email, password, role } = req.body;

    // Validate input
    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Please provide email and password',
      });
    }

    let account = null;
    if (role === 'provider') {
      account = await Provider.findOne({ email }).select('+password');
    } else if (role === 'user' || !role) {
      account = await User.findOne({ email }).select('+password');
      if (!account && !role) {
        // If role not specified and not found in users, try provider for convenience
        account = await Provider.findOne({ email }).select('+password');
      }
    }

    if (!account) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

    const isPasswordMatch = await account.comparePassword(password);

    if (!isPasswordMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials',
      });
    }

    // Generate token
  const token = generateToken(account._id);

    res.status(200).json({
      success: true,
      message: 'Login successful',
      data: {
        user: {
          id: account._id,
          name: account.name,
          email: account.email,
          phone: account.phone,
          role: account.role,
          category: account.category,
          categories: Array.isArray(account.categories) && account.categories.length
            ? account.categories
            : account.category ? [account.category] : [],
          shopName: account.shopName,
          verified: account.verified,
          rating: account.rating,
          completedJobs: account.completedJobs,
        },
        token,
      },
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Server error',
    });
  }
});

// @route   POST /api/auth/check-accounts
// @desc    Check if user has both user and provider accounts
// @access  Public
router.post('/check-accounts', async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({
        success: false,
        message: 'Please provide email',
      });
    }

    // Check both collections for this email
    const [userAcc, providerAcc] = await Promise.all([
      User.findOne({ email }).select('_id'),
      Provider.findOne({ email }).select('_id'),
    ]);
    const hasUserAccount = !!userAcc;
    const hasProviderAccount = !!providerAcc;

    res.status(200).json({
      success: true,
      data: {
        hasUserAccount,
        hasProviderAccount,
        accountCount: (hasUserAccount ? 1 : 0) + (hasProviderAccount ? 1 : 0),
      },
    });
  } catch (error) {
    console.error('Check accounts error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Server error',
    });
  }
});

export default router;
