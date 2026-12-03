import { createHmac } from 'node:crypto';
import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { POST, verifyN8nAiWebhookSecret } from '../route';

const mockFindById = vi.fn();
const mockFindLatestByPatientAndForm = vi.fn();
const mockMergeSectionAiAnalysis = vi.fn();
const mockFindByFormId = vi.fn();
const mockLogAudit = vi.fn();

vi.mock('next/cache', () => ({
  revalidatePath: vi.fn(),
}));

vi.mock('@/lib/audit/logger', () => ({
  logAudit: (...args: unknown[]) => mockLogAudit(...args),
}));

vi.mock('@/modules/assessments/infrastructure/repositories/assessment-form-catalog.repo', () => ({
  assessmentFormCatalogRepository: {
    findByFormId: (...args: unknown[]) => mockFindByFormId(...args),
  },
}));

vi.mock('@/modules/assessments/infrastructure/repositories/assessment-ledger.repo', () => ({
  assessmentLedgerRepository: {
    findById: (...args: unknown[]) => mockFindById(...args),
    findLatestByPatientAndForm: (...args: unknown[]) => mockFindLatestByPatientAndForm(...args),
    findLatestByPhoneAndForm: vi.fn(),
    mergeSectionAiAnalysis: (...args: unknown[]) => mockMergeSectionAiAnalysis(...args),
  },
}));

describe('POST /api/webhooks/assessments/ai-analysis', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.N8N_WEBHOOK_SECRET = 'test-n8n-secret-123';
    mockFindByFormId.mockResolvedValue(null);
  });

  it('enforces fail-closed webhook authentication via secret and HMAC signature', () => {
    const rawBody = JSON.stringify({ assessmentId: 'a1' });
    const missing = verifyN8nAiWebhookSecret(new Headers(), rawBody, { envSecret: 'secret', isTestEnv: false });
    expect(missing.valid).toBe(false);
    expect(missing.httpStatus).toBe(401);

    const noServerSecret = verifyN8nAiWebhookSecret(new Headers(), rawBody, { envSecret: null, isTestEnv: false });
    expect(noServerSecret.valid).toBe(false);
    expect(noServerSecret.httpStatus).toBe(500);

    const validHmac = createHmac('sha256', 'secret').update(rawBody).digest('hex');
    const hmacHeaders = new Headers({ 'x-n8n-signature': validHmac });
    expect(verifyN8nAiWebhookSecret(hmacHeaders, rawBody, { envSecret: 'secret', isTestEnv: false }).valid).toBe(true);
  });

  it('ingests Primary Intake matched-field JSON analysis and Google Doc URL cleanly', async () => {
    mockFindById.mockResolvedValue({
      id: 'cf5f2f08-fac2-4978-a616-0f592da3bcb7',
      formId: 'evu5SnvQzaus',
      patientId: 'PAT-2026-00009',
      sections: { eatingBehavior: { earlyHunger: 'نعم' } },
      version: 1,
    });
    mockMergeSectionAiAnalysis.mockResolvedValue({
      id: 'cf5f2f08-fac2-4978-a616-0f592da3bcb7',
      formId: 'evu5SnvQzaus',
      patientId: 'PAT-2026-00009',
      version: 2,
    });

    const req = new NextRequest('http://localhost:3001/api/webhooks/assessments/ai-analysis', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-webhook-secret': 'test-n8n-secret-123',
      },
      body: JSON.stringify({
        assessmentId: 'cf5f2f08-fac2-4978-a616-0f592da3bcb7',
        formId: 'evu5SnvQzaus',
        googleDocId: 'DOC-123',
        googleDocUrl: 'https://docs.google.com/document/d/DOC-123/edit',
        workflowId: 'evkfiHKYKTjIiSkk',
        sections: {
          eating_behavior: {
            summaryAr: 'وجود جوع مبكر بعد ساعتين',
            riskLevel: 'moderate',
            highlights: ['الجوع المبكر'],
            recommendations: ['رفع الألياف والبروتين'],
            matchedFields: [
              {
                fieldId: 'earlyHunger',
                valueSummary: 'نعم',
                findingAr: 'يوصى بزيادة الحجم الغذائي بالخضروات',
                findingEn: '',
                severity: 'important',
              },
            ],
          },
        },
      }),
    });

    const res = await POST(req);
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.success).toBe(true);
    expect(json.sectionsUpdated).toEqual(['eating_behavior']);
    expect(json.googleDocUrl).toBe('https://docs.google.com/document/d/DOC-123/edit');
    expect(mockMergeSectionAiAnalysis).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'cf5f2f08-fac2-4978-a616-0f592da3bcb7',
        aiAnalysisMeta: expect.objectContaining({
          googleDocUrl: 'https://docs.google.com/document/d/DOC-123/edit',
        }),
      })
    );
    expect(mockLogAudit).toHaveBeenCalledOnce();
  });

  it('persists canonical Food Recall clinical_analysis and canonical sections without synthesizing legacy day fallback sections', async () => {
    mockFindById.mockResolvedValue(null);
    mockFindLatestByPatientAndForm.mockResolvedValue({
      id: '6e10913c-5487-4648-9538-46a797cf56fa',
      formId: 'nutrishift-food-recall-72h',
      patientId: 'PAT-2026-00009',
      sections: {},
      version: 1,
    });
    mockFindByFormId.mockResolvedValue({
      formId: 'nutrishift-food-recall-72h',
      formSchema: {
        analysisConfig: {
          schemaVersion: 'clinical_analysis_v2',
          webhookPath: 'nutrishift-72h-food-recall-analysis',
          telemetryBanner: 'food_recall_macros',
          strictValidation: true,
          outputStructure: ['pros', 'cons', 'suggestedActions'],
        },
        sections: [
          {
            id: 'day_1_recall',
            titleAr: 'اليوم الأول',
            titleEn: 'Day 1',
            fields: [{ id: 'breakfast', labelAr: 'الإفطار', labelEn: 'Breakfast', type: 'textarea', required: false }],
          },
          {
            id: 'daily_indicators_notes',
            titleAr: 'المؤشرات اليومية',
            titleEn: 'Daily Indicators',
            fields: [{ id: 'waterIntake', labelAr: 'المياه', labelEn: 'Water', type: 'radio', required: true }],
          },
        ],
      },
    });
    mockMergeSectionAiAnalysis.mockResolvedValue({
      id: '6e10913c-5487-4648-9538-46a797cf56fa',
      formId: 'nutrishift-food-recall-72h',
      patientId: 'PAT-2026-00009',
      version: 2,
    });

    const req = new NextRequest('http://localhost:3001/api/webhooks/assessments/ai-analysis', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-webhook-secret': 'test-n8n-secret-123',
      },
      body: JSON.stringify({
        patientCode: 'PAT-2026-00009',
        formId: 'nutrishift-food-recall-72h',
        executionId: 'exec-recall-100',
        googleDocUrl: 'https://docs.google.com/document/d/RECALL-DOC/edit',
        sections: {
          day_1_recall: {
            summaryAr: 'يوم متوازن',
            riskLevel: 'moderate',
            pros: [{ textAr: 'بروتين مناسب في الإفطار', fieldIds: ['breakfast'] }],
            cons: [{ textAr: 'ألياف منخفضة', fieldIds: ['breakfast'] }],
            suggestedActions: [{ textAr: 'إضافة خضروات', fieldIds: ['breakfast'] }],
          },
          daily_indicators_notes: {
            summaryAr: 'ترطيب جيد',
            riskLevel: 'low',
            pros: [{ textAr: 'شرب ماء كافٍ', fieldIds: ['waterIntake'] }],
            cons: [],
            suggestedActions: [],
          },
        },
        clinical_analysis: {
          recall_days: [
            {
              day_number: 1,
              is_recorded: true,
              daily_totals: { calories_kcal: 1650, protein_g: 95, carbs_g: 160, fat_g: 55, fiber_g: 22 },
              meals: [],
            },
          ],
          overall_averages: {
            recorded_days_count: 1,
            avg_daily_calories_kcal: 1650,
            avg_daily_protein_g: 95,
            avg_daily_carbs_g: 160,
            avg_daily_fat_g: 55,
            avg_daily_fiber_g: 22,
            macro_calorie_split_pct: { protein_pct: 23, carbs_pct: 39, fat_pct: 38 },
          },
          clinical_assessment: {
            identified_nutritional_defects: [],
            proposed_nutritional_fixes: [],
            summary_of_analysis: 'يوم غذائي متوازن.',
          },
          clinical_data_quality: {
            missing_portion_items: [],
            missing_timestamps_days: [],
            dietitian_review_flags: [],
          },
        },
      }),
    });

    const res = await POST(req);
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.sectionsUpdated).toEqual(['day_1_recall', 'daily_indicators_notes']);
    expect(mockMergeSectionAiAnalysis).toHaveBeenCalledWith(
      expect.objectContaining({
        executionId: 'exec-recall-100',
        aiAnalysisMeta: expect.objectContaining({
          validationDefects: [],
        }),
        foodRecallAnalysis: expect.objectContaining({
          overallAverages: expect.objectContaining({ avgDailyCaloriesKcal: 1650 }),
        }),
      })
    );
  });

  it('acknowledges duplicate executionId idempotently without re-merging or duplicating audit logs', async () => {
    mockFindById.mockResolvedValue({
      id: 'asm-dup-1',
      formId: 'aevNFNY2Gcus',
      patientId: 'PAT-2026-00010',
      sections: {
        aiAnalysisMeta: { executionId: 'exec-already-done' },
        sectionAiAnalysis: { anemia_symptoms: { sectionId: 'anemia_symptoms' } },
      },
      version: 3,
    });

    const req = new NextRequest('http://localhost:3001/api/webhooks/assessments/ai-analysis', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-webhook-secret': 'test-n8n-secret-123',
      },
      body: JSON.stringify({
        assessmentId: 'asm-dup-1',
        executionId: 'exec-already-done',
        sections: {
          anemia_symptoms: { pros: [{ textAr: 'سليم', fieldIds: ['anemiaSymptoms'] }] },
        },
      }),
    });

    const res = await POST(req);
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.duplicate).toBe(true);
    expect(mockMergeSectionAiAnalysis).not.toHaveBeenCalled();
    expect(mockLogAudit).not.toHaveBeenCalled();
  });

  it('records schema validationDefects and strips unknown sections & fieldIds from inbound payload', async () => {
    mockFindById.mockResolvedValue({
      id: 'asm-defect-1',
      formId: 'aevNFNY2Gcus',
      patientId: 'PAT-2026-00010',
      sections: {},
      version: 1,
    });
    mockFindByFormId.mockResolvedValue({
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
            fields: [{ id: 'anemiaSymptoms', labelAr: 'أعراض الأنيميا', labelEn: 'Anemia', type: 'checkbox', required: false }],
          },
        ],
      },
    });
    mockMergeSectionAiAnalysis.mockResolvedValue({
      id: 'asm-defect-1',
      formId: 'aevNFNY2Gcus',
      patientId: 'PAT-2026-00010',
      version: 2,
    });

    const req = new NextRequest('http://localhost:3001/api/webhooks/assessments/ai-analysis', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-webhook-secret': 'test-n8n-secret-123',
      },
      body: JSON.stringify({
        assessmentId: 'asm-defect-1',
        executionId: 'exec-defect-2',
        sections: {
          anemia_symptoms: {
            pros: [{ textAr: 'قوة جيدة', fieldIds: ['anemiaSymptoms', 'badFieldId'] }],
          },
          bogus_section: {
            pros: [{ textAr: 'غير معروف', fieldIds: ['x'] }],
          },
        },
      }),
    });

    const res = await POST(req);
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.sectionsUpdated).toEqual(['anemia_symptoms']);
    expect(json.validationDefects).toHaveLength(2);
    expect(mockMergeSectionAiAnalysis).toHaveBeenCalledWith(
      expect.objectContaining({
        aiAnalysisMeta: expect.objectContaining({
          validationDefects: expect.arrayContaining([
            expect.objectContaining({ code: 'UNKNOWN_SECTION', sectionId: 'bogus_section' }),
            expect.objectContaining({ code: 'INVALID_FIELD_REF', fieldId: 'badFieldId' }),
          ]),
        }),
      })
    );
  });

  it('persists priorityActions, clinicalDataQuality, calculatedMetrics and enforces analysisConfig.outputStructure', async () => {
    mockFindById.mockResolvedValue({
      id: 'asm-triage-1',
      formId: 'evu5SnvQzaus',
      patientId: 'PAT-2026-00011',
      sections: {},
      version: 1,
    });
    mockFindByFormId.mockResolvedValue({
      formId: 'evu5SnvQzaus',
      formSchema: {
        analysisConfig: {
          schemaVersion: 'clinical_analysis_v2',
          webhookPath: 'nutrishift-primary-intake-ai-analysis',
          telemetryBanner: 'none',
          strictValidation: true,
          outputStructure: ['cons', 'suggestedActions'],
        },
        sections: [
          {
            id: 'medical_history',
            titleAr: 'التاريخ الصحي',
            titleEn: 'Medical History',
            fields: [{ id: 'medicationsList', labelAr: 'الأدوية', labelEn: 'Medications', type: 'textarea', required: false }],
          },
        ],
      },
    });
    mockMergeSectionAiAnalysis.mockResolvedValue({
      id: 'asm-triage-1',
      formId: 'evu5SnvQzaus',
      patientId: 'PAT-2026-00011',
      version: 2,
    });

    const req = new NextRequest('http://localhost:3001/api/webhooks/assessments/ai-analysis', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-webhook-secret': 'test-n8n-secret-123',
      },
      body: JSON.stringify({
        assessmentId: 'asm-triage-1',
        executionId: 'exec-triage-99',
        overall_summary: {
          summary_ar: 'حالة تتطلب متابعة دوائية دقيقة',
          clinical_risk_tier: 'high',
          priority_actions: ['طلب تحليل HbA1c وفيتامين B12'],
        },
        clinical_data_quality: {
          red_flags: ['تناول ميتفورمين مع أعراض دوخة'],
          missing_info_flags: ['الجرعة اليومية للدواء غير مسجلة'],
          follow_up_checklist: ['مراجعة تحاليل الكلى'],
        },
        calculated_metrics: {
          bmi: 32.4,
          bmi_class: 'Obese I',
          ibw_kg: 68.5,
          bmr_kcal: 1620,
          protein_target_range_g: [85, 110],
        },
        sections: {
          medical_history: {
            pros: [{ textAr: 'نقطة مستبعدة حسب outputStructure', fieldIds: ['medicationsList'] }],
            cons: [{ textAr: 'استخدام ميتفورمين طويل المدى', fieldIds: ['medicationsList'] }],
            suggested_actions: [{ textAr: 'فحص فيتامين B12', fieldIds: ['medicationsList'] }],
          },
        },
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);
    expect(mockMergeSectionAiAnalysis).toHaveBeenCalledWith(
      expect.objectContaining({
        sectionAiAnalysis: expect.objectContaining({
          medical_history: expect.objectContaining({
            pros: [],
            cons: [expect.objectContaining({ textAr: 'استخدام ميتفورمين طويل المدى' })],
          }),
        }),
        aiAnalysisMeta: expect.objectContaining({
          clinicalRiskTier: 'high',
          priorityActions: ['طلب تحليل HbA1c وفيتامين B12'],
          clinicalDataQuality: expect.objectContaining({
            redFlags: ['تناول ميتفورمين مع أعراض دوخة'],
            missingInfoFlags: ['الجرعة اليومية للدواء غير مسجلة'],
            followUpChecklist: ['مراجعة تحاليل الكلى'],
          }),
          calculatedMetrics: expect.objectContaining({
            bmi: 32.4,
            bmrKcal: 1620,
            proteinTargetRangeG: [85, 110],
          }),
        }),
      })
    );
  });
});
