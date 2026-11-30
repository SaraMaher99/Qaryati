const { test } = require('node:test');
const assert = require('node:assert/strict');

const BASE = process.env.BASE_URL || 'http://localhost:8000';

async function call(method, path, { body, token } = {}) {
  const res = await fetch(BASE + path, {
    method,
    headers: {
      ...(body && { 'Content-Type': 'application/json' }),
      ...(token && { Authorization: `Bearer ${token}` })
    },
    body: body ? JSON.stringify(body) : undefined
  });

  let json = null;
  try {
    json = await res.json();
  } catch {
    // response without a JSON body
  }

  return { status: res.status, json, headers: res.headers };
}

const email = `it-${Date.now()}@example.com`;
const password = 'IntegrationTest123!';
let token;

test('health check responds ok and carries a request id', async () => {
  const res = await call('GET', '/health');
  assert.equal(res.status, 200);
  assert.equal(res.json.status, 'ok');
  assert.ok(res.headers.get('x-request-id'));
});

test('unknown route returns the standard error shape', async () => {
  const res = await call('GET', '/api/v1/does-not-exist');
  assert.equal(res.status, 404);
  assert.equal(res.json.success, false);
});

test('register rejects a client-supplied role with 400', async () => {
  const res = await call('POST', '/api/v1/auth/register', {
    body: { name: 'Tester', email, password, role: 'ADMIN' }
  });
  assert.equal(res.status, 400);
  assert.equal(res.json.message, 'Validation failed');
  assert.ok(Array.isArray(res.json.errors));
});

test('register creates a VIEWER and never returns the password hash', async () => {
  const res = await call('POST', '/api/v1/auth/register', {
    body: { name: 'Tester', email, password }
  });
  assert.equal(res.status, 201);
  assert.equal(res.json.data.role, 'VIEWER');
  assert.equal(res.json.data.passwordHash, undefined);
});

test('registering the same email again returns 409', async () => {
  const res = await call('POST', '/api/v1/auth/register', {
    body: { name: 'Tester', email, password }
  });
  assert.equal(res.status, 409);
});

test('login with a wrong password returns 401', async () => {
  const res = await call('POST', '/api/v1/auth/login', {
    body: { email, password: 'WrongPassword1!' }
  });
  assert.equal(res.status, 401);
});

test('login with valid credentials returns a token', async () => {
  const res = await call('POST', '/api/v1/auth/login', {
    body: { email, password }
  });
  assert.equal(res.status, 200);
  assert.ok(res.json.data.token);
  token = res.json.data.token;
});

test('anonymous village list works and is paginated', async () => {
  const res = await call('GET', '/api/v1/villages?page=1&limit=5');
  assert.equal(res.status, 200);
  assert.ok(Array.isArray(res.json.data));
  assert.equal(res.json.pagination.page, 1);
});

test('an invalid token on a public route returns 401', async () => {
  const res = await call('GET', '/api/v1/villages', { token: 'invalid-token' });
  assert.equal(res.status, 401);
});

test('creating a village without a token returns 401', async () => {
  const res = await call('POST', '/api/v1/villages', { body: {} });
  assert.equal(res.status, 401);
});

test('a VIEWER cannot create a village (403)', async () => {
  const res = await call('POST', '/api/v1/villages', { body: {}, token });
  assert.equal(res.status, 403);
});

test('sub-resource of an unknown village returns 404', async () => {
  const res = await call('GET', '/api/v1/villages/does-not-exist/history');
  assert.equal(res.status, 404);
});