import * as Sentry from '@sentry/nextjs';
import { z } from 'zod';
import type { AICapability } from '@/config/ai';
import { STORAGE_CONFIG } from '@/config/storage';
import { formatMariaDbDateTime } from '@/server/db/schema';
import { aiGatewayService, type AIGatewayService } from './application/ai-gateway.service';
import {
  AccountAuthorizationError,
  AccountQuotaExceededError,
  ProtocolExecutionError,
  SchemaValidationError,
} from './domain/ai.errors';
import {
  buildExtractionEnvelopeSchema,
  buildStructuredExtractionPrompt,
} from './extraction-prompt.builder';
import type {
  DynamicSchemaExtractionInput,
  DynamicSchemaExtractionResult,
  ExtractedFieldEnvelope,
  ExtractionErrorCode,
  ExtractionErrorDetail,
  ExtractionFailureCategory,
  IStructuredExtractor,
  MediaAttachmentInput,
  StructuredExtractionInput,
  StructuredExtractionOutput,
  StructuredExtractionResult,
} from './structured-extractor.types';

export * from './structured-extractor.types';

export interface StructuredExtractorDeps {
  readonly gateway?: Pick<AIGatewayService, 'executeStructured'>;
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

function classifyGatewayFailure(error: unknown): ExtractionErrorDetail {
  const message = error instanceof Error ? error.message : String(error);
  if (error instanceof SchemaValidationError) {
    return buildErrorDetail('unexpected', 'SCHEMA_VALIDATION_FAILED', message, false);
  }
  if (
    error instanceof AccountQuotaExceededError ||
    (error instanceof ProtocolExecutionError && error.isRateLimit)
  ) {
    return buildErrorDetail('infrastructure', 'QUOTA_EXCEEDED', message, true);
  }
  if (error instanceof ProtocolExecutionError && error.isTransient) {
    return buildErrorDetail('infrastructure', 'UPSTREAM_TIMEOUT', message, true);
  }
  if (error instanceof AccountAuthorizationError) {
    return buildErrorDetail('unexpected', 'UNEXPECTED_ERROR', message, false);
  }
  return buildErrorDetail('unexpected', 'UNEXPECTED_ERROR', message, false);
}

function hasAnyPopulatedField(fields: Record<string, ExtractedFieldEnvelope>): boolean {
  return Object.values(fields).some(
    (entry) => entry.value !== null && entry.value !== undefined && entry.value !== ''
  );
}

function validateMediaList(attachments: readonly MediaAttachmentInput[]): ExtractionErrorDetail | null {
  if (attachments.length === 0) {
    return buildErrorDetail('domain', 'UNREADABLE_DOCUMENT', 'No attachments provided.', false);
  }
  const allowed = STORAGE_CONFIG.ALLOWED_MIME_TYPES as readonly string[];
  for (const attachment of attachments) {
    if (attachment.fileBuffer.length === 0) {
      return buildErrorDetail('domain', 'UNREADABLE_DOCUMENT', 'Uploaded document buffer is empty.', false);
    }
    if (!allowed.includes(attachment.mimeType)) {
      return buildErrorDetail(
        'domain',
        'UNREADABLE_DOCUMENT',
        `Unsupported document MIME type: ${attachment.mimeType}`,
        false
      );
    }
  }
  return null;
}

function deriveRequiredCapabilities(attachments: readonly MediaAttachmentInput[]): AICapability[] {
  const caps: AICapability[] = ['structured_json'];
  if (attachments.some((att) => att.mimeType === 'application/pdf')) {
    caps.push('pdf');
  }
  if (attachments.some((att) => att.mimeType.startsWith('image/'))) {
    caps.push('vision');
  }
  return caps;
}

/**
 * Factory creating a dynamic multi-provider `IStructuredExtractor` routed through `AIGatewayService`.
 */
export function createStructuredExtractor(deps?: StructuredExtractorDeps): IStructuredExtractor {
  const gateway = deps?.gateway ?? aiGatewayService;

  return {
    async extract<TSchema extends z.ZodType<Record<string, unknown>>>(
      input: StructuredExtractionInput<TSchema>
    ): Promise<StructuredExtractionResult<z.infer<TSchema>>> {
      const attachment: MediaAttachmentInput = {
        fileBuffer: input.fileBuffer,
        mimeType: input.mimeType,
      };
      const mediaError = validateMediaList([attachment]);
      if (mediaError) return { ok: false, error: mediaError };

      const prompt = buildStructuredExtractionPrompt(input.fieldDescriptors, input.supplementaryHint);
      const envelopeSchema = buildExtractionEnvelopeSchema(input.responseSchema);
      const tenantId = input.tenantId.trim();
      const profileKey = input.profileKey.trim();
      if (!tenantId || !profileKey) {
        throw new SchemaValidationError('StructuredExtractor.extract requires non-empty tenantId and profileKey.');
      }
      const startedAt = Date.now();

      try {
        const res = await gateway.executeStructured({
          tenantId,
          userId: input.actorUserId,
          profileKey,
          temperatureOverride: input.temperatureOverride,
          requiredCapabilities: deriveRequiredCapabilities([attachment]),
          messages: [
            {
              role: 'user',
              content: prompt,
              parts: [
                {
                  type: 'attachment',
                  mimeType: attachment.mimeType,
                  base64Data: attachment.fileBuffer.toString('base64'),
                },
              ],
            },
          ],
          outputSpec: { kind: 'zod', schema: envelopeSchema },
        });

        const fields = res.data as Record<string, ExtractedFieldEnvelope>;
        if (!hasAnyPopulatedField(fields)) {
          return {
            ok: false,
            error: buildErrorDetail('domain', 'EMPTY_EXTRACTION', 'No fields detected in document.', true),
          };
        }

        return {
          ok: true,
          fields: fields as StructuredExtractionOutput<z.infer<TSchema>>,
          rawModel: res.modelName,
          latencyMs: res.usage.latencyMs || Date.now() - startedAt,
        };
      } catch (error) {
        const detail = classifyGatewayFailure(error);
        captureInfraOrUnexpectedError(error, detail, input.traceContext);
        return { ok: false, error: detail };
      }
    },

    async extractDynamic<TSchema extends z.ZodType<Record<string, unknown>>>(
      input: DynamicSchemaExtractionInput<TSchema>
    ): Promise<DynamicSchemaExtractionResult<z.infer<TSchema>>> {
      const mediaError = validateMediaList(input.attachments);
      if (mediaError) return { ok: false, error: mediaError };

      const tenantId = input.tenantId.trim();
      const profileKey = input.profileKey.trim();
      if (!tenantId || !profileKey) {
        throw new SchemaValidationError('StructuredExtractor.extractDynamic requires non-empty tenantId and profileKey.');
      }
      const startedAt = Date.now();

      try {
        const res = await gateway.executeStructured({
          tenantId,
          userId: input.actorUserId,
          profileKey,
          temperatureOverride: input.temperatureOverride,
          requiredCapabilities: deriveRequiredCapabilities(input.attachments),
          messages: [
            {
              role: 'user',
              content: input.prompt,
              parts: input.attachments.map((att) => ({
                type: 'attachment' as const,
                mimeType: att.mimeType,
                base64Data: att.fileBuffer.toString('base64'),
              })),
            },
          ],
          outputSpec: { kind: 'zod', schema: input.responseSchema },
        });

        return {
          ok: true,
          data: res.data as z.infer<TSchema>,
          rawModel: res.modelName,
          latencyMs: res.usage.latencyMs || Date.now() - startedAt,
        };
      } catch (error) {
        const detail = classifyGatewayFailure(error);
        captureInfraOrUnexpectedError(error, detail, input.traceContext);
        return { ok: false, error: detail };
      }
    },
  };
}

export const structuredExtractor: IStructuredExtractor = createStructuredExtractor();
