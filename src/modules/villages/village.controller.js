const service = require('./village.service');
const { paginatedResponse } = require('../../utils/pagination');

// GET - List all villages
async function listVillages(req, res, next) {
  try {
    const query = res.locals.validated.query;

    const { data, total, page, limit } =
      await service.getAllVillages(query);

    return res.json(
      paginatedResponse(data, total, page, limit)
    );

  } catch (e) {
    next(e);
  }
}

// GET - Get village by ID or slug
async function getVillage(req, res, next) {
  try {
    const village = await service.getVillageById(req.params.id);

    if (!village) {
      return res.status(404).json({
        success: false,
        message: "Village not found"
      });
    }

    return res.json({
      success: true,
      data: village
    });

  } catch (e) {
    next(e);
  }
}

// POST - Create village
async function createVillage(req, res, next) {
  try {
    const data = res.locals.validated.body;

    const village = await service.createVillage(
      data,
      req.user.id
    );

    return res.status(201).json({
      success: true,
      data: village
    });

  } catch (e) {
    next(e);
  }
}

module.exports = {
  listVillages,
  getVillage,
  createVillage
};