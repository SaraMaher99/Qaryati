require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const { randomUUID } = require('crypto');

const { apiLimiter, loginLimiter } = require('./middlewares/rateLimit');

const villageRoutes = require('./modules/villages/village.routes');
const authRoutes = require('./modules/auth/auth.routes');

const app = express();
const PORT = process.env.PORT || 8000;

// Security and request parsing
app.use(helmet());

const allowedOrigins = (process.env.CORS_ORIGINS || '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }

    const error = new Error('Origin not allowed by CORS');
    error.statusCode = 403;
    return callback(error);
  }
}));

app.use(express.json());

// Request tracing
app.use((req, res, next) => {
  req.requestId = randomUUID();
  res.setHeader('X-Request-ID', req.requestId);
  next();
});

// Structured HTTP logging
app.use(morgan((tokens, req, res) => {
  const status = res.statusCode;

  const level =
    status >= 500 ? 'ERROR' :
    status >= 400 ? 'WARN' : 'INFO';

  const duration = tokens['response-time'](req, res);

  return [
    `[${level}]`,
    `requestId=${req.requestId}`,
    `method=${req.method}`,
    `path=${req.path}`,
    `status=${status}`,
    `durationMs=${duration || '0'}`
  ].join(' ');
}));

// Basic routes
app.get('/', (req, res) => {
  res.json({
    message: 'Qaryati شغال Node!'
  });
});

app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    version: 'v1'
  });
});

// General API Rate Limiting
app.use('/api/v1', apiLimiter);

// Login Rate Limiting
app.post('/api/v1/auth/login', loginLimiter);

// API routes
app.use('/api/v1/villages', villageRoutes);
app.use('/api/v1/auth', authRoutes);

// Unknown routes
app.use((req, res) => {
  return res.status(404).json({
    success: false,
    message: 'Route not found'
  });
});

// Global error handler
app.use((err, req, res, next) => {
  const rawStatus = err.statusCode || err.status || 500;

  const status =
    Number.isInteger(rawStatus) &&
    rawStatus >= 400 &&
    rawStatus <= 599
      ? rawStatus
      : 500;

  if (status >= 500) {
    console.error(
      `[ERROR] requestId=${req.requestId} errorType=${err.name || 'Error'}`
    );
  }

  return res.status(status).json({
    success: false,
    message: status >= 500
      ? 'Internal Server Error'
      : (err.message || 'Request failed'),
    ...(status < 500 && err.errors
      ? { errors: err.errors }
      : {})
  });
});

module.exports = app;

// Start the server only when this file is run directly,
// so tests can import the app without opening a port.
if (require.main === module) {
  app.listen(PORT, () => {
    console.info(`[INFO] Server running on port ${PORT}`);
  });
}