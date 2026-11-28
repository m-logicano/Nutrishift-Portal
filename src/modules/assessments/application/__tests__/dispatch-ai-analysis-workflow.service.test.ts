import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mockFindByFormId = vi.fn();

vi.mock('@/modules/assessments/infrastructure/repositories/assessment-form-catalog.repo', () => ({
  assessmentFormCatalogRepository: {
    findByFormId: (...args: unknown[]) => mockFindByFormId(...args),
  },
}));

import { dispatchAiAnalysisWorkflow } from '../dispatch-ai-analysis-workflow.service';

const baseInput = {
  assessmentId: 'asm-001',
  externalSubmissionId: 'sub-001',
  formId: 'aevNFNY2Gcus',
  assessmentType: 'symptoms' as const,
  patientId: 'PAT-100',
  patientName: 'Test Patient',
  patientPhone: '01012345678',
  patientEmail: null,
  submittedAt: '2026-11-26T20:00:00Z',
  vitals: {},
  clinicalFlags: {
    hasChronicDiseases: false,
    hasMedications: false,
    hasAllergies: false,
    isPregnantOrLactating: false,
  },
  sections: {
    anemia_symptoms: { anemiaSymptoms: ['دوخة'] },
  },
  rawUnmappedQuestions: [],
};

describe('dispatchAiAnalysisWorkflow', () => {
  const originalBaseUrl = process.env.N8N_WEBHOOK_BASE_URL;
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.N8N_WEBHOOK_BASE_URL = 'https://n8n.mdibridge.com/webhook';
  });

  afterEach(() => {
    process.env.N8N_WEBHOOK_BASE_URL = originalBaseUrl;
    globalThis.fetch = originalFetch;
  });

  it('resolves target URL dynamically from formSchema.analysisConfig and forwards analysisConfig + formSchemaSections', async () => {
    mockFindByFormId.mockResolvedValueOnce({
      formId: 'aevNFNY2Gcus',
      formSchema: {
        analysisConfig: {
          schemaVersion: 'clinical_analysis_v2',
          webhookPath: 'nutrishift-3-symptoms-ai-analysis',
          telemetryBanner: 'none',
          strictValidation: true,
          outputStructure: ['pros', 'cons', 'suggestedActions'],
        },
        sections: [
          {
            id: 'anemia_symptoms',
            titleAr: '1- أعراض الأنيميا',
            titleEn: '1- Anemia Symptoms',
            analysisGuidanceAr: 'تحليل مؤشرات فقر الدم',
            fields: [
              { id: 'anemiaSymptoms', labelAr: 'أعراض الأنيميا', labelEn: 'Anemia Symptoms', type: 'checkbox' },
            ],
          },
        ],
      },
    });

    const fetchMock = vi.fn().mockResolvedValueOnce(new Response('OK', { status: 200 }));
    globalThis.fetch = fetchMock as typeof fetch;

    const result = await dispatchAiAnalysisWorkflow(baseInput);

    expect(result).toEqual({
      dispatched: true,
      targetUrl: 'https://n8n.mdibridge.com/webhook/nutrishift-3-symptoms-ai-analysis',
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const body = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body));
    expect(body.analysisConfig).toMatchObject({
      schemaVersion: 'clinical_analysis_v2',
      webhookPath: 'nutrishift-3-symptoms-ai-analysis',
      strictValidation: true,
    });
    expect(body.formSchemaSections).toHaveLength(1);
    expect(body.formSchemaSections[0]?.analysisGuidanceAr).toBe('تحليل مؤشرات فقر الدم');
  });

  it('prefers explicit analysisConfig.webhookUrl over webhookPath', async () => {
    mockFindByFormId.mockResolvedValueOnce({
      formId: 'evu5SnvQzaus',
      formSchema: {
        analysisConfig: {
          schemaVersion: 'clinical_analysis_v2',
          webhookUrl: 'https://custom-n8n.example.com/webhook/override-path',
          telemetryBanner: 'none',
          strictValidation: true,
          outputStructure: ['pros', 'cons', 'suggestedActions'],
        },
        sections: [],
      },
    });

    const fetchMock = vi.fn().mockResolvedValueOnce(new Response('OK', { status: 200 }));
    globalThis.fetch = fetchMock as typeof fetch;

    const result = await dispatchAiAnalysisWorkflow({
      ...baseInput,
      formId: 'evu5SnvQzaus',
      assessmentType: 'intake',
    });

    expect(result.dispatched).toBe(true);
    expect(result.targetUrl).toBe('https://custom-n8n.example.com/webhook/override-path');
  });

  it('fails loudly without throwing when formSchema lacks analysisConfig webhook routing', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    mockFindByFormId.mockResolvedValueOnce({
      formId: 'aevNFNY2Gcus',
      formSchema: { sections: [] },
    });

    const result = await dispatchAiAnalysisWorkflow(baseInput);

    expect(result.dispatched).toBe(false);
    expect(result.reason).toContain('analysisConfig');
    expect(errorSpy).toHaveBeenCalled();
    errorSpy.mockRestore();
  });
});
