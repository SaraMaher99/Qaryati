const express = require('express');
const router = express.Router();

const controller = require('./village.controller');
const validate = require('../../middlewares/validate');

const { createVillageSchema, queryVillageSchema } = require('./village.validation');

// Authentication & Authorization
const { authenticate, authorize } = require('../../middlewares/auth.middleware');

// GET - List all villages
router.get('/', validate(queryVillageSchema), controller.listVillages);

// GET - Get village by ID
router.get('/:id', controller.getVillage);

// POST - Create village (ADMIN or EDITOR only)
router.post(
  '/',
  authenticate,
  authorize('ADMIN', 'EDITOR'),
  validate(createVillageSchema),
  controller.createVillage
);

module.exports = router;