
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const jwt = require('jsonwebtoken');

const originalSecret = process.env.JWT_SECRET;
process.env.JWT_SECRET = 'test-only-secret-for-api-routes';

const users = {
  'admin-1': {
    id: 'admin-1',
    name: 'Admin',
    email: 'admin@test.com',
    role: 'ADMIN'
  },
  'editor-1': {
    id: 'editor-1',
    name: 'Editor',
    email: 'editor@test.com',
    role: 'EDITOR'
  },
  'verifier-1': {
    id: 'verifier-1',
    name: 'Verifier',
    email: 'verifier@test.com',
    role: 'VERIFIER'
  },
  'viewer-1': {
    id: 'viewer-1',
    name: 'Viewer',
    email: 'viewer@test.com',
    role: 'VIEWER'
  }
};

const fakePrisma = {
  user: {
    findUnique: async ({ where }) => {
      return users[where.id] || null;
    }
  }
};

const fakeController = {
  listVillages: (req, res) => {
    res.status(200).json({ success: true, data: [] });
  },

  getVillage: (req, res) => {
    res.status(200).json({
      success: true,
      id: req.params.id
    });
  },

  createVillage: (req, res) => {
    res.status(201).json({ success: true });
  },

  updateVillage: (req, res) => {
    res.status(200).json({ success: true });
  },

  archiveVillage: (req, res) => {
    res.status(200).json({ success: true });
  },

   verifyVillage: (req, res) => {
    res.status(200).json({ success: true });
  },

  publishVillage: (req, res) => {
    res.status(200).json({ success: true });
  }
};

function mockModule(path, fakeExports) {
  const resolvedPath = require.resolve(path);
  const original = require.cache[resolvedPath];

  require.cache[resolvedPath] = {
    id: resolvedPath,
    filename: resolvedPath,
    loaded: true,
    exports: fakeExports
  };

  return () => {
    if (original) {
      require.cache[resolvedPath] = original;
    } else {
      delete require.cache[resolvedPath];
    }
  };
}

const restorePrisma = mockModule(
  '../src/config/prisma',
  fakePrisma
);

const restoreController = mockModule(
  '../src/modules/villages/village.controller',
  fakeController
);

const villageRoutes = require(
  '../src/modules/villages/village.routes'
);

restoreController();
restorePrisma();

const app = express();

app.use(express.json());
app.use('/api/v1/villages', villageRoutes);

app.use((error, req, res, next) => {
  res.status(error.statusCode || 500).json({
    success: false,
    message: error.message
  });
});

let server;
let baseUrl;

before(async () => {
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', resolve);
  });

  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }

  if (originalSecret === undefined) {
    delete process.env.JWT_SECRET;
  } else {
    process.env.JWT_SECRET = originalSecret;
  }
});

function makeToken(userId) {
  return jwt.sign(
    {
      userId,
      role: users[userId].role
    },
    process.env.JWT_SECRET,
    { expiresIn: '1h' }
  );
}

async function sendRequest(method, path, userId, body) {
  const headers = {};

  if (userId) {
    headers.authorization = `Bearer ${makeToken(userId)}`;
  }

  if (body !== undefined) {
    headers['content-type'] = 'application/json';
  }

  const response = await fetch(baseUrl + path, {
    method,
    headers,
    body: body === undefined
      ? undefined
      : JSON.stringify(body)
  });

  return {
    status: response.status,
    body: await response.json()
  };
}

const villagePath = '/api/v1/villages';

const validVillage = {
  currentNameAr: 'عسكر',
  governorate: 'NABLUS'
};

test('Public can list villages', async () => {
  const response = await sendRequest(
    'GET',
    villagePath
  );

  assert.equal(response.status, 200);
});

test('Public can get village by ID', async () => {
  const response = await sendRequest(
    'GET',
    villagePath + '/village-1'
  );

  assert.equal(response.status, 200);
});

test('Creating village without JWT returns 401', async () => {
  const response = await sendRequest(
    'POST',
    villagePath,
    null,
    validVillage
  );

  assert.equal(response.status, 401);
});

test('VIEWER cannot create village', async () => {
  const response = await sendRequest(
    'POST',
    villagePath,
    'viewer-1',
    validVillage
  );

  assert.equal(response.status, 403);
});

test('EDITOR can create village', async () => {
  const response = await sendRequest(
    'POST',
    villagePath,
    'editor-1',
    validVillage
  );

  assert.equal(response.status, 201);
});

test('VERIFIER can verify village', async () => {
  const response = await sendRequest(
    'PATCH',
    villagePath + '/village-1/verify',
    'verifier-1'
  );

  assert.equal(response.status, 200);
});

test('EDITOR cannot verify village', async () => {
  const response = await sendRequest(
    'PATCH',
    villagePath + '/village-1/verify',
    'editor-1'
  );

  assert.equal(response.status, 403);
});

test('VIEWER cannot update village', async () => {
  const response = await sendRequest(
    'PATCH',
    villagePath + '/village-1',
    'viewer-1',
    { currentNameEn: 'New Askar' }
  );

  assert.equal(response.status, 403);
});

test('ADMIN can archive village', async () => {
  const response = await sendRequest(
    'PATCH',
    villagePath + '/village-1/archive',
    'admin-1'
  );

  assert.equal(response.status, 200);
});

test('POST rejects missing Arabic name', async () => {
  const response = await sendRequest(
    'POST',
    villagePath,
    'editor-1',
    { governorate: 'NABLUS' }
  );

  assert.equal(response.status, 400);
});

test('POST rejects invalid governorate', async () => {
  const response = await sendRequest(
    'POST',
    villagePath,
    'editor-1',
    {
      currentNameAr: 'عسكر',
      governorate: 'INVALID'
    }
  );

  assert.equal(response.status, 400);
});

test('POST rejects invalid latitude type', async () => {
  const response = await sendRequest(
    'POST',
    villagePath,
    'editor-1',
    {
      currentNameAr: 'عسكر',
      governorate: 'NABLUS',
      latitude: '32.2'
    }
  );

  assert.equal(response.status, 400);
});

test('PATCH rejects empty update', async () => {
  const response = await sendRequest(
    'PATCH',
    villagePath + '/village-1',
    'editor-1',
    {}
  );

  assert.equal(response.status, 400);
});

test('PATCH rejects protected status field', async () => {
  const response = await sendRequest(
    'PATCH',
    villagePath + '/village-1',
    'editor-1',
    { status: 'VERIFIED' }
  );

  assert.equal(response.status, 400);
});

test('GET rejects invalid sort order', async () => {
  const response = await sendRequest(
    'GET',
    villagePath + '?sortOrder=invalid'
  );

  assert.equal(response.status, 400);
});
