const { z } = require('zod');
const governorates = ["JENIN","TUBAS","TULKARM","NABLUS","QALQILYA","SALFIT","RAMALLAH","JERICHO","JERUSALEM","BETHLEHEM","HEBRON","GAZA_NORTH","GAZA","DEIR_AL_BALAH","KHAN_YOUNIS","RAFAH"];

const createVillageSchema = z.object({
  body: z.object({
    currentNameAr: z.string().min(2),
    currentNameEn: z.string().optional(),
    meaningOrigin: z.string().optional(),
    historicalOverview: z.string().trim().min(1).optional(),
    historicalOverviewSource: z.string().trim().min(1).optional(),
    governorate: z.enum(governorates),
    municipalRelation: z.string().optional(),
    locationDescription: z.string().optional(),
    latitude: z.number().min(-90).max(90).optional(),
    longitude: z.number().min(-180).max(180).optional(),
    elevation: z.number().int().optional(),
    landArea: z.number().min(0).optional(),
    alternativeNames: z.array(z.object({
      nameAr: z.string(),
      nameEn: z.string().optional(),
      type: z.enum(["ALTERNATIVE","TRANSLITERATION","FORMER","HISTORICAL"])
    })).optional()
  })
});


const createBodySchema = createVillageSchema.shape.body;

const excludedFields = [
  'alternativeNames',
  'status',
  'slug',
  'id',
  'createdById',
  'verifiedById'
];

const omitMask = Object.fromEntries(
  excludedFields
    .filter(field => field in createBodySchema.shape)
    .map(field => [field, true])
);

const updateVillageSchema = z.object({
  body: createBodySchema
    .omit(omitMask)
    .partial()
    .strict()
    .refine(
      data => Object.keys(data).length > 0,
      { message: "At least one field is required" }
    )
});


const queryVillageSchema = z.object({
  query: z.object({
    page: z.string().optional(),
    limit: z.string().optional(),
    sortBy: z.enum(["currentNameAr","currentNameEn","governorate","createdAt","elevation"]).optional(),
    sortOrder: z.enum(["asc","desc"]).optional(),
    governorate: z.enum(governorates).optional(),
    // ARCHIVED is only visible to ADMIN, EDITOR and VERIFIER. For other
    // callers the list service already restricts results to
    // PUBLISHED and VERIFIED villages, so they get an empty list.
    status: z.enum(["DRAFT","PUBLISHED","VERIFIED","ARCHIVED"]).optional(),
    search: z.string().optional()
  })
});

module.exports = {
  createVillageSchema,
  queryVillageSchema,
  updateVillageSchema
};
