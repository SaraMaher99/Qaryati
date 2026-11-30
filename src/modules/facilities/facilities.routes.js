const express = require('express');
const router = express.Router({ mergeParams: true });

const controller = require('./facilities.controller');
const validate = require('../../middlewares/validate');

const {
  createFacilitySchema,
  updateFacilitySchema
} = require('./facilities.validation');

const {
  authenticate,
  optionalAuthenticate,
  authorize
} = require('../../middlewares/auth.middleware');

// GET - List public facilities
router.get(
  '/',
  optionalAuthenticate,
  controller.getFacilities
);

// POST - Create public facility
router.post(
  '/',
  authenticate,
  authorize('ADMIN', 'EDITOR'),
  validate(createFacilitySchema),
  controller.createFacility
);

// PATCH - Update public facility
router.patch(
  '/:facilityId',
  authenticate,
  authorize('ADMIN', 'EDITOR'),
  validate(updateFacilitySchema),
  controller.updateFacility
);

module.exports = router;
