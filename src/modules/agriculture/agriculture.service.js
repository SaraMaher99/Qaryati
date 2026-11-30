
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

// GET - Get agricultural products for a village
async function getAgriculture(villageId, canSeePrivate = false) {
  const village = await findVillage(prisma, villageId, canSeePrivate);

  if (!village) return null;

  return prisma.agriculturalProduct.findMany({
    where: { villageId: village.id },
    orderBy: [
      { isMajor: 'desc' },
      { createdAt: 'desc' }
    ]
  });
}

// POST - Create agricultural product
async function createAgriculture(villageId, data, userId) {
  return prisma.$transaction(async (tx) => {
    const village = await findVillage(tx, villageId);

    if (!village) return null;

    if (village.status === 'ARCHIVED') {
      throw makeError(
        'Cannot modify agriculture of an archived village',
        409
      );
    }

    const product = await tx.agriculturalProduct.create({
      data: {
        ...data,
        villageId: village.id
      }
    });

    await tx.auditLog.create({
      data: {
        entityType: 'AgriculturalProduct',
        entityId: product.id,
        action: 'CREATE',
        userId,
        newData: auditSnapshot(product)
      }
    });

    return product;
  });
}

// PATCH - Update agricultural product
async function updateAgriculture(villageId, productId, data, userId) {
  return prisma.$transaction(async (tx) => {
    const village = await findVillage(tx, villageId);

    if (!village) return null;

    if (village.status === 'ARCHIVED') {
      throw makeError(
        'Cannot modify agriculture of an archived village',
        409
      );
    }

    const previousProduct = await tx.agriculturalProduct.findFirst({
      where: {
        id: productId,
        villageId: village.id
      }
    });

    if (!previousProduct) return null;

    const product = await tx.agriculturalProduct.update({
      where: { id: productId },
      data
    });

    await tx.auditLog.create({
      data: {
        entityType: 'AgriculturalProduct',
        entityId: product.id,
        action: 'UPDATE',
        userId,
        oldData: auditSnapshot(previousProduct),
        newData: auditSnapshot(product)
      }
    });

    return product;
  });
}

module.exports = {
  getAgriculture,
  createAgriculture,
  updateAgriculture
};
