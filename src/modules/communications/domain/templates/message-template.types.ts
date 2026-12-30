import { z } from 'zod';
import {
  MESSAGE_TEMPLATES_CONFIG,
  SYSTEM_TEMPLATE_KEYS,
  TEMPLATE_DIRECTIONS,
  TEMPLATE_FORMAT_MODES,
  TEMPLATE_OWNER_MODULES,
  TEMPLATE_SCALAR_KINDS,
  type SystemTemplateKey,
  type TemplateDirection,
  type TemplateOwnerModule,
  type TemplateScalarKind,
} from '@/config/message-templates';
import {
  RESOURCE_PROVIDER_KEYS,
  TEMPLATE_CHANNELS,
  type PatientCommunicationChannel,
} from '@/config/resources';

export const TemplateLocaleSchema = z.enum(MESSAGE_TEMPLATES_CONFIG.supportedLocales);
export type TemplateLocale = z.infer<typeof TemplateLocaleSchema>;

export const TemplateResourceRefSchema = z.object({
  providerKey: z.enum(RESOURCE_PROVIDER_KEYS),
  resourceId: z.string().trim().min(1).max(128),
});
export type TemplateResourceRef = z.infer<typeof TemplateResourceRefSchema>;

export const MetaLanguageMapSchema = z.object({
  ar: z.string().trim().min(2).max(24).optional(),
  en: z.string().trim().min(2).max(24).optional(),
});
export type MetaLanguageMap = z.infer<typeof MetaLanguageMapSchema>;

export const TemplateChannelOverrideSchema = z.object({
  id: z.string().min(1).max(64).optional(),
  channel: z.enum(TEMPLATE_CHANNELS),
  formatMode: z.enum(TEMPLATE_FORMAT_MODES).default('plain_text'),
  subjectAr: z.string().max(MESSAGE_TEMPLATES_CONFIG.validation.maxSubjectLength).nullable().optional(),
  subjectEn: z.string().max(MESSAGE_TEMPLATES_CONFIG.validation.maxSubjectLength).nullable().optional(),
  bodyAr: z.string().max(MESSAGE_TEMPLATES_CONFIG.validation.maxHtmlBodyLength).nullable().optional(),
  bodyEn: z.string().max(MESSAGE_TEMPLATES_CONFIG.validation.maxHtmlBodyLength).nullable().optional(),
  metaTemplateName: z
    .string()
    .max(MESSAGE_TEMPLATES_CONFIG.validation.maxMetaTemplateNameLength)
    .nullable()
    .optional(),
  metaLanguageAr: z.string().max(24).nullable().optional(),
  metaLanguageEn: z.string().max(24).nullable().optional(),
  metaVariableOrder: z.array(z.string().trim().min(1).max(64)).nullable().optional(),
  isActive: z.boolean().default(true),
  updatedBy: z.string().max(120).nullable().optional(),
  updatedAt: z.string().optional(),
});
export type TemplateChannelOverrideDTO = z.infer<typeof TemplateChannelOverrideSchema>;

export const MessageTemplateSchema = z.object({
  id: z.string().min(1).max(64),
  tenantId: z.string().min(1).max(64),
  categoryId: z.string().max(64).nullable().optional(),
  slug: z.string().trim().min(1).max(MESSAGE_TEMPLATES_CONFIG.validation.maxSlugLength),
  templateKey: z.string().trim().max(MESSAGE_TEMPLATES_CONFIG.validation.maxKeyLength).nullable().optional(),
  isSystem: z.boolean().default(false),
  ownerModule: z.enum(TEMPLATE_OWNER_MODULES).default('communications'),
  direction: z.enum(TEMPLATE_DIRECTIONS).default('outbound_clinic_to_patient'),
  titleAr: z.string().trim().min(1).max(MESSAGE_TEMPLATES_CONFIG.validation.maxTitleLength),
  titleEn: z.string().trim().min(1).max(MESSAGE_TEMPLATES_CONFIG.validation.maxTitleLength),
  supportedChannels: z.array(z.enum(TEMPLATE_CHANNELS)).min(1),
  subjectAr: z.string().max(MESSAGE_TEMPLATES_CONFIG.validation.maxSubjectLength).nullable().optional(),
  subjectEn: z.string().max(MESSAGE_TEMPLATES_CONFIG.validation.maxSubjectLength).nullable().optional(),
  bodyAr: z.string().min(1).max(MESSAGE_TEMPLATES_CONFIG.validation.maxBodyLength),
  bodyEn: z.string().min(1).max(MESSAGE_TEMPLATES_CONFIG.validation.maxBodyLength),
  metaTemplateName: z
    .string()
    .max(MESSAGE_TEMPLATES_CONFIG.validation.maxMetaTemplateNameLength)
    .nullable()
    .optional(),
  metaLanguageMap: MetaLanguageMapSchema.nullable().optional(),
  metaVariableOrder: z.array(z.string().trim().min(1).max(64)).nullable().optional(),
  defaultResourceRef: TemplateResourceRefSchema.nullable().optional(),
  variablesHint: z.array(z.string()).default([]),
  requiredVariables: z.array(z.string()).default([]),
  channelOverrides: z.array(TemplateChannelOverrideSchema).default([]),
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
    .max(MESSAGE_TEMPLATES_CONFIG.validation.maxSlugLength)
    .regex(/^[a-z0-9-]+$/, 'Slug must contain lowercase letters, numbers, or hyphens only'),
  templateKey: z
    .string()
    .trim()
    .max(MESSAGE_TEMPLATES_CONFIG.validation.maxKeyLength)
    .regex(/^[a-z0-9._-]+$/, 'Template key may only use lowercase letters, numbers, dots, underscores, or hyphens')
    .nullable()
    .optional(),
  ownerModule: z.enum(TEMPLATE_OWNER_MODULES).default('communications'),
  direction: z.enum(TEMPLATE_DIRECTIONS).default('outbound_clinic_to_patient'),
  titleAr: z.string().trim().min(1).max(MESSAGE_TEMPLATES_CONFIG.validation.maxTitleLength),
  titleEn: z.string().trim().min(1).max(MESSAGE_TEMPLATES_CONFIG.validation.maxTitleLength),
  supportedChannels: z.array(z.enum(TEMPLATE_CHANNELS)).min(1),
  subjectAr: z.string().trim().max(MESSAGE_TEMPLATES_CONFIG.validation.maxSubjectLength).nullable().optional(),
  subjectEn: z.string().trim().max(MESSAGE_TEMPLATES_CONFIG.validation.maxSubjectLength).nullable().optional(),
  bodyAr: z.string().trim().min(1).max(MESSAGE_TEMPLATES_CONFIG.validation.maxBodyLength),
  bodyEn: z.string().trim().min(1).max(MESSAGE_TEMPLATES_CONFIG.validation.maxBodyLength),
  metaTemplateName: z
    .string()
    .trim()
    .max(MESSAGE_TEMPLATES_CONFIG.validation.maxMetaTemplateNameLength)
    .nullable()
    .optional(),
  metaLanguageMap: MetaLanguageMapSchema.nullable().optional(),
  metaVariableOrder: z.array(z.string().trim().min(1).max(64)).nullable().optional(),
  defaultResourceRef: TemplateResourceRefSchema.nullable().optional(),
  variablesHint: z.array(z.string().trim().min(1).max(64)).default([]),
  requiredVariables: z.array(z.string().trim().min(1).max(64)).default([]),
  channelOverrides: z.array(TemplateChannelOverrideSchema).default([]),
  isActive: z.boolean().default(true),
  changeReason: z
    .string()
    .trim()
    .max(MESSAGE_TEMPLATES_CONFIG.validation.maxChangeReasonLength)
    .nullable()
    .optional(),
});
export type UpsertMessageTemplateInput = z.infer<typeof UpsertMessageTemplateInputSchema>;

export const TemplateRevisionSchema = z.object({
  id: z.string().min(1).max(64),
  templateId: z.string().min(1).max(64),
  tenantId: z.string().min(1).max(64),
  version: z.number().int().min(1),
  snapshot: z.record(z.string(), z.unknown()),
  changedFields: z.array(z.string()),
  changeReason: z.string().nullable().optional(),
  actorId: z.string().min(1).max(120),
  actorRole: z.string().max(64).nullable().optional(),
  createdAt: z.string(),
});
export type TemplateRevisionDTO = z.infer<typeof TemplateRevisionSchema>;

export interface TemplateVariableDefinition {
  readonly key: string;
  readonly required: boolean;
  readonly scalarKind: TemplateScalarKind;
  readonly redactInAudit?: boolean;
  readonly labelAr: string;
  readonly labelEn: string;
  readonly sampleValueAr: string;
  readonly sampleValueEn: string;
}

export interface SystemTemplateContract {
  readonly key: SystemTemplateKey;
  readonly slug: string;
  readonly ownerModule: TemplateOwnerModule;
  readonly direction: TemplateDirection;
  readonly supportedChannels: readonly PatientCommunicationChannel[];
  readonly titleAr: string;
  readonly titleEn: string;
  readonly subjectAr: string | null;
  readonly subjectEn: string | null;
  readonly bodyAr: string;
  readonly bodyEn: string;
  readonly variables: readonly TemplateVariableDefinition[];
}

export interface MetaHsmDispatchPayload {
  readonly templateName: string;
  readonly languageCode: string;
  readonly positionalParameters: readonly string[];
}

export interface SmsSegmentInfo {
  readonly encoding: 'gsm' | 'unicode';
  readonly charCount: number;
  readonly segmentCount: number;
  readonly exceedsSingleSegment: boolean;
}

export interface RenderedMessageDTO {
  readonly sourceTemplateId: string;
  readonly sourceTemplateKey: string | null;
  readonly sourceTemplateSlug: string;
  readonly sourceTemplateVersion: number;
  readonly channel: PatientCommunicationChannel;
  readonly locale: TemplateLocale;
  readonly usedOverride: boolean;
  readonly subject: string;
  /** Carrier-facing message body (HTML for email, plain text for WhatsApp/SMS/Telegram/In-App). */
  readonly body: string;
  /** Audit-safe body with sensitive tokens (e.g., OTP codes) masked. */
  readonly auditBody: string;
  /** Plain-text representation (without HTML email wrapper). */
  readonly plainTextBody: string;
  /** Populated when channel is `email`. */
  readonly htmlBody?: string;
  /** Populated when WhatsApp Meta HSM mapping is active on the template/override. */
  readonly metaHsm?: MetaHsmDispatchPayload | null;
  /** Populated when channel is `sms`. */
  readonly smsMetrics?: SmsSegmentInfo;
}

export interface TemplateValidationIssue {
  readonly severity: 'error' | 'warning';
  readonly code:
    | 'MISSING_REQUIRED_VARIABLE'
    | 'UNKNOWN_VARIABLE'
    | 'INVALID_META_VARIABLE'
    | 'SMS_MULTI_SEGMENT'
    | 'EMPTY_OVERRIDE_BODY';
  readonly field: string;
  readonly variable?: string;
  readonly message: string;
}

export interface TemplateValidationResult {
  readonly valid: boolean;
  readonly errors: readonly TemplateValidationIssue[];
  readonly warnings: readonly TemplateValidationIssue[];
  readonly smsMetricsAr?: SmsSegmentInfo;
  readonly smsMetricsEn?: SmsSegmentInfo;
}

export interface TemplateUsageReferenceDTO {
  readonly sourceType: 'system_contract' | 'workflow' | 'registered_asset' | 'assessment_form';
  readonly id: string;
  readonly name: string;
  readonly isActive: boolean;
  readonly detail?: string;
}

export interface TemplateUsageSummaryDTO {
  readonly templateId: string;
  readonly templateKey: string | null;
  readonly ownerModule: TemplateOwnerModule;
  readonly references: readonly TemplateUsageReferenceDTO[];
  readonly activeBlockingCount: number;
}

export interface TemplateActorContext {
  readonly actorId: string;
  readonly actorRole?: string | null;
}

export interface TemplateListFilter {
  readonly activeOnly?: boolean;
  readonly ownerModule?: TemplateOwnerModule;
  readonly direction?: TemplateDirection;
  readonly channel?: PatientCommunicationChannel;
  readonly isSystem?: boolean;
  readonly search?: string;
}

export const SystemTemplateKeySchema = z.enum(SYSTEM_TEMPLATE_KEYS);
export const TemplateScalarKindSchema = z.enum(TEMPLATE_SCALAR_KINDS);

// ============================================================================
// Typed Domain Errors (Fail Loud — Principle §1)
// ============================================================================

export class TemplateNotFoundError extends Error {
  constructor(identifier: string, tenantId?: string) {
    super(
      `[MessageTemplates] Template "${identifier}" not found${tenantId ? ` for tenant "${tenantId}"` : ''}. Run "pnpm seed:templates" if this is a system template.`
    );
    this.name = 'TemplateNotFoundError';
  }
}

export class MissingTemplateVariablesError extends Error {
  constructor(
    public readonly templateIdentifier: string,
    public readonly missingKeys: readonly string[]
  ) {
    super(
      `[MessageTemplates] Missing required variable(s) [${missingKeys.join(', ')}] while rendering "${templateIdentifier}".`
    );
    this.name = 'MissingTemplateVariablesError';
  }
}

export class TemplateValidationError extends Error {
  constructor(
    message: string,
    public readonly issues: readonly TemplateValidationIssue[]
  ) {
    super(`[MessageTemplates] ${message}`);
    this.name = 'TemplateValidationError';
  }
}

export class SystemTemplateProtectedError extends Error {
  constructor(templateKey: string, action: string) {
    super(
      `[MessageTemplates] System template "${templateKey}" is protected and cannot be ${action}.`
    );
    this.name = 'SystemTemplateProtectedError';
  }
}

export class TemplateConflictError extends Error {
  constructor(message: string) {
    super(`[MessageTemplates] ${message}`);
    this.name = 'TemplateConflictError';
  }
}

export class TemplateInUseError extends Error {
  constructor(
    public readonly templateId: string,
    public readonly references: readonly string[]
  ) {
    super(
      `[MessageTemplates] Template "${templateId}" is referenced by active items: ${references.join(', ')}.`
    );
    this.name = 'TemplateInUseError';
  }
}
