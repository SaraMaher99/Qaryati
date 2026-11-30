const express = require('express');
const router = express.Router({ mergeParams: true });

const controller = require('./population.controller');
const validate = require('../../middlewares/validate');

const {
  createPopulationSchema,
  updatePopulationSchema
} = require('./population.validation');

const {
  authenticate,
  optionalAuthenticate,
  authorize
} = require('../../middlewares/auth.middleware');

// GET - Population history
router.get(
  '/',
  optionalAuthenticate,
  controller.getPopulationHistory
);

// POST - Add population record
router.post(
  '/',
  authenticate,
  authorize('ADMIN', 'EDITOR'),
  validate(createPopulationSchema),
  controller.createPopulation
);

// PATCH - Update population record
router.patch(
  '/:recordId',
  authenticate,
  authorize('ADMIN', 'EDITOR'),
  validate(updatePopulationSchema),
  controller.updatePopulation
);

// GET - Population statistics using Raw SQL
router.get(
  '/statistics',
  optionalAuthenticate,
  controller.getPopulationStatistics
);

module.exports = router;
