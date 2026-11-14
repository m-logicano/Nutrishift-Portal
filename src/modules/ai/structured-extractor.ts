import * as Sentry from '@sentry/nextjs';
import { createPartFromBase64, GoogleGenAI, type ContentListUnion } from '@google/genai';
import { z } from 'zod';
import { DIAGNOSTICS_CONFIG } from '@/config/diagnostics';
import { formatMariaDbDateTime } from '@/server/db/schema';
import {
  buildExtractionEnvelopeSchema,
  buildStructuredExtractionPrompt,
} from './extraction-prompt.builder';
import type {
  ExtractedFieldEnvelope,
  ExtractionErrorCode,
  ExtractionErrorDetail,
  ExtractionFailureCategory,
  IStructuredExtractor,
  StructuredExtractionInput,
  StructuredExtractionOutput,
  StructuredExtractionResult,
} from './structured-extractor.types';

export * from './structured-extractor.types';

export interface StructuredExtractorDeps {
  readonly generateContent?: (params: {
    model: string;
    contents: ContentListUnion;
    config: {
      responseMimeType: string;
      responseJsonSchema: unknown;
      abortSignal: AbortSignal;
    };
  }) => Promise<{ text?: string }>;
  readonly sleep?: (ms: number) => Promise<void>;
}

const defaultSleep = (ms: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms));

function createDefaultGenerateContent(): NonNullable<StructuredExtractorDeps['generateContent']> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey.trim().length === 0) {
    throw new Error('GEMINI_API_KEY environment variable is required for structured AI extraction.');
  }
  const ai = new GoogleGenAI({ apiKey });
  return async (params) => {
    const response = await ai.models.generateContent(params);
    return { text: response.text };
  };
}

function getHttpStatus(error: unknown): number | null {
  if (typeof error === 'object' && error !== null && 'status' in error) {
    const raw = (error as { status?: unknown }).status;
    return typeof raw === 'number' && Number.isFinite(raw) ? raw : null;
  }
  return null;
}

function isQuotaError(error: unknown): boolean {
  const status = getHttpStatus(error);
  if (status === 429) {
    return true;
  }
  const msg = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
  return msg.includes('resource_exhausted') || msg.includes('429');
}

function isNonRetryableClientError(error: unknown): boolean {
  const status = getHttpStatus(error);
  return status !== null && DIAGNOSTICS_CONFIG.ai.failFastHttpStatusCodes.includes(status as 429 | 400 | 401 | 403);
}

function isTransientError(error: unknown): boolean {
  if (isQuotaError(error) || isNonRetryableClientError(error)) {
    return false;
  }
  const status = getHttpStatus(error);
  if (status !== null && status >= 500) {
    return true;
  }
  if (error instanceof Error) {
    const name = error.name.toLowerCase();
    const msg = error.message.toLowerCase();
    return (
      name.includes('abort') ||
      name.includes('timeout') ||
      msg.includes('timeout') ||
      msg.includes('econnreset') ||
      msg.includes('network')
    );
  }
  return false;
}

function buildErrorDetail(
  category: ExtractionFailureCategory,
  code: ExtractionErrorCode,
  message: string,
  retryable: boolean
): ExtractionErrorDetail {
  return {
    category,
    code,
    message,
    retryable,
    occurredAt: formatMariaDbDateTime(new Date()),
  };
}

function captureInfraOrUnexpectedError(
  error: unknown,
  detail: ExtractionErrorDetail,
  traceContext: StructuredExtractionInput<z.ZodType<Record<string, unknown>>>['traceContext']
): void {
  if (detail.category === 'domain') {
    return;
  }
  Sentry.captureException(error instanceof Error ? error : new Error(detail.message), {
    tags: {
      module: traceContext.module,
      extractionErrorCode: detail.code,
      extractionCategory: detail.category,
    },
    extra: {
      entityId: traceContext.entityId,
      templateOrPanelId: traceContext.templateOrPanelId,
    },
  });
}

function classifyFailure(error: unknown): ExtractionErrorDetail {
  const message = error instanceof Error ? error.message : String(error);
  if (isQuotaError(error)) {
    return buildErrorDetail('infrastructure', 'QUOTA_EXCEEDED', message, true);
  }
  if (isTransientError(error)) {
    return buildErrorDetail('infrastructure', 'UPSTREAM_TIMEOUT', message, true);
  }
  return buildErrorDetail('unexpected', 'UNEXPECTED_ERROR', message, false);
}

function hasAnyPopulatedField(fields: Record<string, ExtractedFieldEnvelope>): boolean {
  return Object.values(fields).some(
    (entry) => entry.value !== null && entry.value !== undefined && entry.value !== ''
  );
}

function parseRawModelJson(
  rawText: string | undefined
): { ok: true; data: unknown } | { ok: false; error: ExtractionErrorDetail } {
  if (!rawText || rawText.trim().length === 0) {
    return {
      ok: false,
      error: buildErrorDetail('domain', 'UNREADABLE_DOCUMENT', 'Model returned empty text.', true),
    };
  }
  try {
    return { ok: true, data: JSON.parse(rawText) };
  } catch (err) {
    return {
      ok: false,
      error: buildErrorDetail('domain', 'UNREADABLE_DOCUMENT', (err as Error).message, true),
    };
  }
}

function validateExtractedPayload<TSchema extends z.ZodType<Record<string, unknown>>>(
  rawText: string | undefined,
  responseSchema: TSchema,
  latencyMs: number,
  traceContext: StructuredExtractionInput<TSchema>['traceContext']
): StructuredExtractionResult<z.infer<TSchema>> {
  const parsed = parseRawModelJson(rawText);
  if (!parsed.ok) return { ok: false, error: parsed.error };

  const validated = buildExtractionEnvelopeSchema(responseSchema).safeParse(parsed.data);
  if (!validated.success) {
    const detail = buildErrorDetail(
      'unexpected',
      'SCHEMA_VALIDATION_FAILED',
      validated.error.message,
      false
    );
    captureInfraOrUnexpectedError(validated.error, detail, traceContext);
    return { ok: false, error: detail };
  }

  const fields = validated.data as Record<string, ExtractedFieldEnvelope>;
  if (!hasAnyPopulatedField(fields)) {
    return {
      ok: false,
      error: buildErrorDetail('domain', 'EMPTY_EXTRACTION', 'No fields detected in document.', true),
    };
  }
  return {
    ok: true,
    fields: fields as StructuredExtractionOutput<z.infer<TSchema>>,
    rawModel: DIAGNOSTICS_CONFIG.ai.extractionModel,
    latencyMs,
  };
}

function validateInputMedia<TSchema extends z.ZodType<Record<string, unknown>>>(
  input: StructuredExtractionInput<TSchema>
): ExtractionErrorDetail | null {
  if (input.fileBuffer.length === 0) {
    return buildErrorDetail('domain', 'UNREADABLE_DOCUMENT', 'Uploaded document buffer is empty.', false);
  }
  const allowed = DIAGNOSTICS_CONFIG.upload.allowedMimeTypes as readonly string[];
  if (!allowed.includes(input.mimeType)) {
    return buildErrorDetail(
      'domain',
      'UNREADABLE_DOCUMENT',
      `Unsupported document MIME type: ${input.mimeType}`,
      false
    );
  }
  return null;
}

async function runSingleAttempt(
  prompt: string,
  mediaPart: ReturnType<typeof createPartFromBase64>,
  jsonSchema: unknown,
  generateContent: NonNullable<StructuredExtractorDeps['generateContent']>
): Promise<{ text?: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), DIAGNOSTICS_CONFIG.ai.timeoutMs);
  try {
    return await generateContent({
      model: DIAGNOSTICS_CONFIG.ai.extractionModel,
      contents: [prompt, mediaPart],
      config: {
        responseMimeType: 'application/json',
        responseJsonSchema: jsonSchema,
        abortSignal: controller.signal,
      },
    });
  } finally {
    clearTimeout(timer);
  }
}

async function runWithBoundedRetries<TSchema extends z.ZodType<Record<string, unknown>>>(
  input: StructuredExtractionInput<TSchema>,
  generateContent: NonNullable<StructuredExtractorDeps['generateContent']>,
  sleep: NonNullable<StructuredExtractorDeps['sleep']>
): Promise<StructuredExtractionResult<z.infer<TSchema>>> {
  const prompt = buildStructuredExtractionPrompt(input.fieldDescriptors, input.supplementaryHint);
  const jsonSchema = z.toJSONSchema(buildExtractionEnvelopeSchema(input.responseSchema));
  const mediaPart = createPartFromBase64(input.fileBuffer.toString('base64'), input.mimeType);
  const startedAt = Date.now();
  const maxAttempts = 1 + DIAGNOSTICS_CONFIG.ai.maxTransientRetries;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      const response = await runSingleAttempt(prompt, mediaPart, jsonSchema, generateContent);
      return validateExtractedPayload(
        response.text,
        input.responseSchema,
        Date.now() - startedAt,
        input.traceContext
      );
    } catch (error) {
      if (attempt < maxAttempts && isTransientError(error)) {
        await sleep(DIAGNOSTICS_CONFIG.ai.retryBackoffMs[attempt - 1] ?? 4_000);
        continue;
      }
      const detail = classifyFailure(error);
      captureInfraOrUnexpectedError(error, detail, input.traceContext);
      return { ok: false, error: detail };
    }
  }

  return {
    ok: false,
    error: buildErrorDetail('infrastructure', 'UPSTREAM_TIMEOUT', 'Extraction retry budget exhausted.', true),
  };
}

/**
 * Factory creating a configured IStructuredExtractor using `@google/genai` multimodal + Zod 4 JSON Schema.
 */
export function createStructuredExtractor(deps?: StructuredExtractorDeps): IStructuredExtractor {
  const sleep = deps?.sleep ?? defaultSleep;
  return {
    async extract<TSchema extends z.ZodType<Record<string, unknown>>>(
      input: StructuredExtractionInput<TSchema>
    ): Promise<StructuredExtractionResult<z.infer<TSchema>>> {
      const mediaError = validateInputMedia(input);
      if (mediaError) {
        return { ok: false, error: mediaError };
      }
      const generateContent = deps?.generateContent ?? createDefaultGenerateContent();
      return runWithBoundedRetries(input, generateContent, sleep);
    },
  };
}

export const structuredExtractor: IStructuredExtractor = createStructuredExtractor();
