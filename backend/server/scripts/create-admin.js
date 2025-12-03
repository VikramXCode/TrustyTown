import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';
import User from '../models/User.model.js';
import connectDB from '../config/db.js';

dotenv.config();

const email = 'vikram@gmail.com';
const plainPassword = '123456';
const name = 'Admin';
const phone = '0000000000';

async function run() {
  try {
    // Default to trusty-town DB if MONGODB_URI not provided
    if (!process.env.MONGODB_URI) {
      process.env.MONGODB_URI = 'mongodb://localhost:27017/trusty-town';
      console.log('ℹ️ MONGODB_URI not set, defaulting to mongodb://localhost:27017/trusty-town');
    }
    await connectDB();

  // Include password field when fetching existing admin (select: false by default)
  let admin = await User.findOne({ email }).select('+password');
    if (admin) {
      if (admin.role !== 'admin') {
        admin.role = 'admin';
      }
      if (plainPassword) {
        // If current stored password doesn't match desired, set plain and let pre-save hash once
        const matches = await bcrypt.compare(plainPassword, admin.password);
        if (!matches) {
          admin.password = plainPassword;
        }
      }
      admin.name = name;
      admin.phone = phone;
      await admin.save();
      console.log(`✅ Updated existing admin user: ${email}`);
    } else {
      admin = await User.create({
        name,
        email,
        password: plainPassword, // pre-save hook will hash it once
        phone,
        role: 'admin',
      });
      console.log(`✅ Created new admin user: ${email}`);
    }

    console.log('🎯 Admin ID:', admin._id.toString());
    process.exit(0);
  } catch (e) {
    console.error('❌ Failed to create/update admin:', e.message || e);
    process.exit(1);
  }
}

run();