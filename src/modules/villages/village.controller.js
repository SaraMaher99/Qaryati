
const service = require('./village.service');
const { paginatedResponse } = require('../../utils/pagination');

// GET - List all villages
async function listVillages(req, res, next) {
  try {
    const query = res.locals.validated.query;

    const { data, total, page, limit } =
await service.getAllVillages(
  query,
  ['ADMIN', 'EDITOR', 'VERIFIER'].includes(req.user?.role)
);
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
   const village = await service.getVillageById(
  req.params.id,
  ['ADMIN', 'EDITOR', 'VERIFIER'].includes(req.user?.role)
);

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

// PATCH - Update village
async function updateVillage(req, res, next) {
  try {
    const data = res.locals.validated.body;

    const village = await service.updateVillage(
      req.params.id,
      data,
      req.user.id
    );

    if (!village) {
      return res.status(404).json({
        success: false,
        message: "Village not found"
      });
    }

    return res.status(200).json({
      success: true,
      data: village
    });

  } catch (e) {
    next(e);
  }
}

// PATCH - Archive village
async function archiveVillage(req, res, next) {
  try {
    const village = await service.archiveVillage(
      req.params.id,
      req.user.id
    );

    if (!village) {
      return res.status(404).json({
        success: false,
        message: "Village not found"
      });
    }

    return res.status(200).json({
      success: true,
      message: "Village archived successfully",
      data: village
    });

  } catch (e) {
    next(e);
  }
}
// PATCH - Verify village
async function verifyVillage(req, res, next) {
  try {
    const village = await service.verifyVillage(
      req.params.id,
      req.user.id
    );

    if (!village) {
      return res.status(404).json({
        success: false,
        message: "Village not found"
      });
    }

    return res.status(200).json({
      success: true,
      message: "Village verified successfully",
      data: village
    });

  } catch (e) {
    next(e);
  }
}

// PATCH - Publish village
async function publishVillage(req, res, next) {
  try {
    const village = await service.publishVillage(
      req.params.id,
      req.user.id
    );

    if (!village) {
      return res.status(404).json({
        success: false,
        message: "Village not found"
      });
    }

    return res.status(200).json({
      success: true,
      message: "Village published successfully",
      data: village
    });

  } catch (e) {
    next(e);
  }
}
module.exports = {
  listVillages,
  getVillage,
  createVillage,
  updateVillage,
  archiveVillage,
  verifyVillage,
  publishVillage
};