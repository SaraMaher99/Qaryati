
const service = require('./population.service');

// GET - Population history
async function getPopulationHistory(req, res, next) {
  try {
    const records = await service.getPopulationHistory(
      req.params.villageId
    );

    if (records === null) {
      return res.status(404).json({
        success: false,
        message: 'Village not found'
      });
    }

    return res.status(200).json({
      success: true,
      data: records
    });

  } catch (error) {
    next(error);
  }
}

// POST - Create population record
async function createPopulation(req, res, next) {
  try {
    const data = res.locals.validated.body;

    const record = await service.createPopulation(
      req.params.villageId,
      data,
      req.user.id
    );

    if (!record) {
      return res.status(404).json({
        success: false,
        message: 'Village not found'
      });
    }

    return res.status(201).json({
      success: true,
      message: 'Population record created successfully',
      data: record
    });

  } catch (error) {
    next(error);
  }
}

// PATCH - Update population record
async function updatePopulation(req, res, next) {
  try {
    const data = res.locals.validated.body;

    const record = await service.updatePopulation(
      req.params.villageId,
      req.params.recordId,
      data,
      req.user.id
    );

    if (!record) {
      return res.status(404).json({
        success: false,
        message: 'Village or population record not found'
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Population record updated successfully',
      data: record
    });

  } catch (error) {
    next(error);
  }
}

async function getPopulationStatistics(req, res, next) {
  try {
    const statistics = await service.getPopulationStatistics(
      req.params.villageId
    );

    if (statistics === null) {
      return res.status(404).json({
        success: false,
        message: 'Village not found'
      });
    }

    return res.status(200).json({
      success: true,
      data: statistics
    });

  } catch (error) {
    next(error);
  }
}

module.exports = {
  getPopulationHistory,
  createPopulation,
  updatePopulation,
  getPopulationStatistics
};
