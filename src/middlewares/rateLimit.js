const { rateLimit } = require('express-rate-limit');

const DEFAULT_API_LIMIT = 100;

// In production the limit is fixed at 100 requests per 15 minutes.
// In other environments it can be changed with API_RATE_LIMIT
// (for example for load tests). Invalid values fall back to the default.
function getApiLimit() {
  if (process.env.NODE_ENV === 'production') {
    return DEFAULT_API_LIMIT;
  }

  const configured = Number.parseInt(process.env.API_RATE_LIMIT, 10);

  return Number.isInteger(configured) && configured > 0
    ? configured
    : DEFAULT_API_LIMIT;
}

// General API rate limiter
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: getApiLimit(),
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many requests. Please try again later.'
  }
});

// Login rate limiter
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  // Optional: count only failed logins, so legitimate users behind a
  // shared IP address are not locked out. Remove this line to count
  // every login attempt, as before.
  //skipSuccessfulRequests: true,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many login attempts. Please try again later.'
  }
});

module.exports = {
  apiLimiter,
  loginLimiter
};
