const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const morgan = require('morgan');
const path = require('path');

const errorHandler = require('./middleware/errorHandler');
const { apiLimiter } = require('./middleware/rateLimiter');

// Import Route Handlers
const authRoutes = require('./routes/authRoutes');
const userRoutes = require('./routes/userRoutes');
const stockRoutes = require('./routes/stockRoutes');
const watchlistRoutes = require('./routes/watchlistRoutes');
const enquiryRoutes = require('./routes/enquiryRoutes');
const contactRoutes = require('./routes/contactRoutes');
const newsRoutes = require('./routes/newsRoutes');
const reportRoutes = require('./routes/reportRoutes');
const fundRoutes = require('./routes/fundRoutes');
const tradeRoutes = require('./routes/tradeRoutes');
const adminRoutes = require('./routes/adminRoutes');

const app = express();

// Trust first proxy hop (Nginx, Cloudflare, Render, Railway) for accurate req.ip & rate limiting
app.set('trust proxy', 1);

// Security Headers with Helmet
app.use(helmet({
  contentSecurityPolicy: false, // Allows flexible integration in dev/preview
  crossOriginEmbedderPolicy: false
}));

// CORS Configuration (Web + Capacitor/WebView App origins; supports comma-separated CLIENT_URL)
const envOrigins = String(process.env.CLIENT_URL || 'http://localhost:5173')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

const allowedOrigins = [
  ...envOrigins,
  'http://localhost:3000',
  'http://127.0.0.1:5173',
  'http://localhost',
  'https://localhost',
  'capacitor://localhost',
  'ionic://localhost'
];

app.use(cors({
  origin: function (origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(new Error('Cross-Origin Request blocked by GrowSmart CORS Security Policy'));
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With']
}));

// Request parsers with size boundaries (25mb reserved exclusively for 5-step KYC registration docs; 5mb for avatar/QR)
const defaultJsonParser = express.json({ limit: '150kb' });
const imageUploadJsonParser = express.json({ limit: '5mb' });
const kycJsonParser = express.json({ limit: '25mb' });

app.use((req, res, next) => {
  if (
    req.originalUrl &&
    (req.originalUrl.startsWith('/api/auth/register') ||
      req.originalUrl.startsWith('/api/admin/kyc/register'))
  ) {
    return kycJsonParser(req, res, next);
  }
  if (
    req.originalUrl &&
    (req.originalUrl.startsWith('/api/users/profile/avatar') ||
      req.originalUrl.startsWith('/api/admin/funds/payment-config'))
  ) {
    return imageUploadJsonParser(req, res, next);
  }
  return defaultJsonParser(req, res, next);
});
app.use(express.urlencoded({ extended: true, limit: '25mb' }));
app.use(cookieParser());

// Request logging in development
if (process.env.NODE_ENV !== 'test') {
  app.use(morgan('dev'));
}

// Global API rate limit
app.use('/api', apiLimiter);

// Health Check Endpoint
app.get('/api/health', (req, res) => {
  res.status(200).json({
    status: 'HEALTHY',
    service: 'FINVEXA Market & Broker Enquiry Platform API',
    version: '1.0.0',
    mode: process.env.MARKET_DATA_PROVIDER || 'DEMO',
    timestamp: new Date().toISOString()
  });
});

// Mount Feature API Routes
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/stocks', stockRoutes);
app.use('/api/watchlist', watchlistRoutes);
app.use('/api/enquiries', enquiryRoutes);
app.use('/api/contact', contactRoutes);
app.use('/api/news', newsRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/funds', fundRoutes);
app.use('/api/trades', tradeRoutes);
app.use('/api/admin', adminRoutes);

// Catch-all 404 handler for unknown API routes
app.use('/api/*', (req, res) => {
  res.status(404).json({
    success: false,
    message: `API endpoint '${req.originalUrl}' not found on FINVEXA server.`
  });
});

// Centralized Error Handling Middleware
app.use(errorHandler);

module.exports = app;
