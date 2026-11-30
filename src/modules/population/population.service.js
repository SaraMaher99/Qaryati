const prisma = require('../../config/prisma');

function auditSnapshot(data) {
  return JSON.parse(JSON.stringify(data));
}

function prepareData(data) {
  const result = { ...data };

  if (result.referenceDate !== undefined) {
    result.referenceDate = new Date(
      result.referenceDate + 'T00:00:00.000Z'
    );
  }

  return result;
}

function handleDatabaseError(error) {
  if (error.code === 'P2002') {
    const conflict = new Error(
      'Population record already exists for this year and source'
    );
    conflict.statusCode = 409;
    throw conflict;
  }

  throw error;
}

// Find a village by id or slug.
// Callers who cannot see private villages only get PUBLISHED
// and VERIFIED villages, so DRAFT and ARCHIVED ones look missing.
function findVisibleVillage(villageId, canSeePrivate) {
  return prisma.village.findFirst({
    where: {
      OR: [{ id: villageId }, { slug: villageId }],
      ...(!canSeePrivate && {
        status: { in: ['PUBLISHED', 'VERIFIED'] }
      })
    },
    select: { id: true }
  });
}

// GET - Population history for one village
async function getPopulationHistory(villageId, canSeePrivate = false) {
  const village = await findVisibleVillage(villageId, canSeePrivate);

  if (!village) return null;

  return prisma.populationRecord.findMany({
    where: { villageId: village.id },
    orderBy: { year: 'desc' }
  });
}

// POST - Create population record
async function createPopulation(villageId, data, userId) {
  try {
    return await prisma.$transaction(async (tx) => {
      const village = await tx.village.findFirst({
        where: {
          OR: [{ id: villageId }, { slug: villageId }]
        },
        select: { id: true, status: true }
      });

      if (!village) return null;

      if (village.status === 'ARCHIVED') {
        const error = new Error(
          'Cannot modify an archived village'
        );
        error.statusCode = 409;
        throw error;
      }

      const record = await tx.populationRecord.create({
        data: {
          ...prepareData(data),
          villageId: village.id,
          createdById: userId
        }
      });

      await tx.auditLog.create({
        data: {
          entityType: 'PopulationRecord',
          entityId: record.id,
          action: 'CREATE',
          userId,
          newData: auditSnapshot(record)
        }
      });

      return record;
    });
  } catch (error) {
    handleDatabaseError(error);
  }
}

// PATCH - Update population record
async function updatePopulation(
  villageId,
  recordId,
  data,
  userId
) {
  try {
    return await prisma.$transaction(async (tx) => {
      const village = await tx.village.findFirst({
        where: {
          OR: [{ id: villageId }, { slug: villageId }]
        },
        select: { id: true, status: true }
      });

      if (!village) return null;

      if (village.status === 'ARCHIVED') {
        const error = new Error(
          'Cannot modify an archived village'
        );
        error.statusCode = 409;
        throw error;
      }

      const oldRecord = await tx.populationRecord.findFirst({
        where: {
          id: recordId,
          villageId: village.id
        }
      });

      if (!oldRecord) return null;

      const record = await tx.populationRecord.update({
        where: { id: recordId },
        data: prepareData(data)
      });

      await tx.auditLog.create({
        data: {
          entityType: 'PopulationRecord',
          entityId: record.id,
          action: 'UPDATE',
          userId,
          oldData: auditSnapshot(oldRecord),
          newData: auditSnapshot(record)
        }
      });

      return record;
    });
  } catch (error) {
    handleDatabaseError(error);
  }
}

// GET - Population statistics (raw SQL aggregation)
async function getPopulationStatistics(villageId, canSeePrivate = false) {
  const village = await findVisibleVillage(villageId, canSeePrivate);

  if (!village) return null;

  const statistics = await prisma.$queryRaw`
    SELECT
      "year",
      COUNT(*)::int AS "sourceCount",
      MIN("population") AS "minPopulation",
      MAX("population") AS "maxPopulation"
    FROM "PopulationRecord"
    WHERE "villageId" = ${village.id}
    GROUP BY "year"
    ORDER BY "year" DESC
  `;

  return statistics;
}

module.exports = {
  getPopulationHistory,
  createPopulation,
  updatePopulation,
  getPopulationStatistics
};
