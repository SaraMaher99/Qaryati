const express = require('express');
const router = express.Router({ mergeParams: true });

const controller = require('./agriculture.controller');
const validate = require('../../middlewares/validate');

const {
  createAgricultureSchema,
  updateAgricultureSchema
} = require('./agriculture.validation');

const {
  authenticate,
  optionalAuthenticate,
  authorize
} = require('../../middlewares/auth.middleware');

// GET - List agricultural products
router.get(
  '/',
  optionalAuthenticate,
  controller.getAgriculture
);

// POST - Create agricultural product
router.post(
  '/',
  authenticate,
  authorize('ADMIN', 'EDITOR'),
  validate(createAgricultureSchema),
  controller.createAgriculture
);

// PATCH - Update agricultural product
router.patch(
  '/:productId',
  authenticate,
  authorize('ADMIN', 'EDITOR'),
  validate(updateAgricultureSchema),
  controller.updateAgriculture
);

module.exports = router;