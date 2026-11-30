const service = require('./facilities.service');

// Only these roles can see villages that are not public
const canSeePrivate = (user) =>
  ['ADMIN', 'EDITOR', 'VERIFIER'].includes(user?.role);

// GET - List public facilities
async function getFacilities(req, res, next) {
  try {
    const facilities = await service.getFacilities(
      req.params.villageId,
      canSeePrivate(req.user)
    );

    if (facilities === null) {
      return res.status(404).json({
        success: false,
        message: 'Village not found'
      });
    }

    return res.status(200).json({
      success: true,
      data: facilities
    });
  } catch (error) {
    next(error);
  }
}

// POST - Create public facility
async function createFacility(req, res, next) {
  try {
    const facility = await service.createFacility(
      req.params.villageId,
      res.locals.validated.body,
      req.user.id
    );

    if (!facility) {
      return res.status(404).json({
        success: false,
        message: 'Village not found'
      });
    }

    return res.status(201).json({
      success: true,
      message: 'Public facility created successfully',
      data: facility
    });
  } catch (error) {
    next(error);
  }
}

// PATCH - Update public facility
async function updateFacility(req, res, next) {
  try {
    const facility = await service.updateFacility(
      req.params.villageId,
      req.params.facilityId,
      res.locals.validated.body,
      req.user.id
    );

    if (!facility) {
      return res.status(404).json({
        success: false,
        message: 'Village or public facility not found'
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Public facility updated successfully',
      data: facility
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getFacilities,
  createFacility,
  updateFacility
};
