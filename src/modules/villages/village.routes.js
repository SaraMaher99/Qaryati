const agricultureRoutes = require('../agriculture/agriculture.routes');
const express = require('express');
const facilitiesRoutes = require('../facilities/facilities.routes');
const cultureRoutes = require('../culture/culture.routes');
const router = express.Router();
const geocodingRoutes = require('../../integrations/geocoding/geocoding.routes');
const landmarkRoutes = require('../landmarks/landmark.routes');
const populationRoutes = require('../population/population.routes');
const controller = require('./village.controller');
const validate = require('../../middlewares/validate');
const geographyRoutes = require('../geography/geography.routes');
const historyRoutes = require('../history/history.routes');
const {
  createVillageSchema,
  queryVillageSchema,
  updateVillageSchema
} = require('./village.validation');

const {
  authenticate,
  optionalAuthenticate,
  authorize
} = require('../../middlewares/auth.middleware');
// GET - List all villages
router.get(
  '/',
  optionalAuthenticate,
  validate(queryVillageSchema),
  controller.listVillages
);
// GET - Get village by ID or slug
router.get(
  '/:id',
  optionalAuthenticate,
  controller.getVillage
);

// POST - Create village
router.post(
  '/',
  authenticate,
  authorize('ADMIN', 'EDITOR'),
  validate(createVillageSchema),
  controller.createVillage
);

// PATCH - Archive village
router.patch(
  '/:id/archive',
  authenticate,
  authorize('ADMIN', 'EDITOR'),
  controller.archiveVillage
);

// PATCH - Update village
router.patch(
  '/:id',
  authenticate,
  authorize('ADMIN', 'EDITOR'),
  validate(updateVillageSchema),
  controller.updateVillage
);
// PATCH - Verify village (ADMIN or VERIFIER only)
router.patch(
  '/:id/verify',
  authenticate,
  authorize('ADMIN', 'VERIFIER'),
  controller.verifyVillage
);
// PATCH - Publish village (ADMIN or EDITOR)
router.patch(
  '/:id/publish',
  authenticate,
  authorize('ADMIN', 'EDITOR'),
  controller.publishVillage
);
// Population Records
router.use('/:villageId/population', populationRoutes);
router.use('/:villageId/geography', geographyRoutes);
router.use('/:villageId/history', historyRoutes);
router.use('/:villageId/landmarks', landmarkRoutes);
router.use('/:villageId/culture', cultureRoutes);
router.use('/:villageId/agriculture', agricultureRoutes);
router.use('/:villageId/facilities', facilitiesRoutes);
router.use('/:villageId/geocoding', geocodingRoutes);
module.exports = router;
