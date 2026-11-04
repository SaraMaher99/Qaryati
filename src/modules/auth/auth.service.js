const prisma = require('../../config/prisma');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

// Register a new user
async function register(data) {
  const { name, email, password } = data;

  const existingUser = await prisma.user.findUnique({
    where: { email }
  });

  if (existingUser) {
    const error = new Error('Email already registered');
    error.statusCode = 409;
    throw error;
  }

  const passwordHash = await bcrypt.hash(password, 12);

  try {
    const user = await prisma.user.create({
      data: {
        name,
        email,
        passwordHash,
        role: 'VIEWER'
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true
      }
    });

    return user;
  } catch (error) {
    if (error.code === 'P2002') {
      const conflict = new Error('Email already registered');
      conflict.statusCode = 409;
      throw conflict;
    }

    throw error;
  }
}

// Login user
async function login(data) {
  const { email, password } = data;

  const user = await prisma.user.findUnique({
    where: { email }
  });

  const validPassword = user
    ? await bcrypt.compare(password, user.passwordHash)
    : false;

  if (!validPassword) {
    const error = new Error('Invalid email or password');
    error.statusCode = 401;
    throw error;
  }

  if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET is not configured');
  }

  const token = jwt.sign(
    {
      userId: user.id,
      role: user.role
    },
    process.env.JWT_SECRET,
    { expiresIn: '1h' }
  );

  return {
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role
    }
  };
}

module.exports = {
  register,
  login
};