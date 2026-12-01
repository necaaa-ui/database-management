const dns = require('dns');
const mongoose = require('mongoose');

let mongoServer;

const connectPrimaryWithDnsFallback = async (uri) => {
  try {
    return await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 });
  } catch (err) {
    // Windows / Node c-ares DNS resolvers often fail SRV lookups with querySrv ECONNREFUSED
    if (uri.startsWith('mongodb+srv://') && /querySrv|ECONNREFUSED|ENOTFOUND/i.test(err.message)) {
      console.log(`Primary DNS SRV lookup failed (${err.message}). Retrying with public DNS (8.8.8.8, 1.1.1.1)...`);
      dns.setServers(['8.8.8.8', '1.1.1.1']);
      return await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 });
    }
    throw err;
  }
};

const connectDB = async () => {
  const localFallbackUri = 'mongodb://127.0.0.1:27017/alumni_db';

  // 1. If explicit MONGO_URI provided and not 'memory', attempt connection
  if (process.env.MONGO_URI && process.env.MONGO_URI !== 'memory') {
    try {
      const conn = await connectPrimaryWithDnsFallback(process.env.MONGO_URI);
      console.log(`MongoDB Connected (Primary URI): ${conn.connection.host}`);
      return conn;
    } catch (err) {
      console.log(`Primary MONGO_URI failed (${err.message}). Attempting MongoMemoryServer fallback...`);
    }
  }

  // 2. Attempt MongoMemoryServer for zero-config execution
  try {
    const { MongoMemoryServer } = require('mongodb-memory-server');
    mongoServer = await MongoMemoryServer.create({
      instance: {
        launchTimeout: 30000
      }
    });
    const memoryUri = mongoServer.getUri();
    const conn = await mongoose.connect(memoryUri);
    console.log(`InMemory MongoMemoryServer started & connected: ${memoryUri}`);
    return conn;
  } catch (memErr) {
    console.log(`MongoMemoryServer initialization note (${memErr.message}).`);
    console.log(`Falling back to local MongoDB daemon URI: ${localFallbackUri}`);

    // 3. Fallback to standard local MongoDB URI
    try {
      const conn = await mongoose.connect(localFallbackUri, { serverSelectionTimeoutMS: 5000 });
      console.log(`MongoDB Connected (Local Daemon): ${conn.connection.host}`);
      return conn;
    } catch (localErr) {
      console.error(`Unable to establish MongoDB connection: ${localErr.message}`);
      console.log('Hint: Ensure MongoDB is running locally or specify MONGO_URI in backend/.env file.');
      process.exit(1);
    }
  }
};

connectDB.connectPrimaryWithDnsFallback = connectPrimaryWithDnsFallback;

module.exports = connectDB;
