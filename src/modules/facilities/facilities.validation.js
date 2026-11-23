
const { z } = require('zod');
const { FacilityType } = require('@prisma/client');

const facilityBodySchema = z.object({
  nameAr: z.string().trim().min(1),
  nameEn: z.string().trim().min(1).optional(),
  type: z.enum(FacilityType),
  description: z.string().trim().min(1).optional()
}).strict();

const createFacilitySchema = z.object({
  body: facilityBodySchema
});

const updateFacilitySchema = z.object({
  body: facilityBodySchema.partial().refine(
    data => Object.keys(data).length > 0,
    { message: 'At least one field is required' }
  )
});

module.exports = {
  createFacilitySchema,
  updateFacilitySchema
};
