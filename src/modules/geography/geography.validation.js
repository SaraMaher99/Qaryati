
const { z } = require('zod');

const geographyBodySchema = z.object({
  latitude: z.number().min(-90).max(90).optional(),

  longitude: z.number().min(-180).max(180).optional(),

  locationDescriptionAr: z.string().trim().min(10).optional(),

  locationDescriptionEn: z.string().trim().min(10).optional(),

  elevation: z.number().int().min(-400).max(3000).optional(),

  landArea: z.number().positive().optional(),

  nearbyVillages: z.array(z.string().trim().min(1)).optional(),

  nearbyCities: z.array(z.string().trim().min(1)).optional()
}).strict();

const nonEmptyGeographySchema = geographyBodySchema.refine(
  data => Object.keys(data).length > 0,
  { message: 'At least one geography field is required' }
);

const createGeographySchema = z.object({
  body: nonEmptyGeographySchema
});

const updateGeographySchema = z.object({
  body: nonEmptyGeographySchema
});

module.exports = {
  createGeographySchema,
  updateGeographySchema
};
