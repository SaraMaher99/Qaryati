
const { z } = require('zod');

const historyBodySchema = z.object({
  titleAr: z.string().trim().min(1),
  titleEn: z.string().trim().min(1).optional(),
  description: z.string().trim().min(1),
  eventDate: z.iso.date().optional(),
  eventYear: z.number().int().min(1).max(new Date().getFullYear()).optional(),
  source: z.string().trim().min(1).optional()
}).strict();

const createHistorySchema = z.object({
  body: historyBodySchema
});

const updateHistorySchema = z.object({
  body: historyBodySchema
    .partial()
    .refine(
      data => Object.keys(data).length > 0,
      { message: 'At least one field is required' }
    )
});

module.exports = {
  createHistorySchema,
  updateHistorySchema
};
