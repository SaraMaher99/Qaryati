const express = require('express');
const router = express.Router();

const controller = require('./auth.controller');

const validate = require('../../middlewares/validate');

const {
  registerSchema,
  loginSchema
} = require('./auth.validation');

// Register a new user
router.post(
  '/register',
  validate(registerSchema),
  controller.register
);

// Login user
router.post(
  '/login',
  validate(loginSchema),
  controller.login
);

module.exports = router;