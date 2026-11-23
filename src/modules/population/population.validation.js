
const { z } = require('zod');

const populationBodySchema = z.object({
  population: z.number().int().min(0),
  year: z.number().int().min(1).max(new Date().getFullYear()),
  source: z.string().trim().min(1),
  referenceDate: z.iso.date().optional(),
  notes: z.string().trim().optional()
}).strict();

const createPopulationSchema = z.object({
  body: populationBodySchema
});

const updatePopulationSchema = z.object({
  body: populationBodySchema
    .partial()
    .refine(
      data => Object.keys(data).length > 0,
      { message: 'At least one field is required' }
    )
});

module.exports = {
  createPopulationSchema,
  updatePopulationSchema
};
