const service = require('./agriculture.service');

const canSeePrivate = (user) =>
  ['ADMIN', 'EDITOR', 'VERIFIER'].includes(user?.role);

// GET - List agricultural products
async function getAgriculture(req, res, next) {
  try {
    const products = await service.getAgriculture(
      req.params.villageId,
      canSeePrivate(req.user)
    );

    if (products === null) {
      return res.status(404).json({
        success: false,
        message: 'Village not found'
      });
    }

    return res.status(200).json({
      success: true,
      data: products
    });
  } catch (error) {
    next(error);
  }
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