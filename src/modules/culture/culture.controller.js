const service = require('./culture.service');

const canSeePrivate = (user) =>
  ['ADMIN', 'EDITOR', 'VERIFIER'].includes(user?.role);

// GET - Get village cultural characteristics
async function getCulture(req, res, next) {
  try {
    const cultures = await service.getCulture(
      req.params.villageId,
      canSeePrivate(req.user)
    );

    if (cultures === null) {
      return res.status(404).json({
        success: false,
        message: 'Village not found'
      });
    }

    return res.status(200).json({
      success: true,
      data: cultures
    });
  } catch (error) {
    next(error);
  }
}

// POST - Create cultural characteristic
async function createCulture(req, res, next) {
  try {
    const culture = await service.createCulture(
      req.params.villageId,
      res.locals.validated.body,
      req.user.id
    );

    if (!culture) {
      return res.status(404).json({
        success: false,
        message: 'Village not found'
      });
    }

    return res.status(201).json({
      success: true,
      message: 'Cultural characteristic created successfully',
      data: culture
    });
  } catch (error) {
    next(error);
  }
}

// PATCH - Update cultural characteristic
async function updateCulture(req, res, next) {
  try {
    const culture = await service.updateCulture(
      req.params.villageId,
      req.params.cultureId,
      res.locals.validated.body,
      req.user.id
    );

    if (!culture) {
      return res.status(404).json({
        success: false,
        message: 'Village or cultural characteristic not found'
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Cultural characteristic updated successfully',
      data: culture
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getCulture,
  createCulture,
  updateCulture
};