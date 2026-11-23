
const { test } = require('node:test');
const assert = require('node:assert/strict');
const bcrypt = require('bcryptjs');

const prismaPath = require.resolve(
  '../src/config/prisma'
);

const originalPrisma = require.cache[prismaPath];

let scenario = 'success';
let createdData = null;
let createCount = 0;

// Mock Prisma - no real database changes
const fakePrisma = {
  user: {
    findUnique: async () => {
      if (scenario === 'duplicate') {
        return { id: 'existing-user' };
      }

      return null;
    },

    create: async ({ data }) => {
      createCount++;

      if (scenario === 'conflict') {
        const error = new Error('Unique constraint');
        error.code = 'P2002';
        throw error;
      }

      createdData = data;

      return {
        id: 'new-test-user',
        name: data.name,
        email: data.email,
        role: data.role
      };
    }
  }
};

require.cache[prismaPath] = {
  id: prismaPath,
  filename: prismaPath,
  loaded: true,
  exports: fakePrisma
};

const { register } = require(
  '../src/modules/auth/auth.service'
);

// Restore original module cache
if (originalPrisma) {
  require.cache[prismaPath] = originalPrisma;
} else {
  delete require.cache[prismaPath];
}

const testUser = {
  name: 'Test User',
  email: 'register-test@example.com',
  password: 'TestPassword123!'
};

test('Register creates VIEWER with hashed password', async () => {
  scenario = 'success';

  const user = await register(testUser);

  assert.equal(user.role, 'VIEWER');
  assert.equal(user.email, testUser.email);

  assert.equal(createdData.role, 'VIEWER');
  assert.notEqual(
    createdData.passwordHash,
    testUser.password
  );

  assert.equal(
    await bcrypt.compare(
      testUser.password,
      createdData.passwordHash
    ),
    true
  );

  assert.equal(user.passwordHash, undefined);
});

test('Register rejects duplicate email with 409', async () => {
  scenario = 'duplicate';

  const previousCount = createCount;

  await assert.rejects(
    register(testUser),
    (error) => {
      assert.equal(error.statusCode, 409);
      assert.equal(error.message, 'Email already registered');
      return true;
    }
  );

  assert.equal(createCount, previousCount);
});

test('Register handles database duplicate conflict', async () => {
  scenario = 'conflict';

  await assert.rejects(
    register(testUser),
    (error) => {
      assert.equal(error.statusCode, 409);
      return true;
    }
  );
});
