import { z } from 'zod';

/**
 * Shared Multimodal AI Structured Extractor Contract (Fixes F-06, F-07, F-10)
 * Location: src/modules/ai/structured-extractor.ts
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
  key: string;
  labelEn: string;
  labelAr: string;
  dataType: SemanticFieldScalarType;
  unit?: string;
  min?: number;
  max?: number;
  enumOptions?: readonly string[];
  aiExtractable: boolean;
}

export const ExtractionFailureCategorySchema = z.enum([
  'domain',         // Expected failure: unreadable scan, wrong document type, blank image
  'infrastructure', // Transient timeout/5xx (bounded retries exhausted) or HTTP 429 quota
  'unexpected',     // Schema violation or unhandled SDK defect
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

export interface ExtractionErrorDetail {
  category: ExtractionFailureCategory;
  code: ExtractionErrorCode;
  message: string;
  retryable: boolean;
  occurredAt: string;
}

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

export interface StructuredExtractionInput<TSchema extends z.ZodTypeAny> {
  fileBuffer: Buffer;
  mimeType: string;
  fieldDescriptors: readonly ExtractableFieldDescriptor[];
  responseSchema: TSchema;
  supplementaryHint?: string;
  traceContext: {
    module: 'service-reports' | 'investigations';
    entityId: string;
    templateOrPanelId: string;
  };
}

export interface IStructuredExtractor {
  extract<TSchema extends z.ZodTypeAny>(
    input: StructuredExtractionInput<TSchema>
  ): Promise<StructuredExtractionResult<z.infer<TSchema>>>;
}
