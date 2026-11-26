import { z } from 'zod';

export const SupportedCurrencySchema = z.enum(['EGP', 'SAR', 'AED', 'USD']);
export const PackageDurationSchema = z.union([z.literal(1), z.literal(3), z.literal(6), z.literal(12)]);
export const PackageKeySchema = z.enum(['basic', 'comprehensive', 'intensive', 'vip']);

export const DurationPriceBreakdownSchema = z.object({
  totalFormatted: z.string(),
  totalRaw: z.number().positive(),
  monthlyFormatted: z.string(),
  monthlyRaw: z.number().positive(),
  originalFormatted: z.string().optional(),
  originalRaw: z.number().optional(),
  discountPercent: z.number().nonnegative().optional(),
  badge: z.string().optional(),
});

export const PortalCarePackageSchema = z.object({
  id: z.string(),
  key: PackageKeySchema,
  title: z.string(),
  subtitle: z.string(),
  badge: z.string(),
  popular: z.boolean().default(false),
  features: z.array(z.string()),
  durations: z.record(
    z.string(),
    z.record(SupportedCurrencySchema, DurationPriceBreakdownSchema)
  ),
});

export type PortalCarePackage = z.infer<typeof PortalCarePackageSchema>;

export interface GetPortalCarePackagesOptions {
  lang?: 'ar' | 'en';
}

/**
 * Service Contract for fetching care packages from ERPNext.
 */
export interface CarePackagesServiceContract {
  getPortalCarePackages(options?: GetPortalCarePackagesOptions): Promise<PortalCarePackage[]>;
}
