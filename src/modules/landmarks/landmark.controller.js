const service = require('./landmark.service');

// Only these roles can see villages that are not public
const canSeePrivate = (user) =>
  ['ADMIN', 'EDITOR', 'VERIFIER'].includes(user?.role);

// GET - Get village landmarks
async function getLandmarks(req, res, next) {
  try {
    const landmarks = await service.getLandmarks(
      req.params.villageId,
      canSeePrivate(req.user)
    );

    if (landmarks === null) {
      return res.status(404).json({
        success: false,
        message: 'Village not found'
      });
    }

    return res.status(200).json({
      success: true,
      data: landmarks
    });
  } catch (error) {
    next(error);
  }
}

// POST - Create landmark
async function createLandmark(req, res, next) {
  try {
    const landmark = await service.createLandmark(
      req.params.villageId,
      res.locals.validated.body,
      req.user.id
    );

    if (!landmark) {
      return res.status(404).json({
        success: false,
        message: 'Village not found'
      });
    }

    return res.status(201).json({
      success: true,
      message: 'Landmark created successfully',
      data: landmark
    });
  } catch (error) {
    next(error);
  }
}

// PATCH - Update landmark
async function updateLandmark(req, res, next) {
  try {
    const landmark = await service.updateLandmark(
      req.params.villageId,
      req.params.landmarkId,
      res.locals.validated.body,
      req.user.id
    );

    if (!landmark) {
      return res.status(404).json({
        success: false,
        message: 'Village or landmark not found'
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Landmark updated successfully',
      data: landmark
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getLandmarks,
  createLandmark,
  updateLandmark
};
