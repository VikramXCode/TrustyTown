import jwt from 'jsonwebtoken';
import User from '../models/User.model.js';
import Provider from '../models/Provider.model.js';

export const protect = async (req, res, next) => {
  try {
    let token;

    // Check for token in Authorization header
    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
      token = req.headers.authorization.split(' ')[1];
    }

    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Not authorized to access this route',
      });
    }

    try {
      // Verify token
      const decoded = jwt.verify(token, process.env.JWT_SECRET);

      // Get account from token: try User, then Provider
      let account = await User.findById(decoded.id).select('-password');
      if (!account) {
        account = await Provider.findById(decoded.id).select('-password');
      }
      if (!account) {
        return res.status(401).json({ success: false, message: 'User not found' });
      }

      // Check if user is banned (only for Users, not Providers)
      if (account.isBanned && (account.role === 'user' || account.role === 'provider')) {
        const message = account.role === 'provider'
          ? 'Your provider account has been banned. Please contact support.'
          : 'Your account has been banned. Please contact support.';
        return res.status(403).json({ 
          success: false, 
          message,
          banned: true
        });
      }

      req.user = account;

      next();
    } catch (error) {
      return res.status(401).json({
        success: false,
        message: 'Not authorized to access this route',
      });
    }
  } catch (error) {
    next(error);
  }
};

// Middleware to authorize specific roles
export const authorize = (...roles) => {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `User role ${req.user.role} is not authorized to access this route`,
      });
    }
    next();
  };
};
