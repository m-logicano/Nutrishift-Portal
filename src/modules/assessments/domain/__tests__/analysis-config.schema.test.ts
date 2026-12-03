import { describe, expect, it } from 'vitest';
import { ASSESSMENT_TYPES } from '@/config/assessments';
import { resolveAnalysisUiConfig } from '@/modules/assessments/application/resolve-analysis-config';
import {
  AnalysisValidationDefectSchema,
  AssessmentAiMetaSchema,
  AssessmentTypeSchema,
  FormAnalysisConfigSchema,
  InternalFormSchemaDefinitionSchema,
  InternalFormSectionSchema,
} from '../assessment.types';

describe('Feature 095 Domain Analysis Config Contracts', () => {
  it('unifies ASSESSMENT_TYPES and AssessmentTypeSchema across all 5 domain types', () => {
    expect(ASSESSMENT_TYPES).toEqual([
      'intake',
      'weekly_checkin',
      'monthly_reassessment',
      'food_recall',
      'symptoms',
    ]);
    expect(AssessmentTypeSchema.options).toEqual(ASSESSMENT_TYPES);
  });

  it('validates FormAnalysisConfigSchema defaults and requires webhookPath or webhookUrl', () => {
    const valid = FormAnalysisConfigSchema.parse({
      webhookPath: 'nutrishift-3-symptoms-ai-analysis',
    });

    expect(valid).toEqual({
      schemaVersion: 'clinical_analysis_v2',
      webhookPath: 'nutrishift-3-symptoms-ai-analysis',
      telemetryBanner: 'none',
      strictValidation: true,
      outputStructure: ['pros', 'cons', 'suggestedActions'],
    });

    expect(() =>
      FormAnalysisConfigSchema.parse({
        telemetryBanner: 'food_recall_macros',
      })
    ).toThrow();

    expect(() =>
      FormAnalysisConfigSchema.parse({
        webhookPath: '',
      })
    ).toThrow();
  });

  it('parses per-section analysisGuidanceAr/En and validationDefects on meta', () => {
    const section = InternalFormSectionSchema.parse({
      id: 'anemia_symptoms',
      titleAr: '1- أعراض الأنيميا',
      titleEn: '1- Anemia Symptoms',
      analysisGuidanceAr: 'ركز على أعراض فقر الدم والربط بين الدوخة والهبوط وسقوط الشعر.',
      analysisGuidanceEn: 'Evaluate dizziness, fatigue, and hair loss indicators.',
      fields: [
        {
          id: 'anemiaSymptoms',
          labelAr: 'أعراض الأنيميا',
          labelEn: 'Anemia Symptoms',
          type: 'checkbox',
        },
      ],
    });

    expect(section.analysisGuidanceAr).toContain('فقر الدم');

    const schema = InternalFormSchemaDefinitionSchema.parse({
      analysisConfig: {
        webhookPath: 'nutrishift-72h-food-recall-analysis',
        telemetryBanner: 'food_recall_macros',
      },
      sections: [section],
    });

    expect(schema.analysisConfig?.telemetryBanner).toBe('food_recall_macros');

    const defect = AnalysisValidationDefectSchema.parse({
      code: 'INVALID_FIELD_REF',
      sectionId: 'anemia_symptoms',
      fieldId: 'hallucinatedField',
      message: 'Referenced fieldId does not exist in section anemia_symptoms',
    });

    const meta = AssessmentAiMetaSchema.parse({
      executionId: 'exec-123',
      validationDefects: [defect],
    });

    expect(meta.validationDefects).toHaveLength(1);
    expect(meta.validationDefects?.[0]?.code).toBe('INVALID_FIELD_REF');
  });

  it('parses uiPanels and clinicalDirectives in DB analysisConfig and resolves defaults cleanly', () => {
    const parsed = FormAnalysisConfigSchema.parse({
      webhookPath: 'nutrishift-3-symptoms-ai-analysis',
      outputStructure: ['cons', 'suggestedActions'],
      uiPanels: {
        showOverallTriage: true,
        showPriorityActions: true,
        showClinicalDataQuality: true,
        showCalculatedMetrics: false,
        showSectionSummary: true,
      },
      clinicalDirectives: {
        guidelines: ['KDIGO', 'Rome IV'],
        kpiFocus: ['URINE_HYDRATION_COLOR_INDEX'],
        safetyRules: ['Flag brown urine urgently'],
      },
    });

    const resolved = resolveAnalysisUiConfig(parsed);
    expect(resolved.outputStructure).toEqual(['cons', 'suggestedActions']);
    expect(resolved.panels.showCalculatedMetrics).toBe(false);
    expect(resolved.panels.showSectionSummary).toBe(true);
    expect(parsed.clinicalDirectives?.guidelines).toEqual(['KDIGO', 'Rome IV']);
  });
});
