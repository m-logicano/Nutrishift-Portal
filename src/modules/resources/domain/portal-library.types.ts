import { z } from 'zod';
import {
  ENTITLEMENT_SOURCE_MODULES,
  PORTAL_LIBRARY_ACCESS_TYPES,
  PORTAL_LIBRARY_SOURCES,
  RESOURCE_DELIVERY_MODES,
} from '@/config/resources';

export const ResourceEntitlementSchema = z.object({
  id: z.string().min(1).max(64),
  tenantId: z.string().min(1).max(64),
  customerId: z.string().min(1).max(64),
  patientId: z.string().max(64).nullable().optional(),
  resourceId: z.string().min(1).max(64),
  sourceModule: z.enum(ENTITLEMENT_SOURCE_MODULES).default('manual'),
  allowDownload: z.boolean().default(true),
  grantedBy: z.string().min(1).max(120),
  grantedAt: z.string(),
  validUntil: z.string().max(10).nullable().optional(),
  revokedAt: z.string().nullable().optional(),
  revokedBy: z.string().max(120).nullable().optional(),
  metadata: z.record(z.string(), z.unknown()).default({}),
});
export type ResourceEntitlementDTO = z.infer<typeof ResourceEntitlementSchema>;

export const GrantResourceEntitlementInputSchema = z.object({
  customerId: z.string().trim().min(1).max(64),
  patientId: z.string().trim().max(64).nullable().optional(),
  resourceId: z.string().trim().min(1).max(64),
  sourceModule: z.enum(ENTITLEMENT_SOURCE_MODULES).default('manual'),
  allowDownload: z.boolean().default(true),
  grantedBy: z.string().trim().min(1).max(120),
  validUntil: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'validUntil must be YYYY-MM-DD')
    .nullable()
    .optional(),
  metadata: z.record(z.string(), z.unknown()).default({}),
});
export type GrantResourceEntitlementInput = z.infer<typeof GrantResourceEntitlementInputSchema>;

/**
 * Bilingual, delivery-mode-aware projection rendered inside the unified Patient Portal library grid.
 */
export interface PortalLibraryItem {
  readonly id: string;
  readonly resourceId: string;
  readonly source: (typeof PORTAL_LIBRARY_SOURCES)[number];
  readonly accessType: (typeof PORTAL_LIBRARY_ACCESS_TYPES)[number];
  readonly titleAr: string;
  readonly titleEn: string;
  readonly descriptionAr: string | null;
  readonly descriptionEn: string | null;
  readonly coverImageUrl: string | null;
  readonly date: string | null;
  readonly allowDownload: boolean;
  readonly deliveryMode: (typeof RESOURCE_DELIVERY_MODES)[number];
  readonly resourceKind?: string;
}
