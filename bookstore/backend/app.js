const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const cookieParser = require('cookie-parser');
const mongoSanitize = require('express-mongo-sanitize');
const rateLimit = require('express-rate-limit');

const { notFound, errorHandler } = require('./middleware/errorHandler');

const app = express();

// ---------- Security & parsing middleware ----------
app.use(helmet());
app.use(
  cors({
    origin: process.env.CLIENT_URL || 'http://localhost:3000',
    credentials: true,
  })
);
app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: true, limit: '10kb' }));
app.use(cookieParser());
app.use(mongoSanitize());

if (process.env.NODE_ENV !== 'production') {
  app.use(morgan('dev'));
}

// Global rate limiter (protects against brute force / abuse)
const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many requests, please try again later.' },
});
app.use('/api', globalLimiter);

// Static file serving for uploaded book covers/avatars
app.use('/uploads', express.static('uploads'));

// ---------- Health check ----------
app.get('/api/health', (req, res) => {
  res.status(200).json({ success: true, message: 'BookStore API is running', timestamp: new Date().toISOString() });
});

// ---------- API Routes ----------
// NOTE: Route modules below are wired incrementally in later phases.
// Each require is wrapped so Phase 1 boots even before those files exist.
const mount = (path, modulePath) => {
  try {
    app.use(path, require(modulePath));
  } catch (err) {
    console.warn(`[app.js] Skipping ${path} - module not implemented yet (${modulePath})`);
  }
};

mount('/api/auth', './routes/authRoutes');
mount('/api/users', './routes/userRoutes');
mount('/api/books', './routes/bookRoutes');
mount('/api/cart', './routes/cartRoutes');
mount('/api/orders', './routes/orderRoutes');
mount('/api/reviews', './routes/reviewRoutes');
mount('/api/admin', './routes/adminRoutes');

// ---------- Error handling (must be last) ----------
app.use(notFound);
app.use(errorHandler);

module.exports = app;
