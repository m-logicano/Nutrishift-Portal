import { describe, expect, it, vi, beforeEach } from 'vitest';
import { z } from 'zod';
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

  it('extracts and validates JSON Schema envelope payloads cleanly', async () => {
    const generateContent = vi.fn().mockResolvedValue({
      text: JSON.stringify({
        weightKg: { value: 78.4, confidence: 'high', sourceSnippet: 'Weight 78.4 kg' },
        pbf: { value: 22.1, confidence: 'medium', sourceSnippet: 'PBF 22.1%' },
      }),
    });

    const extractor = createStructuredExtractor({ generateContent, sleep: vi.fn() });
    const result = await extractor.extract({
      fileBuffer: Buffer.from('fake-image-bytes'),
      mimeType: 'image/png',
      fieldDescriptors: sampleDescriptors,
      responseSchema: sampleSchema,
      traceContext,
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.fields.weightKg.value).toBe(78.4);
      expect(result.fields.pbf.confidence).toBe('medium');
    }
    expect(generateContent).toHaveBeenCalledTimes(1);
    const callArg = generateContent.mock.calls[0][0];
    expect(callArg.config.responseMimeType).toBe('application/json');
    expect(callArg.config.responseJsonSchema).toBeDefined();
    expect(sentryMocks.captureException).not.toHaveBeenCalled();
  });

  it('fails fast with zero retries on HTTP 429 quota exhaustion and notifies Sentry', async () => {
    const quotaErr = Object.assign(new Error('429 RESOURCE_EXHAUSTED'), { status: 429 });
    const generateContent = vi.fn().mockRejectedValue(quotaErr);
    const sleep = vi.fn();

    const extractor = createStructuredExtractor({ generateContent, sleep });
    const result = await extractor.extract({
      fileBuffer: Buffer.from('img'),
      mimeType: 'image/jpeg',
      fieldDescriptors: sampleDescriptors,
      responseSchema: sampleSchema,
      traceContext,
    });

    expect(generateContent).toHaveBeenCalledTimes(1);
    expect(sleep).not.toHaveBeenCalled();
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.category).toBe('infrastructure');
      expect(result.error.code).toBe('QUOTA_EXCEEDED');
    }
    expect(sentryMocks.captureException).toHaveBeenCalledTimes(1);
  });

  it('retries transient 503 errors with 1s and 4s backoff then fails cleanly with Sentry capture', async () => {
    const err503 = Object.assign(new Error('503 Service Unavailable'), { status: 503 });
    const generateContent = vi.fn().mockRejectedValue(err503);
    const sleep = vi.fn().mockResolvedValue(undefined);

    const extractor = createStructuredExtractor({ generateContent, sleep });
    const result = await extractor.extract({
      fileBuffer: Buffer.from('pdf-bytes'),
      mimeType: 'application/pdf',
      fieldDescriptors: sampleDescriptors,
      responseSchema: sampleSchema,
      traceContext,
    });

    expect(generateContent).toHaveBeenCalledTimes(3);
    expect(sleep).toHaveBeenNthCalledWith(1, 1000);
    expect(sleep).toHaveBeenNthCalledWith(2, 4000);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.category).toBe('infrastructure');
      expect(result.error.code).toBe('UPSTREAM_TIMEOUT');
    }
    expect(sentryMocks.captureException).toHaveBeenCalledTimes(1);
  });

  it('returns domain failure without Sentry spam when document produces all null values', async () => {
    const generateContent = vi.fn().mockResolvedValue({
      text: JSON.stringify({
        weightKg: { value: null, confidence: 'low', sourceSnippet: null },
        pbf: { value: null, confidence: 'low', sourceSnippet: null },
      }),
    });

    const extractor = createStructuredExtractor({ generateContent, sleep: vi.fn() });
    const result = await extractor.extract({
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

  it('returns unexpected SCHEMA_VALIDATION_FAILED and captures Sentry when payload violates schema', async () => {
    const generateContent = vi.fn().mockResolvedValue({
      text: JSON.stringify({
        weightKg: { value: 'not-a-number', confidence: 'high', sourceSnippet: 'bad' },
      }),
    });

    const extractor = createStructuredExtractor({ generateContent, sleep: vi.fn() });
    const result = await extractor.extract({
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

  it('extracts multi-attachment payloads via extractDynamic using custom ResolvedAIProfile', async () => {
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
    const generateContent = vi.fn().mockResolvedValue({
      text: JSON.stringify({
        overallReadability: 'readable',
        items: [{ testName: 'Glucose', value: '95' }],
      }),
    });

    const extractor = createStructuredExtractor({ generateContent, sleep: vi.fn() });
    const result = await extractor.extractDynamic({
      attachments: [
        { fileBuffer: Buffer.from('page-1'), mimeType: 'image/png' },
        { fileBuffer: Buffer.from('page-2'), mimeType: 'application/pdf' },
      ],
      prompt,
      responseSchema: dynamicSchema,
      profile: {
        profileKey: 'investigations_multipage_v2',
        provider: 'google_gemini',
        modelName: 'gemini-custom-test-model',
        temperature: 0.05,
        timeoutMs: 30_000,
        maxTransientRetries: 1,
      },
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
    expect(generateContent).toHaveBeenCalledWith(
      expect.objectContaining({
        model: 'gemini-custom-test-model',
        contents: expect.arrayContaining([prompt]),
      })
    );
  });
});
