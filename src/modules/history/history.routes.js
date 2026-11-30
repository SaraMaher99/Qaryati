const express = require('express');
const router = express.Router({ mergeParams: true });

const controller = require('./history.controller');
const validate = require('../../middlewares/validate');

const {
  createHistorySchema,
  updateHistorySchema
} = require('./history.validation');

const {
  authenticate,
  optionalAuthenticate,
  authorize
} = require('../../middlewares/auth.middleware');

// GET - Get historical events
router.get(
  '/',
  optionalAuthenticate,
  controller.getHistory
);

// POST - Create historical event
router.post(
  '/',
  authenticate,
  authorize('ADMIN', 'EDITOR'),
  validate(createHistorySchema),
  controller.createHistory
);

// PATCH - Update historical event
router.patch(
  '/:eventId',
  authenticate,
  authorize('ADMIN', 'EDITOR'),
  validate(updateHistorySchema),
  controller.updateHistory
);

module.exports = router;
