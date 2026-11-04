import { z } from 'zod';
import {
  CatalogServiceSchema,
  CompositePackageSchema,
  DoctorCustomizationSchema,
} from '@/modules/catalog/domain/catalog.types';

/**
 * Server Action Contract: Save or update an individual catalog service.
 */
export const SaveCatalogServiceInputSchema = CatalogServiceSchema;
export type SaveCatalogServiceInput = z.infer<typeof SaveCatalogServiceInputSchema>;

export const SaveCatalogServiceResponseSchema = z.object({
  success: z.boolean(),
  service: CatalogServiceSchema,
  message: z.string(),
});
export type SaveCatalogServiceResponse = z.infer<typeof SaveCatalogServiceResponseSchema>;

/**
 * Server Action Contract: Save or update a composite package.
 */
export const SaveCompositePackageInputSchema = CompositePackageSchema;
export type SaveCompositePackageInput = z.infer<typeof SaveCompositePackageInputSchema>;

export const SaveCompositePackageResponseSchema = z.object({
  success: z.boolean(),
  package: CompositePackageSchema,
  message: z.string(),
});
export type SaveCompositePackageResponse = z.infer<typeof SaveCompositePackageResponseSchema>;

/**
 * Server Action Contract: Save practitioner customization matrix.
 */
export const SaveDoctorCustomizationInputSchema = DoctorCustomizationSchema;
export type SaveDoctorCustomizationInput = z.infer<typeof SaveDoctorCustomizationInputSchema>;

export const SaveDoctorCustomizationResponseSchema = z.object({
  success: z.boolean(),
  practitioner_id: z.string(),
  message: z.string(),
});
export type SaveDoctorCustomizationResponse = z.infer<typeof SaveDoctorCustomizationResponseSchema>;
