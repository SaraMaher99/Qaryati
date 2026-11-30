
const service = require('./geography.service');

// Only these roles can see villages that are not public
const canSeePrivate = (user) =>
  ['ADMIN', 'EDITOR', 'VERIFIER'].includes(user?.role);

// GET - Get village geography
async function getGeography(req, res, next) {
  try {
    const result = await service.getGeography(
      req.params.villageId,
      canSeePrivate(req.user)
    );

    if (!result) {
      return res.status(404).json({
        success: false,
        message: 'Village not found'
      });
    }

    return res.status(200).json({
      success: true,
      data: result.geography
    });
  } catch (error) {
    next(error);
  }
}

// POST - Create village geography
async function createGeography(req, res, next) {
  try {
    const data = res.locals.validated.body;

    const geography = await service.createGeography(
      req.params.villageId,
      data,
      req.user.id
    );

    if (!geography) {
      return res.status(404).json({
        success: false,
        message: 'Village not found'
      });
    }

    return res.status(201).json({
      success: true,
      message: 'Geography created successfully',
      data: geography
    });
  } catch (error) {
    next(error);
  }
}

// PATCH - Update village geography
async function updateGeography(req, res, next) {
  try {
    const data = res.locals.validated.body;

    const geography = await service.updateGeography(
      req.params.villageId,
      data,
      req.user.id
    );

    if (!geography) {
      return res.status(404).json({
        success: false,
        message: 'Village or geography record not found'
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Geography updated successfully',
      data: geography
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getGeography,
  createGeography,
  updateGeography
};
