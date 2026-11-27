
const { test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');

let savedVillage;
let auditLogs;
let listArgs;
let createArgs;

const fakeVillage = {
  count: async () => (savedVillage ? 1 : 0),

  findMany: async (args) => {
    listArgs = args;
    return savedVillage ? [{ ...savedVillage }] : [];
  },

  findFirst: async ({ where }) => {
  if (!savedVillage) return null;

  const found = where.OR.some(
    (item) =>
      item.id === savedVillage.id ||
      item.slug === savedVillage.slug
  );

  if (!found) return null;

  if (
    where.status?.in &&
    !where.status.in.includes(savedVillage.status)
  ) {
    return null;
  }

  return { ...savedVillage };
},

  create: async ({ data }) => {
    createArgs = data;

    savedVillage = {
      id: 'village-1',
      currentNameAr: data.currentNameAr,
      slug: data.slug,
      status: data.status || 'DRAFT',
      alternativeNames: data.alternativeNames?.create || [],
      createdById: data.createdBy.connect.id
    };

    return { ...savedVillage };
  },

  update: async ({ where, data }) => {
    assert.equal(where.id, savedVillage.id);

    savedVillage = {
      ...savedVillage,
      ...data
    };

    return { ...savedVillage };
  }
};

const fakePrisma = {
  village: fakeVillage,

  $transaction: async (callback) => {
    return callback({
      village: fakeVillage,
      auditLog: {
        create: async ({ data }) => {
          auditLogs.push(data);
          return data;
        }
      }
    });
  }
};

const prismaPath = require.resolve('../src/config/prisma');
const originalPrisma = require.cache[prismaPath];

require.cache[prismaPath] = {
  id: prismaPath,
  filename: prismaPath,
  loaded: true,
  exports: fakePrisma
};

const service = require('../src/modules/villages/village.service');

if (originalPrisma) {
  require.cache[prismaPath] = originalPrisma;
} else {
  delete require.cache[prismaPath];
}

beforeEach(() => {
  savedVillage = {
    id: 'village-1',
    slug: 'askar',
    currentNameAr: 'عسكر',
    status: 'DRAFT',
    alternativeNames: []
  };

  auditLogs = [];
  listArgs = null;
  createArgs = null;
});

test('Lists villages with filters and search', async () => {
  const result = await service.getAllVillages({
    page: '1',
    limit: '5',
    governorate: 'NABLUS',
    status: 'DRAFT',
   search: 'Askar'
}, true);

  assert.equal(result.total, 1);
  assert.equal(result.data.length, 1);

  assert.equal(listArgs.where.governorate, 'NABLUS');
  assert.equal(listArgs.where.status, 'DRAFT');
  assert.equal(listArgs.where.OR.length, 5);
  assert.equal(
    listArgs.where.OR[0].currentNameAr.contains,
    'Askar'
  );
});

test('Gets village by slug', async () => {
const result = await service.getVillageById('askar', true);
  assert.equal(result.id, 'village-1');
  assert.equal(result.currentNameAr, 'عسكر');
});

test('Creates village and records CREATE audit', async () => {
  const result = await service.createVillage(
    {
      currentNameAr: 'عسكر',
      governorate: 'NABLUS',
      alternativeNames: [
        { nameAr: 'عسكر القديم' }
      ]
    },
    'editor-1'
  );

  assert.match(result.slug, /^عسكر-[0-9a-f]{8}$/);

  assert.equal(
    createArgs.createdBy.connect.id,
    'editor-1'
  );

  assert.equal(
    createArgs.alternativeNames.create.length,
    1
  );

  assert.equal(auditLogs.length, 1);
  assert.equal(auditLogs[0].action, 'CREATE');
  assert.equal(auditLogs[0].entityType, 'Village');
  assert.equal(auditLogs[0].userId, 'editor-1');
});

test('Updates village and records UPDATE audit', async () => {
  const result = await service.updateVillage(
    'askar',
    { currentNameEn: 'Askar' },
    'editor-1'
  );

  assert.equal(result.currentNameEn, 'Askar');
  assert.equal(auditLogs.length, 1);
  assert.equal(auditLogs[0].action, 'UPDATE');

  assert.equal(
    auditLogs[0].oldData.currentNameAr,
    'عسكر'
  );

  assert.equal(
    auditLogs[0].newData.currentNameEn,
    'Askar'
  );
});

test('Returns null when updating unknown village', async () => {
  savedVillage = null;

  const result = await service.updateVillage(
    'unknown',
    { currentNameEn: 'Unknown' },
    'editor-1'
  );

  assert.equal(result, null);
  assert.equal(auditLogs.length, 0);
});

test('Archives village without duplicate audit logs', async () => {
  const result = await service.archiveVillage(
    'askar',
    'admin-1'
  );

  assert.equal(result.status, 'ARCHIVED');
  assert.equal(auditLogs.length, 1);
  assert.equal(auditLogs[0].action, 'ARCHIVE');

  await service.archiveVillage('askar', 'admin-1');

  assert.equal(auditLogs.length, 1);
});

test('Verifies village without duplicate audit logs', async () => {
  const result = await service.verifyVillage(
    'askar',
    'verifier-1'
  );

  assert.equal(result.status, 'VERIFIED');
  assert.equal(result.verifiedById, 'verifier-1');
  assert.equal(auditLogs.length, 1);
  assert.equal(auditLogs[0].action, 'VERIFY');

  await service.verifyVillage('askar', 'verifier-1');

  assert.equal(auditLogs.length, 1);
});

test('Rejects verification of archived village', async () => {
  savedVillage.status = 'ARCHIVED';

  await assert.rejects(
    service.verifyVillage('askar', 'verifier-1'),
    (error) => {
      assert.equal(error.statusCode, 409);
      return true;
    }
  );

  assert.equal(auditLogs.length, 0);
});

test('Returns null when archiving unknown village', async () => {
  savedVillage = null;

  const result = await service.archiveVillage(
    'unknown',
    'admin-1'
  );

  assert.equal(result, null);
  assert.equal(auditLogs.length, 0);
});
test('Public list only allows published and verified villages', async () => {
  await service.getAllVillages({ page: '1', limit: '5' });

  assert.deepEqual(listArgs.where.AND, [
    { status: { in: ['PUBLISHED', 'VERIFIED'] } }
  ]);
});

test('Public cannot get a draft village', async () => {
  const result = await service.getVillageById('askar');

  assert.equal(result, null);
});

test('Authorized user can get a draft village', async () => {
  const result = await service.getVillageById('askar', true);

  assert.equal(result.id, 'village-1');
  assert.equal(result.status, 'DRAFT');
});

test('Cannot update an archived village', async () => {
  savedVillage.status = 'ARCHIVED';

  await assert.rejects(
    service.updateVillage(
      'askar',
      { currentNameEn: 'Updated' },
      'editor-1'
    ),
    (error) => {
      assert.equal(error.statusCode, 409);
      return true;
    }
  );

  assert.equal(savedVillage.currentNameEn, undefined);
  assert.equal(auditLogs.length, 0);
});