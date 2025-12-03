import dotenv from 'dotenv';
import mongoose from 'mongoose';
import connectDB from '../config/db.js';
import User from '../models/User.model.js';
import Provider from '../models/Provider.model.js';

dotenv.config();

const users = [
  {
    name: 'Priya Kumar',
    email: 'priya@example.com',
    password: 'Password@123',
    phone: '9876543210',
  },
  {
    name: 'Rahul Sharma',
    email: 'rahul@example.com',
    password: 'Password@123',
    phone: '9876543211',
  },
];

const providers = [
  {
    name: 'Ravi',
    email: 'ravi@example.com',
    password: 'Password@123',
    phone: '9876543212',
    category: 'Plumber',
    shopName: 'Ravi Plumbing Services',
    address: '123 Main Street, Bangalore',
    specialization: 'Pipe leakage, bathroom fitting, water tank installation',
    badges: ['Fast Responder', 'Quality Work'],
    rating: 4.8,
    completedJobs: 25,
    verified: true,
    estimatedPrice: 500,
    responseTime: '15 mins',
    isAvailable: true,
  },
  {
    name: 'Anil',
    email: 'anil@example.com',
    password: 'Password@123',
    phone: '9876543213',
    category: 'Electrician',
    shopName: 'Anil Electrician',
    address: '456 Park Road, Bangalore',
    specialization: 'Wiring, switchboard repair, ceiling fan installation',
    badges: ['Verified', 'Top Rated'],
    rating: 4.7,
    completedJobs: 42,
    verified: true,
    estimatedPrice: 400,
    responseTime: '10 mins',
    isAvailable: true,
  },
];

async function seed() {
  try {
    await connectDB();

    console.log('🔄 Seeding users…');
    for (const u of users) {
      const exists = await User.findOne({ email: u.email });
      if (exists) {
        console.log(`• User exists: ${u.email}`);
      } else {
        await User.create(u); // pre-save hook will hash password
        console.log(`✓ User created: ${u.email}`);
      }
    }

    console.log('🔄 Seeding providers…');
    for (const p of providers) {
      const exists = await Provider.findOne({ email: p.email });
      if (exists) {
        console.log(`• Provider exists: ${p.email}`);
      } else {
        await Provider.create(p); // pre-save hook will hash password
        console.log(`✓ Provider created: ${p.email}`);
      }
    }

    console.log('\n✅ Seeding complete. You can log in with:');
    console.log('Users:');
    users.forEach((u) => console.log(`- ${u.email} / ${u.password}`));
    console.log('Providers:');
    providers.forEach((p) => console.log(`- ${p.email} / ${p.password}`));
  } catch (err) {
    console.error('❌ Seed failed:', err.message);
    process.exitCode = 1;
  } finally {
    await mongoose.connection.close();
    process.exit();
  }
}

seed();
