
const prisma = require('../../config/prisma');

const PUBLIC_VILLAGE_STATUSES = ['PUBLISHED', 'VERIFIED'];

function findVillage(db, villageId, canSeePrivate = true) {
  const visibility = canSeePrivate
    ? {}
    : { status: { in: PUBLIC_VILLAGE_STATUSES } };

  return db.village.findFirst({
    where: {
      OR: [{ id: villageId }, { slug: villageId }],
      ...visibility
    },
    select: { id: true, status: true }
  });
}

function archivedVillageError() {
  const error = new Error('Cannot modify agriculture of an archived village');
  error.statusCode = 409;
  return error;
}

// Keep audit values JSON-compatible (including Date -> ISO string).
function auditValue(value) {
  return JSON.parse(JSON.stringify(value));
}

// All write operations share the same village and transaction checks.
function withWritableVillage(villageId, operation) {
  return prisma.$transaction(async (tx) => {
    const village = await findVillage(tx, villageId);
    if (!village) return null;
    if (village.status === 'ARCHIVED') throw archivedVillageError();

    return operation(tx, village.id);
  });
}

function logAgricultureChange(tx, action, product, userId, previous) {
  const auditData = {
    entityType: 'AgriculturalProduct',
    entityId: product.id,
    action,
    userId,
    newData: auditValue(product)
  };

  if (previous !== undefined) {
    auditData.oldData = auditValue(previous);
  }

  return tx.auditLog.create({ data: auditData });
}

async function getAgriculture(villageId, canSeePrivate = false) {
  const village = await findVillage(prisma, villageId, canSeePrivate);
  if (!village) return null;

  return prisma.agriculturalProduct.findMany({
    where: { villageId: village.id },
    orderBy: [{ isMajor: 'desc' }, { createdAt: 'desc' }]
  });
}

function createAgriculture(villageId, data, userId) {
  return withWritableVillage(villageId, async (tx, resolvedVillageId) => {
    const product = await tx.agriculturalProduct.create({
      data: { ...data, villageId: resolvedVillageId }
    });

    await logAgricultureChange(tx, 'CREATE', product, userId);
    return product;
  });
}

function updateAgriculture(villageId, productId, data, userId) {
  return withWritableVillage(villageId, async (tx, resolvedVillageId) => {
    const previous = await tx.agriculturalProduct.findFirst({
      where: { id: productId, villageId: resolvedVillageId }
    });
    if (!previous) return null;

    const product = await tx.agriculturalProduct.update({
      where: { id: productId },
      data
    });

    await logAgricultureChange(tx, 'UPDATE', product, userId, previous);
    return product;
  });
}

module.exports = { getAgriculture, createAgriculture, updateAgriculture };
