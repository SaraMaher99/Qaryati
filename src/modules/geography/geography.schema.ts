import { z } from "zod";

export const geographySchema = z.object({
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
  locationDescriptionAr: z.string().min(10).optional(),
  elevation: z.number().int().min(-400).max(3000).optional(),
  landArea: z.number().positive().optional(),
  nearbyVillages: z.array(z.string()).optional(),
  nearbyCities: z.array(z.string()).optional(),
});