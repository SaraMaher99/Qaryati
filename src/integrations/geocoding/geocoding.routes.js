
const express = require('express');

const router = express.Router({
  mergeParams: true
});

const controller = require('./geocoding.controller');

const {
  authenticate,
  authorize
} = require('../../middlewares/auth.middleware');

// GET - Suggest village location using external API
router.get(
  '/',
  authenticate,
  authorize('ADMIN', 'EDITOR'),
  controller.getVillageLocationSuggestion
);

module.exports = router;
