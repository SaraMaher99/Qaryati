
const prisma = require('../../config/prisma');

const PUBLIC_STATUSES = ['PUBLISHED', 'VERIFIED'];

function villageFilter(villageId, privateAccess) {
  const where = {
    OR: [{ id: villageId }, { slug: villageId }]
  };

  if (!privateAccess) {
    where.status = { in: PUBLIC_STATUSES };
  }

  return where;
}

async function loadVillage(db, villageId, canSeePrivate = true) {
  return db.village.findFirst({
    where: villageFilter(villageId, canSeePrivate),
    select: { id: true, status: true }
  });
}

async function loadWritableVillage(db, villageId) {
  const village = await loadVillage(db, villageId);

  if (village?.status === 'ARCHIVED') {
    const error = new Error(
      'Cannot modify facilities of an archived village'
    );
    error.statusCode = 409;
    throw error;
  }

  return village;
}

function snapshot(value) {
  return JSON.parse(JSON.stringify(value));
}

function logFacilityChange(tx, action, userId, facility, oldFacility) {
  const data = {
    entityType: 'PublicFacility',
    entityId: facility.id,
    action,
    userId,
    newData: snapshot(facility)
  };

  if (oldFacility !== undefined) {
    data.oldData = snapshot(oldFacility);
  }

  return tx.auditLog.create({ data });
}

// GET - List public facilities
async function getFacilities(villageId, canSeePrivate = false) {
  const village = await loadVillage(prisma, villageId, canSeePrivate);
  if (!village) return null;

  return prisma.publicFacility.findMany({
    where: { villageId: village.id },
    orderBy: { createdAt: 'desc' }
  });
}

// POST - Create public facility
async function createFacility(villageId, data, userId) {
  return prisma.$transaction(async (tx) => {
    const village = await loadWritableVillage(tx, villageId);
    if (!village) return null;

    const facility = await tx.publicFacility.create({
      data: { ...data, villageId: village.id }
    });

    await logFacilityChange(tx, 'CREATE', userId, facility);
    return facility;
  });
}

// PATCH - Update public facility
async function updateFacility(villageId, facilityId, data, userId) {
  return prisma.$transaction(async (tx) => {
    const village = await loadWritableVillage(tx, villageId);
    if (!village) return null;

    const oldFacility = await tx.publicFacility.findFirst({
      where: { id: facilityId, villageId: village.id }
    });
    if (!oldFacility) return null;

    const facility = await tx.publicFacility.update({
      where: { id: facilityId },
      data
    });

    await logFacilityChange(
      tx,
      'UPDATE',
      userId,
      facility,
      oldFacility
    );

    return facility;
  });
}

module.exports = {
  getFacilities,
  createFacility,
  updateFacility
};
