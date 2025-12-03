import dotenv from 'dotenv';
import mongoose from 'mongoose';
import User from '../models/User.model.js';
import Provider from '../models/Provider.model.js';

dotenv.config();

const MONGO = process.env.MONGODB_URI;
if (!MONGO) {
  console.error('Missing MONGODB_URI in env');
  process.exit(1);
}

(async () => {
  try {
    await mongoose.connect(MONGO);
    console.log('Connected to MongoDB');

    console.log('Syncing User indexes...');
    await User.syncIndexes();
    console.log('User indexes synced');

    console.log('Syncing Provider indexes...');
    await Provider.syncIndexes();
    console.log('Provider indexes synced');
  } catch (err) {
    console.error('Sync indexes failed:', err);
  } finally {
    await mongoose.disconnect();
  }
})();
