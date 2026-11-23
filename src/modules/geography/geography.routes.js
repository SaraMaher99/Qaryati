
const express = require('express');
const router = express.Router({ mergeParams: true });

const controller = require('./geography.controller');
const validate = require('../../middlewares/validate');

const {
  createGeographySchema,
  updateGeographySchema
} = require('./geography.validation');

const {
  authenticate,
  authorize
} = require('../../middlewares/auth.middleware');

// GET - Get village geography
router.get(
  '/',
  controller.getGeography
);

// POST - Create village geography
router.post(
  '/',
  authenticate,
  authorize('ADMIN', 'EDITOR'),
  validate(createGeographySchema),
  controller.createGeography
);

// PATCH - Update village geography
router.patch(
  '/',
  authenticate,
  authorize('ADMIN', 'EDITOR'),
  validate(updateGeographySchema),
  controller.updateGeography
);

module.exports = router;
