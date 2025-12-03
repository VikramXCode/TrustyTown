import User from '../models/User.model.js';

const sanitizeUser = (doc) => {
  if (!doc) return null;
  if (typeof doc.toObject === 'function') {
    const obj = doc.toObject();
    delete obj.password;
    return obj;
  }
  const clone = { ...doc };
  delete clone.password;
  return clone;
};

export const listSubAdmins = async (req, res) => {
  try {
    const subAdmins = await User.find({ role: 'subadmin' })
      .select('-password')
      .sort({ createdAt: -1 });
    res.json({ success: true, data: subAdmins });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message || 'Failed to load sub admins' });
  }
};

export const createSubAdmin = async (req, res) => {
  try {
    const { name, email, phone, password } = req.body;

    if (!name || !email || !phone || !password) {
      return res.status(400).json({ success: false, message: 'Name, email, phone, and password are required' });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const existing = await User.findOne({ email: normalizedEmail });
    if (existing) {
      return res.status(409).json({ success: false, message: 'An account with this email already exists' });
    }

    const subAdmin = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      phone: phone.trim(),
      password,
      role: 'subadmin',
      accountStatus: 'active',
    });

    res.status(201).json({ success: true, message: 'Sub-admin created successfully', data: sanitizeUser(subAdmin) });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message || 'Failed to create sub admin' });
  }
};

export const updateSubAdminStatus = async (req, res) => {
  try {
    const { active } = req.body;
    if (typeof active !== 'boolean') {
      return res.status(400).json({ success: false, message: 'Active flag must be provided' });
    }

    const subAdmin = await User.findOneAndUpdate(
      { _id: req.params.id, role: 'subadmin' },
      { accountStatus: active ? 'active' : 'suspended' },
      { new: true },
    ).select('-password');

    if (!subAdmin) {
      return res.status(404).json({ success: false, message: 'Sub-admin not found' });
    }

    res.json({ success: true, message: 'Status updated', data: subAdmin });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message || 'Failed to update status' });
  }
};
