const service = require('./agriculture.service');

const canSeePrivate = (user) =>
  ['ADMIN', 'EDITOR', 'VERIFIER'].includes(user?.role);

// GET - List agricultural products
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
async function createAgriculture(req, res, next) {
  try {
    const product = await service.createAgriculture(
      req.params.villageId,
      res.locals.validated.body,
      req.user.id
    );

    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Village not found'
      });
    }

    return res.status(201).json({
      success: true,
      message: 'Agricultural product created successfully',
      data: product
    });
  } catch (error) {
    next(error);
  }
}

// PATCH - Update agricultural product
async function updateAgriculture(req, res, next) {
  try {
    const product = await service.updateAgriculture(
      req.params.villageId,
      req.params.productId,
      res.locals.validated.body,
      req.user.id
    );

    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Village or agricultural product not found'
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Agricultural product updated successfully',
      data: product
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getAgriculture,
  createAgriculture,
  updateAgriculture
};