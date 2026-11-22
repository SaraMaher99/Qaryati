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
    latitude: z.number().optional(),
    longitude: z.number().optional(),
    elevation: z.number().int().optional(),
    landArea: z.number().optional(),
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
    status: z.enum(["DRAFT","PUBLISHED","VERIFIED"]).optional(),
    search: z.string().optional()
  })
});

module.exports = {
  createVillageSchema,
  queryVillageSchema,
  updateVillageSchema
};
