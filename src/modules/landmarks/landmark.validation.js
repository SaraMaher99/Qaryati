
const { z } = require('zod');

const landmarkBodySchema = z.object({
  nameAr: z.string().trim().min(1),

  nameEn: z.string().trim().min(1).optional(),

  type: z.enum([
    'ARCHAEOLOGICAL',
    'SPRING',
    'RELIGIOUS_MOSQUE',
    'RELIGIOUS_CHURCH',
    'VIEWPOINT',
    'TRADITIONAL_BUILDING',
    'NATURAL',
    'SHRINE',
    'OTHER'
  ]),

  description: z.string().trim().min(1).optional(),

  latitude: z.number().min(-90).max(90).optional(),

  longitude: z.number().min(-180).max(180).optional(),

  source: z.string().trim().min(1).optional()
}).strict();

const createLandmarkSchema = z.object({
  body: landmarkBodySchema
});

const updateLandmarkSchema = z.object({
  body: landmarkBodySchema
    .partial()
    .refine(
      data => Object.keys(data).length > 0,
      { message: 'At least one field is required' }
    )
});

module.exports = {
  createLandmarkSchema,
  updateLandmarkSchema
};
