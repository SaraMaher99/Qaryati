
const service = require('./geocoding.service');

// GET - Suggest geographic location for a village
async function getVillageLocationSuggestion(req, res, next) {
  try {
    const result = await service.getVillageLocationSuggestion(
      req.params.villageId
    );

    if (result === null) {
      return res.status(404).json({
        success: false,
        message: 'Village not found'
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Geocoding suggestion retrieved successfully',
      data: result
    });

  } catch (error) {
    next(error);
  }
}

module.exports = {
  getVillageLocationSuggestion
};
