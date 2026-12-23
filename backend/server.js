const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const path = require('path');
const dotenv = require('dotenv');
const mongoose = require('mongoose');
const connectDB = require('./config/db');

// Load env vars relative to backend directory (safe across any PM2/Docker cwd)
dotenv.config({ path: path.resolve(__dirname, '.env') });

const app = express();

// Trust reverse proxy (Nginx / Cloudflare) so req.secure and X-Forwarded-* work reliably
app.set('trust proxy', 1);

// Build CORS allowlist supporting local dev & deployed institutional domains
const normalizeOrigin = (val) => {
  if (!val) return '';
  try {
    return new URL(val).origin;
  } catch (_) {
    return String(val).replace(/\/+$/, '');
  }
};

const envOrigins = (process.env.CORS_ORIGINS || '')
  .split(',')
  .map((o) => normalizeOrigin(o.trim()))
  .filter(Boolean);

const allowedOrigins = new Set(
  [
    'http://localhost:3000',
    'http://localhost:5173',
    'http://127.0.0.1:3000',
    'http://127.0.0.1:5173',
    'https://necalumni.nec.edu.in',
    normalizeOrigin(process.env.FRONTEND_URL),
    ...envOrigins
  ].filter(Boolean)
);

app.use(cors({
  origin: (origin, callback) => {
    // Allow requests without Origin header (server-to-server, curl, health probes) or allowlisted origins
    if (!origin || allowedOrigins.has(normalizeOrigin(origin))) {
      return callback(null, true);
    }
    return callback(new Error(`Origin ${origin} not allowed by CORS`));
  },
  credentials: true
}));

// Express Body & Cookie Parsers
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(cookieParser());

// Route Files
const authRoutes = require('./routes/authRoutes');
const alumniRoutes = require('./routes/alumniRoutes');
const staffRoutes = require('./routes/staffRoutes');
const officerRoutes = require('./routes/officerRoutes');
const adminRoutes = require('./routes/adminRoutes');
const analyticsRoutes = require('./routes/analyticsRoutes');
const ssoRoutes = require('./sso/routes/dashboard');
const chamberRoutes = require('./single-sign-on/routes/chamber.routes');

// Mount Routes (supports both root /api and /database-management/api subpath deployments)
const mountApiRoutes = (prefix) => {
  app.use(`${prefix}/auth`, authRoutes);
  app.use(`${prefix}`, authRoutes);
  app.use(`${prefix}/alumni`, alumniRoutes);
  app.use(`${prefix}/student`, alumniRoutes);
  app.use(`${prefix}/staff`, staffRoutes);
  app.use(`${prefix}/officer`, officerRoutes);
  app.use(`${prefix}/back-officer`, officerRoutes);
  app.use(`${prefix}/admin`, adminRoutes);
  app.use(`${prefix}/users`, adminRoutes);
  app.use(`${prefix}/analytics`, analyticsRoutes);
  app.use(`${prefix}/dashboard`, ssoRoutes);
  app.use(`${prefix}/chamber`, chamberRoutes);
};

mountApiRoutes('/api');
mountApiRoutes('/dbms');
mountApiRoutes('/database-management/api');
app.use('/auth', authRoutes);
app.use('/chamber', chamberRoutes);
app.use('/database-management/chamber', chamberRoutes);
app.use('/alumnimain/api/dashboard', ssoRoutes);

// Health Check Endpoint (supports root /api and subpath deployments)
const healthHandler = (req, res) => {
  const readyState = mongoose.connection.readyState;
  res.status(readyState === 1 ? 200 : 503).json({
    status: readyState === 1 ? 'online' : 'degraded',
    dbConnected: readyState === 1,
    dbReadyState: readyState,
    dbName: mongoose.connection.name || null,
    system: 'Institutional Alumni CRM & Multi-Tier Verification API',
    timestamp: new Date()
  });
};

app.get('/api/health', healthHandler);
app.get('/dbms/health', healthHandler);
app.get('/database-management/api/health', healthHandler);
app.get('/alumnimain/api/health', healthHandler);

// Serve frontend static build if available (Production setup)
const frontendDist = path.join(__dirname, '../frontend/dist');
app.use('/database-management', express.static(frontendDist));
app.use(express.static(frontendDist));

app.get('*', (req, res, next) => {
  if (
    req.url.startsWith('/api/') ||
    req.url.startsWith('/dbms/') ||
    req.url.startsWith('/database-management/api/') ||
    req.url.startsWith('/alumnimain/api/')
  ) {
    return next();
  }
  res.sendFile(path.join(frontendDist, 'index.html'), (err) => {
    if (err) {
      res.status(200).send('API Server active. Frontend app loading or dev server running separately.');
    }
  });
});

// Global Centralized Error Handling Middleware
app.use((err, req, res, next) => {
  console.error('Unhandled Global Server Error:', err);
  res.status(err.status || 500).json({
    success: false,
    message: err.message || 'Internal Server Error',
    error: process.env.NODE_ENV === 'development' ? err : undefined
  });
});

const PORT = process.env.PORT || 5000;

// Connect DB and Start Server (no automatic default data seeding)
module.exports = app;
if (require.main === module) connectDB()
  .then(() => {
    console.log('===== DATABASE DIAGNOSTIC =====');
    console.log('Database:', mongoose.connection.name);
    console.log('Host:', mongoose.connection.host);
    console.log('Ready State:', mongoose.connection.readyState);
    console.log('================================');

    app.listen(PORT, () => {
      console.log(`===========================================================`);
      console.log(`🚀 Alumni CRM API Server running on port ${PORT}`);
      console.log(`👉 API Base: http://localhost:${PORT}/api`);
      console.log(`===========================================================`);
    });
  })
  .catch((err) => {
    console.error('❌ Failed to connect to MongoDB on startup:', err.message);
    process.exit(1);
  });
