
const { test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');

let state;

// Mock Prisma to avoid using the real database
const fakePrisma = {
  village: {
    findFirst: async () => state.village
  },

  publicFacility: {
    findMany: async (query) => {
      state.listQuery = query;
      return state.facilities;
    },

    create: async ({ data }) => {
      state.createdData = data;
      return { id: 'facility-1', ...data };
    },

    findFirst: async () => state.oldFacility,

    update: async ({ where, data }) => {
      state.updatedWhere = where;
      state.updatedData = data;
      return { ...state.oldFacility, ...data };
    }
  },

  auditLog: {
    create: async ({ data }) => {
      state.auditEntries.push(data);
      return data;
    }
  },

  $transaction: async (callback) => callback(fakePrisma)
};

// Mock Prisma before loading the service
const prismaPath = require.resolve('../src/config/prisma');
const originalPrisma = require.cache[prismaPath];

require.cache[prismaPath] = {
  id: prismaPath,
  filename: prismaPath,
  loaded: true,
  exports: fakePrisma
};

const {
  getFacilities,
  createFacility,
  updateFacility
} = require('../src/modules/facilities/facilities.service');

// Restore Prisma module cache
if (originalPrisma) {
  require.cache[prismaPath] = originalPrisma;
} else {
  delete require.cache[prismaPath];
}

beforeEach(() => {
  state = {
    village: {
      id: 'village-1',
      status: 'PUBLISHED'
    },
    facilities: [
      { id: 'facility-1', name: 'School' }
    ],
    oldFacility: {
      id: 'facility-1',
      villageId: 'village-1',
      name: 'Old School'
    },
    auditEntries: [],
    listQuery: null,
    createdData: null,
    updatedData: null,
    updatedWhere: null
  };
});

// Test 1: Get facilities
test('Get facilities returns village facilities', async () => {
  const result = await getFacilities('village-1');

  assert.equal(result.length, 1);
  assert.equal(result[0].name, 'School');

  assert.equal(
    state.listQuery.where.villageId,
    'village-1'
  );
});

// Test 2: Village does not exist
test('Get facilities returns null for missing village', async () => {
  state.village = null;

  const result = await getFacilities('missing-village');

  assert.equal(result, null);
  assert.equal(state.listQuery, null);
});

// Test 3: Create facility and audit log
test('Create facility saves data and audit log', async () => {
  const result = await createFacility(
    'village-1',
    { name: 'New School' },
    'user-1'
  );

  assert.equal(result.id, 'facility-1');
  assert.equal(result.name, 'New School');
  assert.equal(result.villageId, 'village-1');

  assert.equal(state.auditEntries.length, 1);
  assert.equal(state.auditEntries[0].action, 'CREATE');
  assert.equal(state.auditEntries[0].userId, 'user-1');
  assert.equal(
    state.auditEntries[0].entityType,
    'PublicFacility'
  );
});

// Test 4: Cannot create for missing village
test('Create facility returns null for missing village', async () => {
  state.village = null;

  const result = await createFacility(
    'missing-village',
    { name: 'School' },
    'user-1'
  );

  assert.equal(result, null);
  assert.equal(state.createdData, null);
  assert.equal(state.auditEntries.length, 0);
});

// Test 5: Archived village rejects creation
test('Create facility rejects archived village', async () => {
  state.village.status = 'ARCHIVED';

  await assert.rejects(
    createFacility(
      'village-1',
      { name: 'School' },
      'user-1'
    ),
    (error) => {
      assert.equal(error.statusCode, 409);
      return true;
    }
  );

  assert.equal(state.createdData, null);
  assert.equal(state.auditEntries.length, 0);
});

// Test 6: Update facility and audit changes
test('Update facility records old and new data', async () => {
  const result = await updateFacility(
    'village-1',
    'facility-1',
    { name: 'Updated School' },
    'user-1'
  );

  assert.equal(result.name, 'Updated School');
  assert.equal(state.updatedWhere.id, 'facility-1');
  assert.equal(state.auditEntries.length, 1);

  const audit = state.auditEntries[0];

  assert.equal(audit.action, 'UPDATE');
  assert.equal(audit.userId, 'user-1');
  assert.equal(audit.oldData.name, 'Old School');
  assert.equal(audit.newData.name, 'Updated School');
});

// Test 7: Cannot update missing facility
test('Update facility returns null for missing facility', async () => {
  state.oldFacility = null;

  const result = await updateFacility(
    'village-1',
    'missing-facility',
    { name: 'Updated School' },
    'user-1'
  );

  assert.equal(result, null);
  assert.equal(state.updatedData, null);
  assert.equal(state.auditEntries.length, 0);
});

// Test 8: Archived village rejects updates
test('Update facility rejects archived village', async () => {
  state.village.status = 'ARCHIVED';

  await assert.rejects(
    updateFacility(
      'village-1',
      'facility-1',
      { name: 'Updated School' },
      'user-1'
    ),
    (error) => {
      assert.equal(error.statusCode, 409);
      return true;
    }
  );

  assert.equal(state.updatedData, null);
  assert.equal(state.auditEntries.length, 0);
});
