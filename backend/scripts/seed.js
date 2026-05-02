// backend/scripts/seed.js
// Run once to create initial admin and sample users

import 'dotenv/config';
import mongoose from 'mongoose';
import User from '../models/User.js';
import connectDB from '../config/database.js';

const seed = async () => {
  await connectDB();
  console.log('🌱 Seeding database...\n');

  // Clear existing users (optional - comment out in production)
  // await User.deleteMany({});

  const users = [
    {
      name: 'Admin User',
      email: 'admin@postsales.com',
      password: 'Admin@123',
      role: 'admin',
      employeeCode: 'ADMIN001',
      phone: '+91 98765 00000',
    },
    {
      name: 'Rahul Gupta',
      email: 'rahul@postsales.com',
      password: 'Tech@123',
      role: 'technician',
      employeeCode: 'EMP001',
      phone: '+91 98765 10001',
    },
    {
      name: 'Priya Sharma',
      email: 'priya@postsales.com',
      password: 'Tech@123',
      role: 'technician',
      employeeCode: 'EMP002',
      phone: '+91 98765 10002',
    },
    {
      name: 'Amit Singh',
      email: 'amit@postsales.com',
      password: 'Tech@123',
      role: 'technician',
      employeeCode: 'EMP003',
    },
  ];

  for (const userData of users) {
    const exists = await User.findOne({ email: userData.email });
    if (exists) {
      console.log(`⏭️  Skipped (already exists): ${userData.email}`);
      continue;
    }
    await User.create(userData);
    console.log(`✅ Created: ${userData.name} (${userData.role}) — ${userData.email}`);
  }

  console.log('\n🎉 Seed complete!');
  console.log('\n📋 Login credentials:');
  console.log('  Admin:       admin@postsales.com   / Admin@123');
  console.log('  Technician:  rahul@postsales.com   / Tech@123');
  console.log('\n⚠️  Change all passwords after first login!\n');

  await mongoose.connection.close();
  process.exit(0);
};

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
