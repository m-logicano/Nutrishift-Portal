import { beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import {
  AccountQuotaExceededError,
  ProtocolExecutionError,
  SchemaValidationError,
} from './domain/ai.errors';
import {
  buildMultiPanelDiagnosticPrompt,
  buildStructuredExtractionPrompt,
} from './extraction-prompt.builder';
import { createStructuredExtractor } from './structured-extractor';
import type { ExtractableFieldDescriptor } from './structured-extractor.types';

const sentryMocks = vi.hoisted(() => ({
  captureException: vi.fn(),
}));

vi.mock('@sentry/nextjs', () => ({
  captureException: sentryMocks.captureException,
}));

const sampleSchema = z.object({
  weightKg: z.number(),
  pbf: z.number().nullable(),
});

const sampleDescriptors: ExtractableFieldDescriptor[] = [
  {
    key: 'weightKg',
    labelEn: 'Weight',
    labelAr: 'الوزن',
    dataType: 'decimal',
    unit: 'kg',
    min: 15,
    max: 400,
    aiExtractable: true,
  },
  {
    key: 'pbf',
    labelEn: 'Percent Body Fat',
    labelAr: 'نسبة الدهون',
    dataType: 'percentage',
    unit: '%',
    min: 2,
    max: 75,
    aiExtractable: true,
  },
  {
    key: 'bmrKcal',
    labelEn: 'BMR',
    labelAr: 'معدل الحرق',
    dataType: 'integer',
    aiExtractable: false,
  },
];

const traceContext = {
  module: 'service-reports' as const,
  entityId: 'rep-001',
  templateOrPanelId: 'tpl-inbody-h30-basic',
};

describe('buildStructuredExtractionPrompt & structuredExtractor', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('derives prompt instructions strictly from aiExtractable descriptors', () => {
    const prompt = buildStructuredExtractionPrompt(sampleDescriptors, 'InBody Dial H30 sheet');
    expect(prompt).toContain('"weightKg"');
    expect(prompt).toContain('"pbf"');
    expect(prompt).not.toContain('"bmrKcal"');
    expect(prompt).toContain('InBody Dial H30 sheet');
  });

  it('routes extract through AIGatewayService with dynamic tenant, profileKey, and vision/pdf capabilities', async () => {
    const executeStructured = vi.fn().mockResolvedValue({
      data: {
        weightKg: { value: 78.4, confidence: 'high', sourceSnippet: 'Weight 78.4 kg' },
        pbf: { value: 22.1, confidence: 'medium', sourceSnippet: 'PBF 22.1%' },
      },
      providerKey: 'anthropic',
      accountId: 'acct-1',
      modelName: 'claude-3-5-haiku-latest',
      profileKey: 'service_reports_inbody_ocr',
      usage: { promptTokens: 20, completionTokens: 10, totalTokens: 30, latencyMs: 140, estimatedCostUsd: 0 },
    });

    const extractor = createStructuredExtractor({ gateway: { executeStructured } });
    const result = await extractor.extract({
      tenantId: 'clinic-cairo',
      actorUserId: 'doc-9',
      profileKey: 'service_reports_inbody_ocr',
      fileBuffer: Buffer.from('fake-image-bytes'),
      mimeType: 'image/png',
      fieldDescriptors: sampleDescriptors,
      responseSchema: sampleSchema,
      traceContext,
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.fields.weightKg.value).toBe(78.4);
      expect(result.rawModel).toBe('claude-3-5-haiku-latest');
    }
    expect(executeStructured).toHaveBeenCalledWith(
      expect.objectContaining({
        tenantId: 'clinic-cairo',
        userId: 'doc-9',
        profileKey: 'service_reports_inbody_ocr',
        requiredCapabilities: ['structured_json', 'vision'],
      })
    );
    expect(sentryMocks.captureException).not.toHaveBeenCalled();
  });

  it('maps HTTP 429 / AccountQuotaExceededError to QUOTA_EXCEEDED and notifies Sentry', async () => {
    const executeStructured = vi
      .fn()
      .mockRejectedValue(new AccountQuotaExceededError('Daily quota exhausted'));

    const extractor = createStructuredExtractor({ gateway: { executeStructured } });
    const result = await extractor.extract({
      tenantId: 'nutrishift',
      profileKey: 'service_reports_inbody_ocr',
      fileBuffer: Buffer.from('img'),
      mimeType: 'image/jpeg',
      fieldDescriptors: sampleDescriptors,
      responseSchema: sampleSchema,
      traceContext,
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.category).toBe('infrastructure');
      expect(result.error.code).toBe('QUOTA_EXCEEDED');
    }
    expect(sentryMocks.captureException).toHaveBeenCalledTimes(1);
  });

  it('maps transient gateway timeouts cleanly', async () => {
    const executeStructured = vi.fn().mockRejectedValue(
      new ProtocolExecutionError('Upstream 503', { httpStatus: 503, isTransient: true })
    );

    const extractor = createStructuredExtractor({ gateway: { executeStructured } });
    const result = await extractor.extract({
      tenantId: 'nutrishift',
      profileKey: 'service_reports_inbody_ocr',
      fileBuffer: Buffer.from('pdf-bytes'),
      mimeType: 'application/pdf',
      fieldDescriptors: sampleDescriptors,
      responseSchema: sampleSchema,
      traceContext,
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.category).toBe('infrastructure');
      expect(result.error.code).toBe('UPSTREAM_TIMEOUT');
    }
    expect(sentryMocks.captureException).toHaveBeenCalledTimes(1);
  });

  it('returns domain failure without Sentry spam when document produces all null values', async () => {
    const executeStructured = vi.fn().mockResolvedValue({
      data: {
        weightKg: { value: null, confidence: 'low', sourceSnippet: null },
        pbf: { value: null, confidence: 'low', sourceSnippet: null },
      },
      providerKey: 'google_gemini',
      accountId: 'acct-1',
      modelName: 'gemini-2.5-flash',
      profileKey: 'service_reports_inbody_ocr',
      usage: { promptTokens: 5, completionTokens: 5, totalTokens: 10, latencyMs: 30, estimatedCostUsd: 0 },
    });

    const extractor = createStructuredExtractor({ gateway: { executeStructured } });
    const result = await extractor.extract({
      tenantId: 'nutrishift',
      profileKey: 'service_reports_inbody_ocr',
      fileBuffer: Buffer.from('blank'),
      mimeType: 'image/webp',
      fieldDescriptors: sampleDescriptors,
      responseSchema: sampleSchema,
      traceContext,
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.category).toBe('domain');
      expect(result.error.code).toBe('EMPTY_EXTRACTION');
    }
    expect(sentryMocks.captureException).not.toHaveBeenCalled();
  });

  it('returns unexpected SCHEMA_VALIDATION_FAILED on SchemaValidationError and captures Sentry', async () => {
    const executeStructured = vi
      .fn()
      .mockRejectedValue(new SchemaValidationError('Invalid schema payload'));

    const extractor = createStructuredExtractor({ gateway: { executeStructured } });
    const result = await extractor.extract({
      tenantId: 'nutrishift',
      profileKey: 'service_reports_inbody_ocr',
      fileBuffer: Buffer.from('img'),
      mimeType: 'image/png',
      fieldDescriptors: sampleDescriptors,
      responseSchema: sampleSchema,
      traceContext,
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.category).toBe('unexpected');
      expect(result.error.code).toBe('SCHEMA_VALIDATION_FAILED');
    }
    expect(sentryMocks.captureException).toHaveBeenCalledTimes(1);
  });

  it('extracts multi-attachment payloads via extractDynamic requiring pdf + vision capabilities', async () => {
    const dynamicSchema = z.object({
      overallReadability: z.enum(['readable', 'partial', 'unreadable']),
      items: z.array(z.object({ testName: z.string(), value: z.string() })),
    });
    const prompt = buildMultiPanelDiagnosticPrompt({
      domain: 'laboratory',
      orderedTestHints: [
        {
          testNameEn: 'Fasting Blood Glucose',
          testNameAr: 'سكر صائم',
          expectedAnalytes: [{ analyteName: 'Glucose', canonicalUnit: 'mg/dL' }],
        },
      ],
    });
    const executeStructured = vi.fn().mockResolvedValue({
      data: {
        overallReadability: 'readable',
        items: [{ testName: 'Glucose', value: '95' }],
      },
      providerKey: 'google_gemini',
      accountId: 'acct-1',
      modelName: 'gemini-custom-test-model',
      profileKey: 'investigations_multipage_v2',
      usage: { promptTokens: 40, completionTokens: 20, totalTokens: 60, latencyMs: 85, estimatedCostUsd: 0 },
    });

    const extractor = createStructuredExtractor({ gateway: { executeStructured } });
    const result = await extractor.extractDynamic({
      attachments: [
        { fileBuffer: Buffer.from('page-1'), mimeType: 'image/png' },
        { fileBuffer: Buffer.from('page-2'), mimeType: 'application/pdf' },
      ],
      prompt,
      responseSchema: dynamicSchema,
      tenantId: 'clinic-a',
      profileKey: 'investigations_multipage_v2',
      temperatureOverride: 0.05,
      traceContext: {
        module: 'investigations',
        entityId: 'res-001',
        templateOrPanelId: 'panel-glucose',
      },
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.rawModel).toBe('gemini-custom-test-model');
      expect(result.data.overallReadability).toBe('readable');
      expect(result.data.items).toHaveLength(1);
    }
    expect(executeStructured).toHaveBeenCalledWith(
      expect.objectContaining({
        tenantId: 'clinic-a',
        profileKey: 'investigations_multipage_v2',
        requiredCapabilities: ['structured_json', 'pdf', 'vision'],
      })
    );
  });
});
