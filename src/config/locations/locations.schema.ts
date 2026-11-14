import { z } from 'zod';

export const CuratedCitySchema = z.object({
  name: z.string().min(1),
  nameAr: z.string().min(1),
  code: z.string().optional(),
});

export type CuratedCity = z.infer<typeof CuratedCitySchema>;

export const CuratedStateSchema = z.object({
  isoCode: z.string().min(1),
  name: z.string().min(1),
  nameAr: z.string().min(1),
  cities: z.array(CuratedCitySchema).min(1),
});

export type CuratedState = z.infer<typeof CuratedStateSchema>;

export const CuratedCountryDatasetSchema = z.object({
  countryCode: z.enum(['EG', 'SA']),
  countryName: z.string().min(1),
  countryNameAr: z.string().min(1),
  states: z.array(CuratedStateSchema).min(1),
});

export type CuratedCountryDataset = z.infer<typeof CuratedCountryDatasetSchema>;
