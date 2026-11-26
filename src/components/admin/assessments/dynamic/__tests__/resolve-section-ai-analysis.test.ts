import { describe, expect, it } from 'vitest';
import {
  extractAssessmentAiMeta,
  extractDoctorSectionNote,
  resolveSectionAiAnalysis,
} from '../resolve-section-ai-analysis';

describe('resolveSectionAiAnalysis & metadata extractors', () => {
  it('merges stored n8n matchedFields with localized field labels and triggers Arabic clinical rules', () => {
    const res = resolveSectionAiAnalysis(
      'eating_behavior',
      [
        {
          id: 'earlyHunger',
          labelAr: 'الشعور بالجوع مبكراً',
          labelEn: 'Early Hunger',
          type: 'text',
          required: false,
        },
      ],
      {
        eatingBehavior: {
          earlyHunger: 'نعم',
          emotionalEating: ['لما بزعل نفسي بتتسد'],
        },
        sectionAiAnalysis: {
          eating_behavior: {
            sectionId: 'eating_behavior',
            summaryAr: 'تحليل الذكاء الاصطناعي لسلوكيات الأكل',
            riskLevel: 'moderate',
            highlights: ['جوع مبكر متكرر'],
            recommendations: ['توزيع البروتين على 3 وجبات'],
            matchedFields: [
              {
                fieldId: 'earlyHunger',
                valueSummary: 'نعم',
                findingAr: 'نقص الشبع بعد الوجبة بساعتين',
                severity: 'important',
              },
            ],
          },
        },
      },
      {
        weightKg: 59,
        heightCm: 164,
        bmi: 21.9,
        hasChronicDiseases: false,
        hasMedications: false,
        hasAllergies: false,
        isPregnantOrLactating: false,
      }
    );

    expect(res.storedAnalysis?.summaryAr).toBe('تحليل الذكاء الاصطناعي لسلوكيات الأكل');
    expect(res.storedAnalysis?.matchedFields).toHaveLength(1);
    expect(res.fieldLabelMap.earlyHunger.labelAr).toBe('الشعور بالجوع مبكراً');
    // Arabic 'نعم' triggers rule-early-hunger-volumetric + emotionalEating truthy triggers rule-emotional-eating-support
    const ruleIds = res.ruleActions.map((r) => r.ruleId);
    expect(ruleIds).toContain('rule-early-hunger-volumetric');
    expect(ruleIds).toContain('rule-emotional-eating-support');
  });

  it('extracts per-section doctor note and AI Google Doc metadata safely', () => {
    const allSectionsData = {
      doctorSectionNotes: {
        eating_behavior: {
          note: 'توصية بوجبة خفيفة غنية بالبروتين الساعة 5 مساءً',
          updatedBy: 'Dr. Mahmoud',
          updatedAt: '2026-11-26T01:00:00.000Z',
        },
      },
      aiAnalysisMeta: {
        googleDocId: 'DOC-1',
        googleDocUrl: 'https://docs.google.com/document/d/DOC-1/edit',
        workflowId: 'evkfiHKYKTjIiSkk',
      },
    };

    const note = extractDoctorSectionNote('eating_behavior', allSectionsData);
    expect(note?.note).toContain('وجبة خفيفة');
    expect(note?.updatedBy).toBe('Dr. Mahmoud');

    const meta = extractAssessmentAiMeta(allSectionsData);
    expect(meta?.googleDocUrl).toBe('https://docs.google.com/document/d/DOC-1/edit');
  });
});
