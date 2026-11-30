const prisma = require('../../config/prisma');

function auditSnapshot(data) {
  return JSON.parse(JSON.stringify(data));
}

function makeError(message, statusCode) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

// Find a village by id or slug.
// Writes call this with the default (canSeePrivate = true) because they
// must also see ARCHIVED villages in order to reject the change with 409.
// Public reads pass false and only get PUBLISHED and VERIFIED villages.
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

// GET - Get geography for a village
async function getGeography(villageId, canSeePrivate = false) {
  const village = await findVillage(prisma, villageId, canSeePrivate);

  if (!village) return null;

  const geography = await prisma.villageGeography.findUnique({
    where: { villageId: village.id }
  });

  return {
    villageId: village.id,
    geography
  };
}

// POST - Create geography record
async function createGeography(villageId, data, userId) {
  try {
    return await prisma.$transaction(async (tx) => {
      const village = await findVillage(tx, villageId);

      if (!village) return null;

      if (village.status === 'ARCHIVED') {
        throw makeError('Cannot modify an archived village', 409);
      }

      const existing = await tx.villageGeography.findUnique({
        where: { villageId: village.id }
      });

      if (existing) {
        throw makeError(
          'Geography record already exists for this village',
          409
        );
      }

      const geography = await tx.villageGeography.create({
        data: {
          ...data,
          villageId: village.id,
          nearbyVillages: data.nearbyVillages ?? [],
          nearbyCities: data.nearbyCities ?? []
        }
      });

      await tx.auditLog.create({
        data: {
          entityType: 'VillageGeography',
          entityId: geography.id,
          action: 'CREATE',
          userId,
          newData: auditSnapshot(geography)
        }
      });

      return geography;
    });
  } catch (error) {
    if (error.code === 'P2002') {
      throw makeError(
        'Geography record already exists for this village',
        409
      );
    }

    throw error;
  }
}

// PATCH - Update geography record
async function updateGeography(villageId, data, userId) {
  return prisma.$transaction(async (tx) => {
    const village = await findVillage(tx, villageId);

    if (!village) return null;

    if (village.status === 'ARCHIVED') {
      throw makeError('Cannot modify an archived village', 409);
    }

    const oldGeography = await tx.villageGeography.findUnique({
      where: { villageId: village.id }
    });

    if (!oldGeography) return null;

    const geography = await tx.villageGeography.update({
      where: { villageId: village.id },
      data
    });

    await tx.auditLog.create({
      data: {
        entityType: 'VillageGeography',
        entityId: geography.id,
        action: 'UPDATE',
        userId,
        oldData: auditSnapshot(oldGeography),
        newData: auditSnapshot(geography)
      }
    });

    return geography;
  });
}

module.exports = {
  getGeography,
  createGeography,
  updateGeography
};
