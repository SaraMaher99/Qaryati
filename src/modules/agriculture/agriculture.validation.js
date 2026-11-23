
const { z } = require('zod');

const agricultureBodySchema = z.object({
  nameAr: z.string().trim().min(1),

  nameEn: z.string().trim().min(1).optional(),

  category: z.string().trim().min(1),

  isMajor: z.boolean().optional(),

  season: z.string().trim().min(1).optional(),

  description: z.string().trim().min(1).optional()
}).strict();

const createAgricultureSchema = z.object({
  body: agricultureBodySchema
});

const updateAgricultureSchema = z.object({
  body: agricultureBodySchema
    .partial()
    .refine(
      data => Object.keys(data).length > 0,
      { message: 'At least one field is required' }
    )
});

module.exports = {
  createAgricultureSchema,
  updateAgricultureSchema
};
