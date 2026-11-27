const jwt = require('jsonwebtoken');
const prisma = require('../config/prisma');

// Authentication: Verify JWT Token
async function authenticate(req, res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !/^Bearer\s+\S+$/i.test(authHeader)) {
    return res.status(401).json({
      success: false,
      message: 'Authentication required'
    });
  }

  const token = authHeader.split(/\s+/)[1];

  if (!process.env.JWT_SECRET) {
    return next(new Error('JWT_SECRET is not configured'));
  }

  try {
    const decoded = jwt.verify(
      token,
      process.env.JWT_SECRET,
      { algorithms: ['HS256'] }
    );

    if (!decoded || typeof decoded.userId !== 'string') {
      return res.status(401).json({
        success: false,
        message: 'Invalid token'
      });
    }

    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      select: {
        id: true,
        name: true,
        email: true,
        role: true
      }
    });

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'User not found'
      });
    }

    req.user = user;

    next();

  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) {
      return res.status(401).json({
        success: false,
        message: 'Invalid or expired token'
      });
    }

    next(error);
  }
}

// Authorization: Check User Role
function authorize(...allowedRoles) {
  return (req, res, next) => {

    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required'
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: 'Access denied'
      });
    }

    next();
  };
}
// Optional Authentication for public routes
function optionalAuthenticate(req, res, next) {
  if (!req.headers.authorization) {
    return next();
  }

  return authenticate(req, res, next);
}
module.exports = {
  authenticate,
  optionalAuthenticate,
  authorize
};