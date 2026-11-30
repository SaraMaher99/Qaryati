
const service = require('./history.service');

// Only these roles can see villages that are not public
const canSeePrivate = (user) =>
  ['ADMIN', 'EDITOR', 'VERIFIER'].includes(user?.role);

// GET - Get historical events
async function getHistory(req, res, next) {
  try {
    const events = await service.getHistory(
      req.params.villageId,
      canSeePrivate(req.user)
    );

    if (events === null) {
      return res.status(404).json({
        success: false,
        message: 'Village not found'
      });
    }

    return res.status(200).json({
      success: true,
      data: events
    });
  } catch (error) {
    next(error);
  }
}

// POST - Create historical event
async function createHistory(req, res, next) {
  try {
    const event = await service.createHistory(
      req.params.villageId,
      res.locals.validated.body,
      req.user.id
    );

    if (!event) {
      return res.status(404).json({
        success: false,
        message: 'Village not found'
      });
    }

    return res.status(201).json({
      success: true,
      message: 'Historical event created successfully',
      data: event
    });
  } catch (error) {
    next(error);
  }
}

// PATCH - Update historical event
async function updateHistory(req, res, next) {
  try {
    const event = await service.updateHistory(
      req.params.villageId,
      req.params.eventId,
      res.locals.validated.body,
      req.user.id
    );

    if (!event) {
      return res.status(404).json({
        success: false,
        message: 'Village or historical event not found'
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Historical event updated successfully',
      data: event
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getHistory,
  createHistory,
  updateHistory
};
