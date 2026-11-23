
const { z } = require('zod');

const cultureBodySchema = z.object({
  category: z.string().trim().min(1),

  nameAr: z.string().trim().min(1),

  nameEn: z.string().trim().min(1).optional(),

  description: z.string().trim().min(1).optional()
}).strict();

const createCultureSchema = z.object({
  body: cultureBodySchema
});

const updateCultureSchema = z.object({
  body: cultureBodySchema
    .partial()
    .refine(
      data => Object.keys(data).length > 0,
      { message: 'At least one field is required' }
    )
});

module.exports = {
  createCultureSchema,
  updateCultureSchema
};
