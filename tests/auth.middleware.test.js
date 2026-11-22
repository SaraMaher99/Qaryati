
const { test } = require('node:test');
const assert = require('node:assert/strict');

const {
  authenticate,
  authorize
} = require('../src/middlewares/auth.middleware');

function mockResponse() {
  return {
    statusCode: 200,
    body: null,

    status(code) {
      this.statusCode = code;
      return this;
    },

    json(data) {
      this.body = data;
      return this;
    }
  };
}

test('Rejects requests without a token', async () => {
  const req = { headers: {} };
  const res = mockResponse();

  let nextCalled = false;

  await authenticate(req, res, () => {
    nextCalled = true;
  });

  assert.equal(res.statusCode, 401);
  assert.equal(res.body.success, false);
  assert.equal(nextCalled, false);
});

test('Rejects invalid JWT tokens', async () => {
  const originalSecret = process.env.JWT_SECRET;

  process.env.JWT_SECRET = 'temporary-test-secret';

  try {
    const req = {
      headers: {
        authorization: 'Bearer invalid-token'
      }
    };

    const res = mockResponse();

    await authenticate(req, res, () => {});

    assert.equal(res.statusCode, 401);
    assert.equal(res.body.success, false);
  } finally {
    if (originalSecret === undefined) {
      delete process.env.JWT_SECRET;
    } else {
      process.env.JWT_SECRET = originalSecret;
    }
  }
});

test('Authorization requires authentication', () => {
  const req = {};
  const res = mockResponse();

  authorize('ADMIN', 'EDITOR')(req, res, () => {});

  assert.equal(res.statusCode, 401);
});

test('VIEWER cannot access EDITOR resources', () => {
  const req = {
    user: { role: 'VIEWER' }
  };

  const res = mockResponse();

  authorize('ADMIN', 'EDITOR')(req, res, () => {});

  assert.equal(res.statusCode, 403);
  assert.equal(res.body.message, 'Access denied');
});

test('EDITOR can access allowed resources', () => {
  const req = {
    user: { role: 'EDITOR' }
  };

  const res = mockResponse();

  let nextCalled = false;

  authorize('ADMIN', 'EDITOR')(req, res, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, true);
  assert.equal(res.statusCode, 200);
});
