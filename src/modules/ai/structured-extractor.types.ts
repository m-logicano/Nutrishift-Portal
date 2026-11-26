import { z } from 'zod';

/**
 * Shared Multimodal AI Structured Extractor contracts and failure taxonomy.
 */
export const ExtractionConfidenceSchema = z.enum(['high', 'medium', 'low']);
export type ExtractionConfidence = z.infer<typeof ExtractionConfidenceSchema>;

export const SemanticFieldScalarTypeSchema = z.enum([
  'integer',
  'decimal',
  'percentage',
  'ratio',
  'string',
  'enum',
  'date',
]);
export type SemanticFieldScalarType = z.infer<typeof SemanticFieldScalarTypeSchema>;

export interface ExtractableFieldDescriptor {
  readonly key: string;
  readonly labelEn: string;
  readonly labelAr: string;
  readonly dataType: SemanticFieldScalarType;
  readonly unit?: string;
  readonly min?: number;
  readonly max?: number;
  readonly enumOptions?: readonly string[];
  readonly aiExtractable: boolean;
}

export const ExtractionFailureCategorySchema = z.enum([
  'domain',
  'infrastructure',
  'unexpected',
]);
export type ExtractionFailureCategory = z.infer<typeof ExtractionFailureCategorySchema>;

export const ExtractionErrorCodeSchema = z.enum([
  'UNREADABLE_DOCUMENT',
  'EMPTY_EXTRACTION',
  'SCHEMA_VALIDATION_FAILED',
  'QUOTA_EXCEEDED',
  'UPSTREAM_TIMEOUT',
  'UNEXPECTED_ERROR',
]);
export type ExtractionErrorCode = z.infer<typeof ExtractionErrorCodeSchema>;

export const ExtractionErrorDetailSchema = z.object({
  category: ExtractionFailureCategorySchema,
  code: ExtractionErrorCodeSchema,
  message: z.string().min(1),
  retryable: z.boolean(),
  occurredAt: z.string().min(1),
});
export type ExtractionErrorDetail = z.infer<typeof ExtractionErrorDetailSchema>;

export interface ExtractedFieldEnvelope<TValue = unknown> {
  value: TValue | null;
  confidence: ExtractionConfidence;
  sourceSnippet: string | null;
}

export type StructuredExtractionOutput<TFields extends Record<string, unknown>> = {
  [K in keyof TFields]: ExtractedFieldEnvelope<TFields[K]>;
};

export type StructuredExtractionResult<TFields extends Record<string, unknown>> =
  | {
      ok: true;
      fields: StructuredExtractionOutput<TFields>;
      rawModel: string;
      latencyMs: number;
    }
  | {
      ok: false;
      error: ExtractionErrorDetail;
    };

export interface ResolvedAIProfile {
  readonly profileKey: string;
  readonly provider: 'google_gemini';
  readonly modelName: string;
  readonly temperature: number;
  readonly timeoutMs: number;
  readonly maxTransientRetries: number;
}

export interface MediaAttachmentInput {
  readonly fileBuffer: Buffer;
  readonly mimeType: string;
}

export interface StructuredExtractionInput<TSchema extends z.ZodType<Record<string, unknown>>> {
  readonly fileBuffer: Buffer;
  readonly mimeType: string;
  readonly fieldDescriptors: readonly ExtractableFieldDescriptor[];
  readonly responseSchema: TSchema;
  readonly supplementaryHint?: string;
  readonly profile?: ResolvedAIProfile;
  readonly traceContext: {
    readonly module: 'service-reports' | 'investigations';
    readonly entityId: string;
    readonly templateOrPanelId: string;
  };
}

export interface DynamicSchemaExtractionInput<TSchema extends z.ZodType<Record<string, unknown>>> {
  readonly attachments: readonly MediaAttachmentInput[];
  readonly prompt: string;
  readonly responseSchema: TSchema;
  readonly profile: ResolvedAIProfile;
  readonly traceContext: {
    readonly module: 'service-reports' | 'investigations';
    readonly entityId: string;
    readonly templateOrPanelId: string;
  };
}

export type DynamicSchemaExtractionResult<TOutput> =
  | {
      ok: true;
      data: TOutput;
      rawModel: string;
      latencyMs: number;
    }
  | {
      ok: false;
      error: ExtractionErrorDetail;
    };

export interface IStructuredExtractor {
  extract<TSchema extends z.ZodType<Record<string, unknown>>>(
    input: StructuredExtractionInput<TSchema>
  ): Promise<StructuredExtractionResult<z.infer<TSchema>>>;

  extractDynamic<TSchema extends z.ZodType<Record<string, unknown>>>(
    input: DynamicSchemaExtractionInput<TSchema>
  ): Promise<DynamicSchemaExtractionResult<z.infer<TSchema>>>;
}
