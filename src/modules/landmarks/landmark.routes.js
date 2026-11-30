const express = require('express');
const router = express.Router({ mergeParams: true });

const controller = require('./landmark.controller');
const validate = require('../../middlewares/validate');

const {
  createLandmarkSchema,
  updateLandmarkSchema
} = require('./landmark.validation');

const {
  authenticate,
  optionalAuthenticate,
  authorize
} = require('../../middlewares/auth.middleware');

// GET - List village landmarks
router.get(
  '/',
  optionalAuthenticate,
  controller.getLandmarks
);

// POST - Create a landmark
router.post(
  '/',
  authenticate,
  authorize('ADMIN', 'EDITOR'),
  validate(createLandmarkSchema),
  controller.createLandmark
);

// PATCH - Update a landmark
router.patch(
  '/:landmarkId',
  authenticate,
  authorize('ADMIN', 'EDITOR'),
  validate(updateLandmarkSchema),
  controller.updateLandmark
);

module.exports = router;
