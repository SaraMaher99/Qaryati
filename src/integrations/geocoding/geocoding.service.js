
const prisma = require('../../config/prisma');

const {
  geocodeVillage
} = require('./nominatim.provider');

// Get a suggested geographic location for a village
async function getVillageLocationSuggestion(villageId) {

  // Find village using ID or slug
  const village = await prisma.village.findFirst({
    where: {
      OR: [
        { id: villageId },
        { slug: villageId }
      ]
    },
    select: {
      id: true,
      currentNameAr: true,
      currentNameEn: true,
      governorate: true
    }
  });

  if (!village) {
    return null;
  }

  // Prefer English name when available
  const searchName =
    village.currentNameEn?.trim() ||
    village.currentNameAr;

  // Call external provider
  const location = await geocodeVillage(searchName);

  return {
    villageId: village.id,
    villageName: village.currentNameAr,
    governorate: village.governorate,
    location
  };
}

module.exports = {
  getVillageLocationSuggestion
};
