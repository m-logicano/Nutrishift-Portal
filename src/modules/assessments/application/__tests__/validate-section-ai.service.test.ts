import { describe, expect, it } from 'vitest';
import type { InternalFormSchemaDefinition, SectionAiAnalysisEntry } from '../../domain/assessment.types';
import { validateSectionAiAgainstFormSchema } from '../validate-section-ai.service';

const sampleSchema: InternalFormSchemaDefinition = {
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
      fields: [
        {
          id: 'anemiaSymptoms',
          labelAr: 'أعراض الأنيميا',
          labelEn: 'Anemia Symptoms',
          type: 'checkbox',
          required: false,
        },
      ],
    },
    {
      id: 'gi_colon_health',
      titleAr: '3- صحة الجهاز الهضمي',
      titleEn: '3- GI Health',
      fields: [
        {
          id: 'hasGiProblems',
          labelAr: 'مشاكل الهضم',
          labelEn: 'Has GI Problems',
          type: 'radio',
          required: false,
        },
      ],
    },
  ],
};

describe('validateSectionAiAgainstFormSchema', () => {
  it('detects MISSING_SECTION, UNKNOWN_SECTION, and INVALID_FIELD_REF and strips unknown fieldIds when strictValidation is true', () => {
    const incoming: Record<string, SectionAiAnalysisEntry> = {
      anemia_symptoms: {
        sectionId: 'anemia_symptoms',
        pros: [
          { textAr: 'غياب أعراض حادة', fieldIds: ['anemiaSymptoms', 'hallucinated_field'] },
        ],
        cons: [
          { textAr: 'دوخة خفيفة', fieldIds: ['nonexistent_field'] },
        ],
        suggestedActions: [
          { textAr: 'تحليل CBC', fieldIds: ['anemiaSymptoms'] },
        ],
        highlights: [],
        recommendations: [],
        matchedFields: [],
      },
      hallucinated_section: {
        sectionId: 'hallucinated_section',
        pros: [],
        cons: [],
        suggestedActions: [],
        highlights: [],
        recommendations: [],
        matchedFields: [],
      },
    };

    const result = validateSectionAiAgainstFormSchema(incoming, sampleSchema);

    expect(result.defects.map((d) => d.code)).toEqual(
      expect.arrayContaining(['MISSING_SECTION', 'UNKNOWN_SECTION', 'INVALID_FIELD_REF'])
    );
    expect(result.defects).toContainEqual(
      expect.objectContaining({ code: 'MISSING_SECTION', sectionId: 'gi_colon_health' })
    );
    expect(result.defects).toContainEqual(
      expect.objectContaining({ code: 'UNKNOWN_SECTION', sectionId: 'hallucinated_section' })
    );
    expect(result.defects).toContainEqual(
      expect.objectContaining({
        code: 'INVALID_FIELD_REF',
        sectionId: 'anemia_symptoms',
        fieldId: 'hallucinated_field',
      })
    );

    expect(result.sanitizedSections.hallucinated_section).toBeUndefined();
    expect(result.sanitizedSections.anemia_symptoms?.pros[0]?.fieldIds).toEqual(['anemiaSymptoms']);
    expect(result.sanitizedSections.anemia_symptoms?.cons[0]?.fieldIds).toEqual([]);
  });

  it('returns empty defects array when all schema sections and fieldIds match cleanly', () => {
    const incoming: Record<string, SectionAiAnalysisEntry> = {
      anemia_symptoms: {
        sectionId: 'anemia_symptoms',
        pros: [{ textAr: 'سليم', fieldIds: ['anemiaSymptoms'] }],
        cons: [],
        suggestedActions: [],
        highlights: [],
        recommendations: [],
        matchedFields: [],
      },
      gi_colon_health: {
        sectionId: 'gi_colon_health',
        pros: [{ textAr: 'انتظام الهضم', fieldIds: ['hasGiProblems'] }],
        cons: [],
        suggestedActions: [],
        highlights: [],
        recommendations: [],
        matchedFields: [],
      },
    };

    const result = validateSectionAiAgainstFormSchema(incoming, sampleSchema);
    expect(result.defects).toEqual([]);
    expect(Object.keys(result.sanitizedSections)).toEqual(['anemia_symptoms', 'gi_colon_health']);
  });
});
