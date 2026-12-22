import { z } from 'zod';
import {
  AI_CAPABILITIES,
  AI_CONFIG,
  AI_FIELD_TYPES,
  AI_PROTOCOL_FAMILIES,
  AI_STREAM_FORMATS,
  type AICapability,
  type AIFieldType,
  type AIProtocolFamily,
  type AIStreamFormat,
} from '@/config/ai';

export const AIProtocolFamilySchema = z.enum(AI_PROTOCOL_FAMILIES);
export const AICapabilitySchema = z.enum(AI_CAPABILITIES);
export const AIFieldTypeSchema = z.enum(AI_FIELD_TYPES);
export const AIStreamFormatSchema = z.enum(AI_STREAM_FORMATS);

const SafeDotKeyRegex = /^[a-zA-Z0-9_-]+(?:\.[a-zA-Z0-9_-]+)*$/;

function hasForbiddenSegment(dotKey: string): boolean {
  const segments = dotKey.split('.');
  return segments.some((seg) =>
    (AI_CONFIG.forbiddenPathSegments as readonly string[]).includes(seg)
  );
}

export const SafeFieldKeySchema = z
  .string()
  .trim()
  .min(1)
  .max(120)
  .regex(SafeDotKeyRegex, 'Field key must use safe alphanumeric or dot-path segments')
  .refine((val) => !hasForbiddenSegment(val), 'Forbidden prototype key segment in field key');

export const AIProviderFieldOptionSchema = z.object({
  value: z.string().min(1).max(120),
  labelEn: z.string().min(1).max(120),
  labelAr: z.string().min(1).max(120),
});
export type AIProviderFieldOption = z.infer<typeof AIProviderFieldOptionSchema>;

export const AIProviderFieldValidationSchema = z.object({
  minLength: z.number().int().nonnegative().optional(),
  maxLength: z.number().int().positive().optional(),
  pattern: z.string().max(300).optional(),
  min: z.number().optional(),
  max: z.number().optional(),
  enumOptions: z.array(AIProviderFieldOptionSchema).optional(),
});
export type AIProviderFieldValidation = z.infer<typeof AIProviderFieldValidationSchema>;

export const AIProviderFieldDescriptorSchema = z.object({
  key: SafeFieldKeySchema,
  labelEn: z.string().trim().min(1).max(120),
  labelAr: z.string().trim().min(1).max(120),
  fieldType: AIFieldTypeSchema,
  secret: z.boolean().default(false),
  required: z.boolean().default(false),
  defaultValue: z.unknown().optional(),
  placeholder: z.string().max(200).optional(),
  helpTextEn: z.string().max(400).optional(),
  helpTextAr: z.string().max(400).optional(),
  validation: AIProviderFieldValidationSchema.optional(),
});
export type AIProviderFieldDescriptor = z.infer<typeof AIProviderFieldDescriptorSchema>;

export const AIProviderAuthMappingSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('bearer_header'),
    credentialKey: SafeFieldKeySchema,
    headerName: z.string().trim().min(1).max(80).optional(),
  }),
  z.object({
    type: z.literal('header_key'),
    headerName: z.string().trim().min(1).max(80),
    credentialKey: SafeFieldKeySchema,
  }),
  z.object({
    type: z.literal('query_param'),
    paramName: z.string().trim().min(1).max(80),
    credentialKey: SafeFieldKeySchema,
  }),
  z.object({
    type: z.literal('none'),
  }),
]);
export type AIProviderAuthMapping = z.infer<typeof AIProviderAuthMappingSchema>;

export const AIProviderErrorMappingSchema = z.object({
  rateLimitStatuses: z.array(z.number().int().min(400).max(599)).optional(),
  authErrorStatuses: z.array(z.number().int().min(400).max(599)).optional(),
  rateLimitBodyPatterns: z.array(z.string().min(1).max(120)).optional(),
  messagePath: z.string().trim().min(1).max(180).optional(),
});
export type AIProviderErrorMapping = z.infer<typeof AIProviderErrorMappingSchema>;

export const AIProviderMappingConfigSchema = z.object({
  endpointPaths: z.object({
    textOrChat: z.string().trim().min(1).max(500),
    structuredJson: z.string().trim().min(1).max(500).optional(),
    modelsList: z.string().trim().min(1).max(500).optional(),
    healthCheck: z.string().trim().min(1).max(500).optional(),
  }),
  auth: AIProviderAuthMappingSchema,
  staticHeaders: z
    .record(z.string().min(1).max(80), z.string().max(500))
    .refine(
      (headers) => Object.keys(headers).length <= AI_CONFIG.security.maxStaticHeaders,
      `Static headers cannot exceed ${AI_CONFIG.security.maxStaticHeaders}`
    )
    .optional(),
  requestMapping: z.object({
    supportsStrictJsonSchema: z.boolean().optional(),
    bodyTemplate: z.record(z.string(), z.unknown()).optional(),
    structuredBodyTemplate: z.record(z.string(), z.unknown()).optional(),
  }),
  responseMapping: z.object({
    contentPath: z.string().trim().min(1).max(200),
    streamDeltaPath: z.string().trim().min(1).max(200).optional(),
    streamFormat: AIStreamFormatSchema.optional(),
    finishReasonPath: z.string().trim().min(1).max(200).optional(),
    promptTokensPath: z.string().trim().min(1).max(200).optional(),
    completionTokensPath: z.string().trim().min(1).max(200).optional(),
    totalTokensPath: z.string().trim().min(1).max(200).optional(),
    errorMessagePath: z.string().trim().min(1).max(200).optional(),
  }),
  errorMapping: AIProviderErrorMappingSchema.optional(),
  modelsDiscovery: z
    .object({
      listPath: z.string().trim().min(1).max(200),
      modelIdPath: z.string().trim().min(1).max(200),
      displayNamePath: z.string().trim().min(1).max(200).optional(),
    })
    .optional(),
  healthCheck: z.object({
    method: z.enum(['GET', 'POST']).default('GET'),
    path: z.string().trim().min(1).max(500),
    expectedStatuses: z.array(z.number().int().min(100).max(599)).min(1),
  }),
});
export type AIProviderMappingConfig = z.infer<typeof AIProviderMappingConfigSchema>;

export const AIModelCatalogEntrySchema = z.object({
  modelId: z.string().trim().min(1).max(140),
  displayName: z.string().trim().min(1).max(140),
  capabilities: z.array(AICapabilitySchema).optional(),
  contextWindow: z.number().int().positive().optional(),
  maxOutputTokens: z.number().int().positive().optional(),
  inputCostPer1M: z.number().nonnegative().optional(),
  outputCostPer1M: z.number().nonnegative().optional(),
});
export type AIModelCatalogEntry = z.infer<typeof AIModelCatalogEntrySchema>;

export const UpsertAIProviderInputSchema = z.object({
  id: z.string().trim().min(1).max(64).optional(),
  providerKey: z
    .string()
    .trim()
    .regex(/^[a-z0-9_]{2,64}$/, 'providerKey must be 2-64 lowercase alphanumeric or underscore characters'),
  displayName: z.string().trim().min(1).max(120),
  displayNameAr: z.string().trim().min(1).max(120),
  protocolFamily: AIProtocolFamilySchema,
  description: z.string().trim().max(500).nullable().optional(),
  isBuiltIn: z.boolean().optional(),
  isActive: z.boolean().default(true),
  credentialSchema: z
    .array(AIProviderFieldDescriptorSchema)
    .max(AI_CONFIG.security.maxSchemaFields),
  modelConfigSchema: z
    .array(AIProviderFieldDescriptorSchema)
    .max(AI_CONFIG.security.maxSchemaFields),
  mappingConfig: AIProviderMappingConfigSchema,
  availableModels: z.array(AIModelCatalogEntrySchema).min(1),
  capabilities: z.array(AICapabilitySchema).min(1),
});
export type UpsertAIProviderInput = z.infer<typeof UpsertAIProviderInputSchema>;

export interface AIProviderBlueprint {
  readonly id: string;
  readonly providerKey: string;
  readonly displayName: string;
  readonly displayNameAr: string;
  readonly protocolFamily: AIProtocolFamily;
  readonly description: string | null;
  readonly isBuiltIn: boolean;
  readonly isActive: boolean;
  readonly credentialSchema: readonly AIProviderFieldDescriptor[];
  readonly modelConfigSchema: readonly AIProviderFieldDescriptor[];
  readonly mappingConfig: AIProviderMappingConfig;
  readonly availableModels: readonly AIModelCatalogEntry[];
  readonly capabilities: readonly AICapability[];
  readonly createdAt?: string;
  readonly updatedAt?: string;
}

export type { AICapability, AIFieldType, AIProtocolFamily, AIStreamFormat };
