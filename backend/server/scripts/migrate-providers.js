/*
  Migration: Move provider accounts from users collection to providers collection.
  - Reads users where role === 'provider' OR provider-like fields exist
  - Creates corresponding Provider docs (preserving hashed passwords without rehash)
  - Cleans user docs to user-only shape (sets role to 'user' and unsets provider fields)

  Usage:
    MONGODB_URI="..." node server/scripts/migrate-providers.js
*/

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

const providerFieldKeys = [
  'category',
  'shopName',
  'address',
  'rating',
  'completedJobs',
  'verified',
  'specialization',
  'badges',
  'referralPoints',
  'estimatedPrice',
  'responseTime',
  'profileImage',
  'location',
];

async function run() {
  try {
    await mongoose.connect(MONGO);
    console.log('Connected to MongoDB');

    // Fetch provider-like users (role may already be invalid after schema change, so detect by fields too)
    const candidates = await User.find({
      $or: [
        { role: 'provider' },
        { $or: providerFieldKeys.map((k) => ({ [k]: { $exists: true } })) },
      ],
    }).select('+password');

    console.log(`Found ${candidates.length} candidate user documents to migrate`);

    let migrated = 0;

    for (const u of candidates) {
      // Skip if a provider already exists with same email
      const existing = await Provider.findOne({ email: u.email }).select('_id');
      if (existing) {
        console.log(`Provider already exists for ${u.email}, skipping creation`);
      } else {
        // Build provider doc using raw collection insert to preserve hashed password as-is (avoid rehash in pre-save)
        const providerDoc = {
          name: u.name,
          email: u.email,
          phone: u.phone,
          password: u.password, // already hashed
          role: 'provider',
          category: u.category,
          shopName: u.shopName,
          address: u.address,
          specialization: u.specialization,
          badges: u.badges || [],
          rating: u.rating || 0,
          completedJobs: u.completedJobs || 0,
          verified: !!u.verified,
          referralPoints: u.referralPoints || 0,
          estimatedPrice: u.estimatedPrice,
          responseTime: u.responseTime,
          profileImage: u.profileImage,
          location: u.location,
          createdAt: u.createdAt || new Date(),
          updatedAt: new Date(),
        };
        await Provider.collection.insertOne(providerDoc);
        migrated += 1;
        console.log(`Created provider for ${u.email}`);
      }

      // Clean user doc to user-only fields and set role to 'user'
      const unset = providerFieldKeys.reduce((acc, k) => (acc[k] = "", acc), {});
      await User.updateOne(
        { _id: u._id },
        {
          $set: { role: 'user' },
          $unset: unset,
        }
      );
    }

    console.log(`Migration complete. Providers created: ${migrated}`);
  } catch (err) {
    console.error('Migration failed:', err);
  } finally {
    await mongoose.disconnect();
  }
}

run();
