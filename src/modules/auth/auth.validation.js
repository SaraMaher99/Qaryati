const { z } = require('zod');

// Register Validation
const registerSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2).max(100),

    email: z.string().trim().toLowerCase().email(),

    password: z.string().min(8).max(72)
  }).strict()
});

// Login Validation
const loginSchema = z.object({
  body: z.object({
    email: z.string().trim().toLowerCase().email(),

    password: z.string().min(1)
  }).strict()
});

module.exports = {
  registerSchema,
  loginSchema
};