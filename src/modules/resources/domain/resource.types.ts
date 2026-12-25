import { z } from 'zod';
import {
  REGISTERED_ASSET_KINDS,
  RESOURCE_CATEGORY_ICON_KEYS,
  RESOURCE_CATEGORY_TONES,
  RESOURCE_CONFIG,
  RESOURCE_DELIVERY_MODES,
  RESOURCE_PROVIDER_KEYS,
  TEMPLATE_CHANNELS,
  VARIANT_MATCH_DIMENSIONS,
} from '@/config/resources';
import { SafeResourceUrlSchema } from './resource-url.validator';

export const ResourceRefSchema = z.object({
  providerKey: z.enum(RESOURCE_PROVIDER_KEYS),
  resourceId: z.string().trim().min(1).max(128),
});
export type ResourceRef = z.infer<typeof ResourceRefSchema>;

export const ResourceCategorySchema = z.object({
  id: z.string().min(1).max(64),
  tenantId: z.string().min(1).max(64),
  parentId: z.string().max(64).nullable().optional(),
  slug: z.string().trim().min(1).max(64),
  nameAr: z.string().trim().min(1).max(120),
  nameEn: z.string().trim().min(1).max(120),
  descriptionAr: z.string().max(500).nullable().optional(),
  descriptionEn: z.string().max(500).nullable().optional(),
  iconKey: z.enum(RESOURCE_CATEGORY_ICON_KEYS).default('folder'),
  colorTone: z.enum(RESOURCE_CATEGORY_TONES).default('forest'),
  sortOrder: z.number().int().min(0).default(100),
  isActive: z.boolean().default(true),
  createdBy: z.string().max(120).nullable().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type ResourceCategoryDTO = z.infer<typeof ResourceCategorySchema>;

export const UpsertResourceCategoryInputSchema = z.object({
  id: z.string().trim().min(1).max(64).optional(),
  parentId: z.string().trim().max(64).nullable().optional(),
  slug: z
    .string()
    .trim()
    .min(1)
    .max(64)
    .regex(/^[a-z0-9-]+$/, 'Slug must contain lowercase letters, numbers, or hyphens only'),
  nameAr: z.string().trim().min(1).max(120),
  nameEn: z.string().trim().min(1).max(120),
  descriptionAr: z.string().trim().max(500).nullable().optional(),
  descriptionEn: z.string().trim().max(500).nullable().optional(),
  iconKey: z.enum(RESOURCE_CATEGORY_ICON_KEYS).default('folder'),
  colorTone: z.enum(RESOURCE_CATEGORY_TONES).default('forest'),
  sortOrder: z.number().int().min(0).default(100),
  isActive: z.boolean().default(true),
});
export type UpsertResourceCategoryInput = z.infer<typeof UpsertResourceCategoryInputSchema>;

export const ResourceVariantSchema = z.object({
  id: z.string().min(1).max(64),
  resourceId: z.string().min(1).max(64),
  tenantId: z.string().min(1).max(64),
  variantKey: z.string().trim().min(1).max(64),
  labelAr: z.string().trim().min(1).max(120),
  labelEn: z.string().trim().min(1).max(120),
  matchDimension: z.enum(VARIANT_MATCH_DIMENSIONS).default('sex'),
  matchValue: z.string().trim().min(1).max(120),
  url: SafeResourceUrlSchema.nullable().optional(),
  storageFileId: z.string().max(128).nullable().optional(),
  priority: z.number().int().min(0).default(10),
  isActive: z.boolean().default(true),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type ResourceVariantDTO = z.infer<typeof ResourceVariantSchema>;

export const ResourceVariantInputSchema = z.object({
  variantKey: z
    .string()
    .trim()
    .min(1)
    .max(64)
    .regex(/^[a-zA-Z0-9_-]+$/, 'Variant key may only use letters, numbers, hyphens, or underscores'),
  labelAr: z.string().trim().min(1).max(120),
  labelEn: z.string().trim().min(1).max(120),
  matchDimension: z.enum(VARIANT_MATCH_DIMENSIONS).default('sex'),
  matchValue: z.string().trim().min(1).max(120),
  url: SafeResourceUrlSchema,
  storageFileId: z.string().trim().max(128).nullable().optional(),
  priority: z.number().int().min(0).default(10),
  isActive: z.boolean().default(true),
});
export type ResourceVariantInput = z.infer<typeof ResourceVariantInputSchema>;

export const RegisteredAssetSchema = z.object({
  id: z.string().min(1).max(64),
  tenantId: z.string().min(1).max(64),
  categoryId: z.string().min(1).max(64),
  slug: z.string().trim().min(1).max(RESOURCE_CONFIG.validation.maxSlugLength),
  resourceKind: z.enum(REGISTERED_ASSET_KINDS).default('guide'),
  titleAr: z.string().trim().min(1).max(RESOURCE_CONFIG.validation.maxTitleLength),
  titleEn: z.string().trim().min(1).max(RESOURCE_CONFIG.validation.maxTitleLength),
  descriptionAr: z.string().max(RESOURCE_CONFIG.validation.maxDescriptionLength).nullable().optional(),
  descriptionEn: z.string().max(RESOURCE_CONFIG.validation.maxDescriptionLength).nullable().optional(),
  tags: z.array(z.string()).default([]),
  defaultUrl: SafeResourceUrlSchema.nullable().optional(),
  storageFileId: z.string().max(128).nullable().optional(),
  deliveryMode: z.enum(RESOURCE_DELIVERY_MODES).default('direct_download'),
  autoConvertDriveUrl: z.boolean().default(true),
  defaultTemplateId: z.string().max(64).nullable().optional(),
  metadata: z.record(z.string(), z.unknown()).default({}),
  isActive: z.boolean().default(true),
  version: z.number().int().min(1).default(1),
  createdBy: z.string().max(120).nullable().optional(),
  updatedBy: z.string().max(120).nullable().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
  variants: z.array(ResourceVariantSchema).default([]),
});
export type RegisteredAssetDTO = z.infer<typeof RegisteredAssetSchema>;

export const UpsertRegisteredAssetInputSchema = z.object({
  id: z.string().trim().min(1).max(64).optional(),
  expectedVersion: z.number().int().min(1).optional(),
  categoryId: z.string().trim().min(1).max(64),
  slug: z
    .string()
    .trim()
    .min(1)
    .max(RESOURCE_CONFIG.validation.maxSlugLength)
    .regex(/^[a-z0-9-]+$/, 'Slug must contain lowercase letters, numbers, or hyphens only'),
  resourceKind: z.enum(REGISTERED_ASSET_KINDS).default('guide'),
  titleAr: z.string().trim().min(1).max(RESOURCE_CONFIG.validation.maxTitleLength),
  titleEn: z.string().trim().min(1).max(RESOURCE_CONFIG.validation.maxTitleLength),
  descriptionAr: z.string().trim().max(RESOURCE_CONFIG.validation.maxDescriptionLength).nullable().optional(),
  descriptionEn: z.string().trim().max(RESOURCE_CONFIG.validation.maxDescriptionLength).nullable().optional(),
  tags: z.array(z.string().trim().min(1).max(RESOURCE_CONFIG.validation.maxTagLength)).max(RESOURCE_CONFIG.validation.maxTagsCount).default([]),
  defaultUrl: SafeResourceUrlSchema.nullable().optional(),
  storageFileId: z.string().trim().max(128).nullable().optional(),
  deliveryMode: z.enum(RESOURCE_DELIVERY_MODES).default('direct_download'),
  autoConvertDriveUrl: z.boolean().default(true),
  defaultTemplateId: z.string().trim().max(64).nullable().optional(),
  metadata: z.record(z.string(), z.unknown()).default({}),
  isActive: z.boolean().default(true),
  variants: z.array(ResourceVariantInputSchema).max(RESOURCE_CONFIG.validation.maxVariantsCount).default([]),
});
export type UpsertRegisteredAssetInput = z.infer<typeof UpsertRegisteredAssetInputSchema>;

export const MessageTemplateSchema = z.object({
  id: z.string().min(1).max(64),
  tenantId: z.string().min(1).max(64),
  categoryId: z.string().max(64).nullable().optional(),
  slug: z.string().trim().min(1).max(RESOURCE_CONFIG.validation.maxSlugLength),
  titleAr: z.string().trim().min(1).max(RESOURCE_CONFIG.validation.maxTitleLength),
  titleEn: z.string().trim().min(1).max(RESOURCE_CONFIG.validation.maxTitleLength),
  supportedChannels: z.array(z.enum(TEMPLATE_CHANNELS)).min(1),
  subjectAr: z.string().max(RESOURCE_CONFIG.validation.maxSubjectLength).nullable().optional(),
  subjectEn: z.string().max(RESOURCE_CONFIG.validation.maxSubjectLength).nullable().optional(),
  bodyAr: z.string().min(1).max(RESOURCE_CONFIG.validation.maxTemplateBodyLength),
  bodyEn: z.string().min(1).max(RESOURCE_CONFIG.validation.maxTemplateBodyLength),
  metaTemplateName: z.string().max(128).nullable().optional(),
  defaultResourceRef: ResourceRefSchema.nullable().optional(),
  variablesHint: z.array(z.string()).default([]),
  isActive: z.boolean().default(true),
  version: z.number().int().min(1).default(1),
  createdBy: z.string().max(120).nullable().optional(),
  updatedBy: z.string().max(120).nullable().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type MessageTemplateDTO = z.infer<typeof MessageTemplateSchema>;

export const UpsertMessageTemplateInputSchema = z.object({
  id: z.string().trim().min(1).max(64).optional(),
  expectedVersion: z.number().int().min(1).optional(),
  categoryId: z.string().trim().max(64).nullable().optional(),
  slug: z
    .string()
    .trim()
    .min(1)
    .max(RESOURCE_CONFIG.validation.maxSlugLength)
    .regex(/^[a-z0-9-]+$/, 'Slug must contain lowercase letters, numbers, or hyphens only'),
  titleAr: z.string().trim().min(1).max(RESOURCE_CONFIG.validation.maxTitleLength),
  titleEn: z.string().trim().min(1).max(RESOURCE_CONFIG.validation.maxTitleLength),
  supportedChannels: z.array(z.enum(TEMPLATE_CHANNELS)).min(1),
  subjectAr: z.string().trim().max(RESOURCE_CONFIG.validation.maxSubjectLength).nullable().optional(),
  subjectEn: z.string().trim().max(RESOURCE_CONFIG.validation.maxSubjectLength).nullable().optional(),
  bodyAr: z.string().trim().min(1).max(RESOURCE_CONFIG.validation.maxTemplateBodyLength),
  bodyEn: z.string().trim().min(1).max(RESOURCE_CONFIG.validation.maxTemplateBodyLength),
  metaTemplateName: z.string().trim().max(128).nullable().optional(),
  defaultResourceRef: ResourceRefSchema.nullable().optional(),
  variablesHint: z.array(z.string().trim().min(1).max(64)).default([]),
  isActive: z.boolean().default(true),
});
export type UpsertMessageTemplateInput = z.infer<typeof UpsertMessageTemplateInputSchema>;

export interface UnifiedResourceCatalogItem {
  readonly ref: ResourceRef;
  readonly categorySlug: string;
  readonly categoryLabelAr: string;
  readonly categoryLabelEn: string;
  readonly titleAr: string;
  readonly titleEn: string;
  readonly descriptionAr: string | null;
  readonly descriptionEn: string | null;
  readonly tags: readonly string[];
  readonly deliveryMode: (typeof RESOURCE_DELIVERY_MODES)[number];
  readonly supportsVariants: boolean;
  readonly supportsEntitlementGrant: boolean;
  readonly defaultTemplateId: string | null;
  readonly isActive: boolean;
  readonly sourceBadge: string;
  readonly resourceKind?: string;
}

export interface ResourceResolutionContext {
  readonly tenantId: string;
  readonly patientId: string;
  readonly customerId?: string | null;
  readonly patientName: string;
  readonly patientPhone?: string | null;
  readonly patientEmail?: string | null;
  readonly patientSex?: string | null;
  readonly primaryGoal?: string | null;
  readonly planTier?: string | null;
  readonly appointmentId?: string | null;
  readonly locale: 'ar' | 'en';
  readonly customSelectorValue?: string | null;
  readonly actorId: string;
}

export interface ResolvedResourcePayload {
  readonly ref: ResourceRef;
  readonly title: string;
  readonly url: string | null;
  readonly directDownloadUrl: string | null;
  readonly suggestedSubject: string | null;
  readonly suggestedMessage: string | null;
  readonly matchedVariantKey: string | null;
  readonly variantMatched: boolean;
  readonly deliveryMode: (typeof RESOURCE_DELIVERY_MODES)[number];
  readonly entitlementAvailable: boolean;
  readonly attachmentFilename: string | null;
  readonly metadata: Record<string, unknown>;
}

export interface ResourceWorkflowUsage {
  readonly workflowId: string;
  readonly workflowName: string;
  readonly isActive: boolean;
  readonly nodeIds: readonly string[];
}
