const path = require('path');
const dotenv = require('dotenv');
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const Alumni = require('../models/Alumni');

const replaceHodInText = (text) => {
  if (typeof text !== 'string') return text;
  return text
    .replace(/LEVEL_3_HOD/g, 'Level-3 Head Officer')
    .replace(/\bHOD\b/gi, 'Head Officer');
};

/**
 * Idempotent cleanup that updates existing Alumni remarks containing "HOD"
 * to "Head Officer" in MongoDB.
 */
const migrateHodTextInRemarks = async () => {
  const docs = await Alumni.find({
    'adminRemarks.message': { $regex: /\bHOD\b|LEVEL_3_HOD/i }
  });

  let updatedDocs = 0;
  let updatedRemarks = 0;

  for (const doc of docs) {
    let changed = false;
    for (const rem of doc.adminRemarks || []) {
      if (typeof rem.message === 'string') {
        const nextMsg = replaceHodInText(rem.message);
        if (nextMsg !== rem.message) {
          rem.message = nextMsg;
          updatedRemarks++;
          changed = true;
        }
      }
    }
    if (changed) {
      await doc.save();
      updatedDocs++;
    }
  }

  return { scannedDocs: docs.length, updatedDocs, updatedRemarks };
};

const run = async () => {
  dotenv.config({ path: path.resolve(__dirname, '../.env') });
  const targetUri = process.env.MONGO_URI && process.env.MONGO_URI !== 'memory'
    ? process.env.MONGO_URI
    : 'mongodb://127.0.0.1:27017/alumni_db';

  try {
    await connectDB.connectPrimaryWithDnsFallback(targetUri);
    const stats = await migrateHodTextInRemarks();
    console.log('HOD -> Head Officer remark migration complete:', stats);
  } catch (error) {
    console.error('Migration failed:', error.message);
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

module.exports = { replaceHodInText, migrateHodTextInRemarks };
