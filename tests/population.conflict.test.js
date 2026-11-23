
const { test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');

const {
  createPopulationSchema
} = require('../src/modules/population/population.validation');

let records = [];
let auditLogs = [];
let archived = false;
let nextId = 1;

const tx = {
  village: {
    findFirst: async () => ({
      id: 'village-1',
      status: archived ? 'ARCHIVED' : 'DRAFT'
    })
  },

  populationRecord: {
    create: async ({ data }) => {
      const duplicate = records.some(record =>
        record.villageId === data.villageId &&
        record.year === data.year &&
        record.source === data.source
      );

      if (duplicate) {
        const error = new Error('Duplicate record');
        error.code = 'P2002';
        throw error;
      }

      const record = {
        id: `record-${nextId++}`,
        ...data
      };

      records.push(record);
      return record;
    },

    findFirst: async ({ where }) =>
      records.find(record =>
        record.id === where.id &&
        record.villageId === where.villageId
      ) || null,

    update: async ({ where, data }) => {
      const index = records.findIndex(
        record => record.id === where.id
      );

      const updated = {
        ...records[index],
        ...data
      };

      records[index] = updated;
      return updated;
    }
  },

  auditLog: {
    create: async ({ data }) => {
      auditLogs.push(data);
      return data;
    }
  }
};

const fakePrisma = {
  $transaction: async callback => callback(tx)
};

const prismaPath = require.resolve('../src/config/prisma');
const originalPrisma = require.cache[prismaPath];

require.cache[prismaPath] = {
  id: prismaPath,
  filename: prismaPath,
  loaded: true,
  exports: fakePrisma
};

const {
  createPopulation,
  updatePopulation
} = require('../src/modules/population/population.service');

if (originalPrisma) {
  require.cache[prismaPath] = originalPrisma;
} else {
  delete require.cache[prismaPath];
}

beforeEach(() => {
  records = [];
  auditLogs = [];
  archived = false;
  nextId = 1;
});

test('Rejects missing or empty population source', () => {
  for (const source of [undefined, '']) {
    const body = {
      population: 3000,
      year: 2020
    };

    if (source !== undefined) {
      body.source = source;
    }

    const result = createPopulationSchema.safeParse({
      body
    });

    assert.equal(result.success, false);
  }
});

test('Preserves conflicting population sources', async () => {
  await createPopulation('village-1', {
    population: 3000,
    year: 2020,
    source: 'Source A'
  }, 'editor-1');

  await createPopulation('village-1', {
    population: 3500,
    year: 2020,
    source: 'Source B'
  }, 'editor-1');

  assert.equal(records.length, 2);
  assert.equal(records[0].population, 3000);
  assert.equal(records[1].population, 3500);
  assert.equal(auditLogs.length, 2);
});

test('Rejects duplicate year and source with 409', async () => {
  const data = {
    population: 3000,
    year: 2020,
    source: 'Source A'
  };

  await createPopulation('village-1', data, 'editor-1');

  await assert.rejects(
    createPopulation('village-1', data, 'editor-1'),
    error => error.statusCode === 409
  );

  assert.equal(records.length, 1);
  assert.equal(auditLogs.length, 1);
});

test('Population updates preserve audit history', async () => {
  const record = await createPopulation('village-1', {
    population: 3000,
    year: 2020,
    source: 'Source A'
  }, 'editor-1');

  await updatePopulation(
    'village-1',
    record.id,
    { population: 3500 },
    'editor-2'
  );

  const audit = auditLogs.find(
    entry => entry.action === 'UPDATE'
  );

  assert.ok(audit);
  assert.equal(audit.userId, 'editor-2');
  assert.equal(audit.oldData.population, 3000);
  assert.equal(audit.newData.population, 3500);
});

test('Rejects changes to archived villages', async () => {
  archived = true;

  await assert.rejects(
    createPopulation('village-1', {
      population: 3000,
      year: 2020,
      source: 'Source A'
    }, 'editor-1'),
    error => error.statusCode === 409
  );

  assert.equal(records.length, 0);
  assert.equal(auditLogs.length, 0);
});
