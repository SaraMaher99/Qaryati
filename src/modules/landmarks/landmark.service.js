
const prisma = require('../../config/prisma');

function auditSnapshot(data) {
  return JSON.parse(JSON.stringify(data));
}

function makeError(message, statusCode) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

async function findVillage(db, villageId) {
  return db.village.findFirst({
    where: {
      OR: [
        { id: villageId },
        { slug: villageId }
      ]
    },
    select: {
      id: true,
      status: true
    }
  });
}

// GET - Get landmarks for a village
async function getLandmarks(villageId) {
  const village = await findVillage(prisma, villageId);

  if (!village) return null;

  return prisma.landmark.findMany({
    where: { villageId: village.id },
    orderBy: { createdAt: 'desc' }
  });
}

// POST - Create a landmark
async function createLandmark(villageId, data, userId) {
  return prisma.$transaction(async (tx) => {
    const village = await findVillage(tx, villageId);

    if (!village) return null;

    if (village.status === 'ARCHIVED') {
      throw makeError(
        'Cannot modify landmarks of an archived village',
        409
      );
    }

    const landmark = await tx.landmark.create({
      data: {
        ...data,
        villageId: village.id
      }
    });

    await tx.auditLog.create({
      data: {
        entityType: 'Landmark',
        entityId: landmark.id,
        action: 'CREATE',
        userId,
        newData: auditSnapshot(landmark)
      }
    });

    return landmark;
  });
}

// PATCH - Update a landmark
async function updateLandmark(
  villageId,
  landmarkId,
  data,
  userId
) {
  return prisma.$transaction(async (tx) => {
    const village = await findVillage(tx, villageId);

    if (!village) return null;

    if (village.status === 'ARCHIVED') {
      throw makeError(
        'Cannot modify landmarks of an archived village',
        409
      );
    }

    const oldLandmark = await tx.landmark.findFirst({
      where: {
        id: landmarkId,
        villageId: village.id
      }
    });

    if (!oldLandmark) return null;

    const landmark = await tx.landmark.update({
      where: { id: landmarkId },
      data
    });

    await tx.auditLog.create({
      data: {
        entityType: 'Landmark',
        entityId: landmark.id,
        action: 'UPDATE',
        userId,
        oldData: auditSnapshot(oldLandmark),
        newData: auditSnapshot(landmark)
      }
    });

    return landmark;
  });
}

module.exports = {
  getLandmarks,
  createLandmark,
  updateLandmark
};
