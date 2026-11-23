
const { test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');

let state;

// Mock Prisma without connecting to the database
const fakePrisma = {
  village: {
    findFirst: async () => state.village
  },

  historicalEvent: {
    findMany: async (query) => {
      state.listQuery = query;
      return state.events;
    },

    create: async ({ data }) => {
      state.createdData = data;
      return { id: 'event-1', ...data };
    },

    findFirst: async () => state.oldEvent,

    update: async ({ data }) => {
      state.updatedData = data;
      return { ...state.oldEvent, ...data };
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

// Replace Prisma before importing the service
const prismaPath = require.resolve('../src/config/prisma');
const originalPrisma = require.cache[prismaPath];

require.cache[prismaPath] = {
  id: prismaPath,
  filename: prismaPath,
  loaded: true,
  exports: fakePrisma
};

const {
  getHistory,
  createHistory,
  updateHistory
} = require('../src/modules/history/history.service');

// Restore the original module cache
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
    events: [
      { id: 'event-1', eventYear: 1948 }
    ],
    oldEvent: {
      id: 'event-1',
      villageId: 'village-1',
      eventYear: 1948
    },
    auditEntries: [],
    createdData: null,
    updatedData: null,
    listQuery: null
  };
});

// Test 1: Get historical events
test('Get history returns village events', async () => {
  const result = await getHistory('village-1');

  assert.equal(result.length, 1);
  assert.equal(result[0].id, 'event-1');
  assert.equal(
    state.listQuery.where.villageId,
    'village-1'
  );
});

// Test 2: Village does not exist
test('Get history returns null for missing village', async () => {
  state.village = null;

  const result = await getHistory('missing-village');

  assert.equal(result, null);
  assert.equal(state.listQuery, null);
});

// Test 3: Create an event and audit it
test('Create history saves event and audit log', async () => {
  const result = await createHistory(
    'village-1',
    {
      eventYear: 1948,
      eventDate: '1948-05-15'
    },
    'user-1'
  );

  assert.equal(result.id, 'event-1');
  assert.equal(result.villageId, 'village-1');

  assert.equal(
    state.createdData.eventDate.toISOString(),
    '1948-05-15T00:00:00.000Z'
  );

  assert.equal(state.auditEntries.length, 1);
  assert.equal(state.auditEntries[0].action, 'CREATE');
  assert.equal(state.auditEntries[0].userId, 'user-1');
});

// Test 4: Archived villages cannot be modified
test('Create history rejects archived village', async () => {
  state.village.status = 'ARCHIVED';

  await assert.rejects(
    createHistory(
      'village-1',
      { eventYear: 1948 },
      'user-1'
    ),
    (error) => {
      assert.equal(error.statusCode, 409);
      return true;
    }
  );

  assert.equal(state.auditEntries.length, 0);
});

// Test 5: Update event and audit old/new data
test('Update history records old and new values', async () => {
  const result = await updateHistory(
    'village-1',
    'event-1',
    { eventYear: 1950 },
    'user-1'
  );

  assert.equal(result.eventYear, 1950);
  assert.equal(state.updatedData.eventYear, 1950);

  assert.equal(state.auditEntries.length, 1);
  assert.equal(state.auditEntries[0].action, 'UPDATE');
  assert.equal(state.auditEntries[0].oldData.eventYear, 1948);
  assert.equal(state.auditEntries[0].newData.eventYear, 1950);
});

// Test 6: Missing event cannot be updated
test('Update history returns null for missing event', async () => {
  state.oldEvent = null;

  const result = await updateHistory(
    'village-1',
    'missing-event',
    { eventYear: 1950 },
    'user-1'
  );

  assert.equal(result, null);
  assert.equal(state.auditEntries.length, 0);
});