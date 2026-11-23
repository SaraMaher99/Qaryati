
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const testPassword = 'TestPassword123!';

const fakeUser = {
  id: 'test-user-id',
  name: 'Test User',
  email: 'test@example.com',
  role: 'EDITOR',
  passwordHash: bcrypt.hashSync(testPassword, 4)
};

// Mock Prisma: no real database queries
const prismaPath = require.resolve('../src/config/prisma');
const originalPrisma = require.cache[prismaPath];

require.cache[prismaPath] = {
  id: prismaPath,
  filename: prismaPath,
  loaded: true,
  exports: {
    user: {
      findUnique: async ({ where }) => {
        return where.email === fakeUser.email
          ? fakeUser
          : null;
      }
    }
  }
};

const { login } = require('../src/modules/auth/auth.service');

// Restore Prisma module cache
if (originalPrisma) {
  require.cache[prismaPath] = originalPrisma;
} else {
  delete require.cache[prismaPath];
}

const originalSecret = process.env.JWT_SECRET;
process.env.JWT_SECRET = 'test-only-secret-not-for-production';

after(() => {
  if (originalSecret === undefined) {
    delete process.env.JWT_SECRET;
  } else {
    process.env.JWT_SECRET = originalSecret;
  }
});

test('Login succeeds with valid credentials', async () => {
  const result = await login({
    email: fakeUser.email,
    password: testPassword
  });

  assert.ok(result.token);
  assert.equal(result.user.id, fakeUser.id);

  const decoded = jwt.verify(
    result.token,
    process.env.JWT_SECRET
  );

  assert.equal(decoded.userId, fakeUser.id);
  assert.equal(decoded.role, 'EDITOR');
});

test('Login rejects incorrect password', async () => {
  await assert.rejects(
    login({
      email: fakeUser.email,
      password: 'WrongPassword'
    }),
    (error) => {
      assert.equal(error.statusCode, 401);
      return true;
    }
  );
});

test('Login rejects unknown email', async () => {
  await assert.rejects(
    login({
      email: 'unknown@example.com',
      password: testPassword
    }),
    (error) => {
      assert.equal(error.statusCode, 401);
      return true;
    }
  );
});
