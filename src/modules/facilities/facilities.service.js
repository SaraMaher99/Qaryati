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

// GET - List public facilities
async function getFacilities(villageId, canSeePrivate = false) {
  const village = await findVillage(prisma, villageId, canSeePrivate);

  if (!village) return null;

  return prisma.publicFacility.findMany({
    where: {
      villageId: village.id
    },
    orderBy: {
      createdAt: 'desc'
    }
  });
}

// POST - Create public facility
async function createFacility(villageId, data, userId) {
  return prisma.$transaction(async (tx) => {
    const village = await findVillage(tx, villageId);

    if (!village) return null;

    if (village.status === 'ARCHIVED') {
      throw makeError(
        'Cannot modify facilities of an archived village',
        409
      );
    }

    const facility = await tx.publicFacility.create({
      data: {
        ...data,
        villageId: village.id
      }
    });

    await tx.auditLog.create({
      data: {
        entityType: 'PublicFacility',
        entityId: facility.id,
        action: 'CREATE',
        userId,
        newData: auditSnapshot(facility)
      }
    });

    return facility;
  });
}

// PATCH - Update public facility
async function updateFacility(villageId, facilityId, data, userId) {
  return prisma.$transaction(async (tx) => {
    const village = await findVillage(tx, villageId);

    if (!village) return null;

    if (village.status === 'ARCHIVED') {
      throw makeError(
        'Cannot modify facilities of an archived village',
        409
      );
    }

    const oldFacility = await tx.publicFacility.findFirst({
      where: {
        id: facilityId,
        villageId: village.id
      }
    });

    if (!oldFacility) return null;

    const facility = await tx.publicFacility.update({
      where: {
        id: facilityId
      },
      data
    });

    await tx.auditLog.create({
      data: {
        entityType: 'PublicFacility',
        entityId: facility.id,
        action: 'UPDATE',
        userId,
        oldData: auditSnapshot(oldFacility),
        newData: auditSnapshot(facility)
      }
    });

    return facility;
  });
}

module.exports = {
  getFacilities,
  createFacility,
  updateFacility
};
