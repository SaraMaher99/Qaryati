const express = require('express');
const router = express.Router({ mergeParams: true });

const controller = require('./culture.controller');
const validate = require('../../middlewares/validate');

const {
  createCultureSchema,
  updateCultureSchema
} = require('./culture.validation');

const {
  authenticate,
  optionalAuthenticate,
  authorize
} = require('../../middlewares/auth.middleware');

// GET - List village cultural characteristics
router.get(
  '/',
  optionalAuthenticate,
  controller.getCulture
);

// POST - Create cultural characteristic
router.post(
  '/',
  authenticate,
  authorize('ADMIN', 'EDITOR'),
  validate(createCultureSchema),
  controller.createCulture
);

// PATCH - Update cultural characteristic
router.patch(
  '/:cultureId',
  authenticate,
  authorize('ADMIN', 'EDITOR'),
  validate(updateCultureSchema),
  controller.updateCulture
);

module.exports = router;