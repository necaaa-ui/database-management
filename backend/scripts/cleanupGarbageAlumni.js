const path = require('path');
const dotenv = require('dotenv');
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const Alumni = require('../models/Alumni');

const GARBAGE_ALUMNI_QUERY = {
  $or: [
    { name: 'Dataset Info' },
    { name: { $regex: /^dataset\s*info$/i } },
    { mobile: '0000000000' },
    { mobile: { $regex: /^0+$/ } }
  ]
};

/**
 * Deletes legacy placeholder Alumni rows created by previous fallback defaults
 * (e.g. name === "Dataset Info" or mobile === "0000000000").
 */
const cleanupGarbageRecords = async () => {
  const result = await Alumni.deleteMany(GARBAGE_ALUMNI_QUERY);
  return {
    deletedCount: result.deletedCount || 0
  };
};

const run = async () => {
  dotenv.config({ path: path.resolve(__dirname, '../.env') });
  const targetUri = process.env.MONGO_URI && process.env.MONGO_URI !== 'memory'
    ? process.env.MONGO_URI
    : 'mongodb://127.0.0.1:27017/alumni_db';

  try {
    await connectDB.connectPrimaryWithDnsFallback(targetUri);
    console.log('Connected to database for placeholder alumni cleanup.');

    const result = await cleanupGarbageRecords();
    console.log(`Cleanup complete. Removed ${result.deletedCount} placeholder alumni record(s).`);
  } catch (error) {
    console.error('Cleanup failed:', error.message);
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

module.exports = { GARBAGE_ALUMNI_QUERY, cleanupGarbageRecords };
