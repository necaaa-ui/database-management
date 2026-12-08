const dns = require('dns');
const mongoose = require('mongoose');

let mongoServer;
let listenersAttached = false;

const MONGOOSE_CONNECT_OPTIONS = {
  serverSelectionTimeoutMS: 15000,
  connectTimeoutMS: 15000,
  socketTimeoutMS: 45000,
  maxPoolSize: 20
};

const resolveConfiguredMongoUri = () => {
  return (
    process.env.MONGO_URI ||
    process.env.MONGODB_URI ||
    process.env.DATABASE_URL ||
    ''
  ).trim();
};

const attachConnectionListeners = () => {
  if (listenersAttached) return;
  listenersAttached = true;

  mongoose.connection.on('error', (err) => {
    console.error('MongoDB connection error:', err.message);
  });

  mongoose.connection.on('disconnected', () => {
    console.warn('MongoDB disconnected. Waiting for automatic reconnect...');
  });

  mongoose.connection.on('reconnected', () => {
    console.log('MongoDB reconnected.');
  });
};

const connectPrimaryWithDnsFallback = async (uri) => {
  try {
    return await mongoose.connect(uri, MONGOOSE_CONNECT_OPTIONS);
  } catch (err) {
    // Windows / Node c-ares DNS resolvers often fail SRV lookups with querySrv ECONNREFUSED
    if (uri.startsWith('mongodb+srv://') && /querySrv|ECONNREFUSED|ENOTFOUND/i.test(err.message)) {
      console.log(`Primary DNS SRV lookup failed (${err.message}). Retrying with public DNS (8.8.8.8, 1.1.1.1)...`);
      const originalServers = dns.getServers();
      try {
        dns.setServers(['8.8.8.8', '1.1.1.1']);
        return await mongoose.connect(uri, MONGOOSE_CONNECT_OPTIONS);
      } catch (retryErr) {
        try {
          dns.setServers(originalServers);
        } catch (_) {
          // Ignore restore errors
        }
        throw retryErr;
      }
    }
    throw err;
  }
};

const connectWithRetry = async (uri, maxAttempts = 3) => {
  let lastErr;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await connectPrimaryWithDnsFallback(uri);
    } catch (err) {
      lastErr = err;
      if (attempt < maxAttempts) {
        const delayMs = attempt * 2000;
        console.warn(`MongoDB connect attempt ${attempt}/${maxAttempts} failed (${err.message}). Retrying in ${delayMs}ms...`);
        await new Promise((resolve) => setTimeout(resolve, delayMs));
      }
    }
  }
  throw lastErr;
};

const connectDB = async () => {
  const configuredUri = resolveConfiguredMongoUri();
  const isProduction = process.env.NODE_ENV === 'production';
  const localFallbackUri = 'mongodb://127.0.0.1:27017/alumni_db';

  // 1. Explicit database URI configured (standard production & Atlas path)
  if (configuredUri && configuredUri !== 'memory') {
    const conn = await connectWithRetry(configuredUri, isProduction ? 3 : 2);
    attachConnectionListeners();
    console.log(`MongoDB Connected (Primary URI): ${conn.connection.host}`);
    return conn;
  }

  // In production, never silently fall back to an ephemeral in-memory database
  if (isProduction) {
    throw new Error('MONGO_URI (or MONGODB_URI / DATABASE_URL) must be set in production.');
  }

  // 2. Local development fallback when no explicit MONGO_URI is set
  if (configuredUri !== 'memory') {
    try {
      const conn = await mongoose.connect(localFallbackUri, { serverSelectionTimeoutMS: 5000 });
      attachConnectionListeners();
      console.log(`MongoDB Connected (Local Daemon): ${conn.connection.host}`);
      return conn;
    } catch (localErr) {
      console.log(`Local MongoDB daemon unavailable (${localErr.message}).`);
    }
  }

  // 3. Opt-in or dev-only MongoMemoryServer fallback (never seeded automatically)
  const { MongoMemoryServer } = require('mongodb-memory-server');
  mongoServer = await MongoMemoryServer.create({
    instance: {
      launchTimeout: 30000
    }
  });
  const memoryUri = mongoServer.getUri();
  const conn = await mongoose.connect(memoryUri);
  attachConnectionListeners();
  console.log(`InMemory MongoMemoryServer started & connected: ${memoryUri}`);
  return conn;
};

connectDB.connectPrimaryWithDnsFallback = connectPrimaryWithDnsFallback;
connectDB.resolveConfiguredMongoUri = resolveConfiguredMongoUri;

module.exports = connectDB;
