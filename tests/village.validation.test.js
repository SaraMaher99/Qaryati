
const { test } = require('node:test');
const assert = require('node:assert/strict');

const {
  createVillageSchema,
  updateVillageSchema,
  queryVillageSchema
} = require('../src/modules/villages/village.validation');

const validVillage = {
  currentNameAr: 'عسكر',
  currentNameEn: 'Askar',
  governorate: 'NABLUS'
};

test('Accepts valid village data', () => {
  const result = createVillageSchema.safeParse({
    body: validVillage
  });

  assert.equal(result.success, true);
});

test('Rejects missing Arabic village name', () => {
  const result = createVillageSchema.safeParse({
    body: {
      governorate: 'NABLUS'
    }
  });

  assert.equal(result.success, false);
});

test('Rejects Arabic name shorter than 2 characters', () => {
  const result = createVillageSchema.safeParse({
    body: {
      currentNameAr: 'ع',
      governorate: 'NABLUS'
    }
  });

  assert.equal(result.success, false);
});

test('Rejects invalid governorate', () => {
  const result = createVillageSchema.safeParse({
    body: {
      ...validVillage,
      governorate: 'INVALID'
    }
  });

  assert.equal(result.success, false);
});

test('Rejects latitude with wrong data type', () => {
  const result = createVillageSchema.safeParse({
    body: {
      ...validVillage,
      latitude: '32.2'
    }
  });

  assert.equal(result.success, false);
});

test('Rejects invalid alternative name type', () => {
  const result = createVillageSchema.safeParse({
    body: {
      ...validVillage,
      alternativeNames: [
        {
          nameAr: 'عسكر القديم',
          type: 'INVALID_TYPE'
        }
      ]
    }
  });

  assert.equal(result.success, false);
});

test('Accepts valid village update', () => {
  const result = updateVillageSchema.safeParse({
    body: {
      currentNameEn: 'New Askar'
    }
  });

  assert.equal(result.success, true);
});

test('Rejects empty village update', () => {
  const result = updateVillageSchema.safeParse({
    body: {}
  });

  assert.equal(result.success, false);
});

test('Rejects updates to protected village fields', () => {
  const protectedFields = [
    { status: 'VERIFIED' },
    { slug: 'new-slug' },
    { createdById: 'user-1' },
    { verifiedById: 'user-2' }
  ];

  for (const body of protectedFields) {
    const result = updateVillageSchema.safeParse({
      body
    });

    assert.equal(result.success, false);
  }
});

test('Accepts valid search and pagination filters', () => {
  const result = queryVillageSchema.safeParse({
    query: {
      page: '1',
      limit: '10',
      governorate: 'NABLUS',
      status: 'VERIFIED',
      sortBy: 'currentNameAr',
      sortOrder: 'asc',
      search: 'عسكر'
    }
  });

  assert.equal(result.success, true);
});

test('Rejects invalid sort order', () => {
  const result = queryVillageSchema.safeParse({
    query: {
      sortOrder: 'invalid'
    }
  });

  assert.equal(result.success, false);
});
