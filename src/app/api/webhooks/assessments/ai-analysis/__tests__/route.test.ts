import { createHmac } from 'node:crypto';
import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { POST, verifyN8nAiWebhookSecret } from '../route';

const mockFindById = vi.fn();
const mockFindLatestByPatientAndForm = vi.fn();
const mockMergeSectionAiAnalysis = vi.fn();
const mockLogAudit = vi.fn();

vi.mock('next/cache', () => ({
  revalidatePath: vi.fn(),
}));

vi.mock('@/lib/audit/logger', () => ({
  logAudit: (...args: unknown[]) => mockLogAudit(...args),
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

  it('synthesizes day sections and repairs Food Recall clinical_analysis payload from P5gd4Jt1QZMCPce2', async () => {
    mockFindById.mockResolvedValue(null);
    mockFindLatestByPatientAndForm.mockResolvedValue({
      id: '6e10913c-5487-4648-9538-46a797cf56fa',
      formId: 'nutrishift-food-recall-72h',
      patientId: 'PAT-2026-00009',
      sections: {},
      version: 1,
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
        googleDocUrl: 'https://docs.google.com/document/d/RECALL-DOC/edit',
        clinical_analysis: {
          recall_days: [
            {
              day_number: 1,
              is_recorded: true,
              daily_totals: { calories_kcal: 1650, protein_g: 95, carbs_g: 160, fat_g: 55, fiber_g: 22 },
              meals: [
                {
                  meal_slot: 'breakfast',
                  meal_label_ar: 'الإفطار',
                  time: '08:30',
                  status: 'consumed',
                  meal_totals: { calories_kcal: 420, protein_g: 24, carbs_g: 42, fat_g: 15, fiber_g: 5 },
                  items: [
                    {
                      raw_text: 'بيض وجبنة وعيش',
                      name_ar: 'بيض وجبنة',
                      name_en: 'Eggs and cheese',
                      quantity: 1,
                      unit: 'meal',
                      estimated_grams: 180,
                      is_quantity_assumed: true,
                      preparation_method: 'boiled',
                      source: 'homemade',
                      estimated_macros: { calories_kcal: 420, protein_g: 24, carbs_g: 42, fat_g: 15, fiber_g: 5 },
                      additives_or_notes: [],
                    },
                  ],
                },
              ],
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
            identified_nutritional_defects: [
              {
                category: 'micronutrient_or_fiber_gap',
                issue: 'انخفاض الخضروات',
                evidence_from_log: 'غياب السلطة في الفطار',
                severity: 'moderate',
              },
            ],
            proposed_nutritional_fixes: [
              {
                target_meal_or_habit: 'الإفطار',
                current_choice: 'عيش وجبنة فقط',
                recommended_swap: 'إضافة طبق سلطة خضراء',
                clinical_rationale: 'رفع الألياف وتحسين الشبع',
              },
            ],
            summary_of_analysis: 'يوم غذائي متوازن نسبياً يحتاج زيادة الألياف.',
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
    expect(json.sectionsUpdated).toContain('day_1_recall');
    expect(mockMergeSectionAiAnalysis).toHaveBeenCalledWith(
      expect.objectContaining({
        foodRecallAnalysis: expect.objectContaining({
          overallAverages: expect.objectContaining({ avgDailyCaloriesKcal: 1650 }),
        }),
      })
    );
  });
});
