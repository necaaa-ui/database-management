const path = require('path');
const dotenv = require('dotenv');
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const User = require('../models/User');
const { hashPassword, isBcryptHash } = require('../utils/password');

dotenv.config({ path: path.resolve(__dirname, '../.env') });

/**
 * Idempotent migration that scans all users and hashes any plaintext passwords
 * using bcryptjs (12 salt rounds). Already-hashed ($2a$/$2b$/$2y$) and
 * passwordless (Google OAuth / SSO) accounts are skipped safely.
 */
const migrateExistingPasswords = async () => {
  const users = await User.find({}).select('+password').lean();
  const stats = {
    totalScanned: users.length,
    migratedCount: 0,
    skippedAlreadyHashed: 0,
    skippedNoPassword: 0
  };

  for (const user of users) {
    if (typeof user.password !== 'string' || user.password.length === 0) {
      stats.skippedNoPassword++;
      continue;
    }

    if (isBcryptHash(user.password)) {
      stats.skippedAlreadyHashed++;
      continue;
    }

    const hashedPassword = await hashPassword(user.password);
    await User.updateOne(
      { _id: user._id },
      { $set: { password: hashedPassword } }
    );
    stats.migratedCount++;
  }

  return stats;
};

const run = async () => {
  const targetUri = process.env.MONGO_URI && process.env.MONGO_URI !== 'memory'
    ? process.env.MONGO_URI
    : 'mongodb://127.0.0.1:27017/alumni_db';

  try {
    await connectDB.connectPrimaryWithDnsFallback(targetUri);
    console.log('Connected to database for password migration.');

    const stats = await migrateExistingPasswords();
    console.log('Password migration summary:', stats);
  } catch (error) {
    console.error('Password migration failed:', error.message);
    process.exitCode = 1;
  } finally {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
  }
};

if (require.main === module) {
  run();
}

module.exports = { migrateExistingPasswords };
