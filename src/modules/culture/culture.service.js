
const prisma = require('../../config/prisma');

function auditSnapshot(data) {
  return JSON.parse(JSON.stringify(data));
}

function makeError(message, statusCode) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

async function findVillage(db, villageId, canSeePrivate = true) {
  return db.village.findFirst({
    where: {
      OR: [
        { id: villageId },
        { slug: villageId }
      ],
      ...(!canSeePrivate && {
        status: { in: ['PUBLISHED', 'VERIFIED'] }
      })
    },
    select: {
      id: true,
      status: true
    }
  });
}

async function getCulture(villageId, canSeePrivate = false) {
  const village = await findVillage(prisma, villageId, canSeePrivate);

  if (!village) return null;

  return prisma.culturalCharacteristic.findMany({
    where: { villageId: village.id },
    orderBy: { createdAt: 'desc' }
  });
}

// POST - Create cultural characteristic
async function createCulture(villageId, data, userId) {
  return prisma.$transaction(async (tx) => {
    const village = await findVillage(tx, villageId);

    if (!village) return null;

    if (village.status === 'ARCHIVED') {
      throw makeError(
        'Cannot modify culture of an archived village',
        409
      );
    }

    const culture = await tx.culturalCharacteristic.create({
      data: {
        ...data,
        villageId: village.id
      }
    });

    await tx.auditLog.create({
      data: {
        entityType: 'CulturalCharacteristic',
        entityId: culture.id,
        action: 'CREATE',
        userId,
        newData: auditSnapshot(culture)
      }
    });

    return culture;
  });
}

// PATCH - Update cultural characteristic
async function updateCulture(
  villageId,
  cultureId,
  data,
  userId
) {
  return prisma.$transaction(async (tx) => {
    const village = await findVillage(tx, villageId);

    if (!village) return null;

    if (village.status === 'ARCHIVED') {
      throw makeError(
        'Cannot modify culture of an archived village',
        409
      );
    }

    const oldCulture = await tx.culturalCharacteristic.findFirst({
      where: {
        id: cultureId,
        villageId: village.id
      }
    });

    if (!oldCulture) return null;

    const culture = await tx.culturalCharacteristic.update({
      where: { id: cultureId },
      data
    });

    await tx.auditLog.create({
      data: {
        entityType: 'CulturalCharacteristic',
        entityId: culture.id,
        action: 'UPDATE',
        userId,
        oldData: auditSnapshot(oldCulture),
        newData: auditSnapshot(culture)
      }
    });

    return culture;
  });
}

module.exports = {
  getCulture,
  createCulture,
  updateCulture
};
