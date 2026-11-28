import { describe, expect, it } from 'vitest';
import { SEEDED_ASSESSMENT_FORMS } from '@/config/forms/seed-catalog';
import { InternalFormSchemaDefinitionSchema } from '@/modules/assessments/domain/assessment.types';
import type { PatientAssessmentLedgerEntry } from '@/modules/assessments/domain/assessment.types';
import {
  calculateAssessmentTrajectories,
  classifyBmi,
  filterAssessmentEntries,
  resolveAssessmentTitle,
  resolveFormMeta,
  type AssessmentFiltersState,
} from '../assessment-view-helpers';

function createMockEntry(overrides: Partial<PatientAssessmentLedgerEntry>): PatientAssessmentLedgerEntry {
  return {
    id: 'entry-uuid-1',
    externalSubmissionId: 'sub-001',
    formId: 'evu5SnvQzaus',
    appointmentId: 'APT-1001',
    dispatchId: null,
    patientId: 'PAT-1',
    patientNameSubmitted: 'Sara Ahmed',
    patientPhoneSubmitted: '01012345678',
    patientEmailSubmitted: null,
    status: 'Approved',
    modality: 'online-care',
    assessmentType: 'intake',
    identityTier: 'Tier_1',
    conflictReason: null,
    warnings: [],
    vitals: {
      weightKg: 89.5,
      heightCm: 167,
      bmi: 32.1,
      age: 32,
      gender: 'Female',
    },
    clinicalFlags: {
      hasChronicDiseases: true,
      chronicDiseasesNotes: 'Pre-diabetes',
      hasMedications: true,
      medicationsNotes: 'Glucophage 500',
      hasAllergies: true,
      allergiesNotes: 'Peanut allergy',
      isPregnantOrLactating: false,
    },
    sections: {},
    rawUnmappedQuestions: [],
    syncStatus: {
      mariadb: { status: 'synced' },
      erpnext_assessment: { status: 'synced' },
      erpnext_vitals: { status: 'synced' },
    },
    erpnextAssessmentName: 'CLIN-ASM-2026-0042',
    erpnextVitalsName: 'VIT-2026-00109',
    staffNotes: 'Target weight set to 72kg',
    reviewedBy: 'Dr. Nouran',
    reviewedAt: '2026-10-06T10:00:00Z',
    version: 1,
    submittedAt: '2026-10-05T09:00:00Z',
    createdAt: '2026-10-05T09:00:00Z',
    updatedAt: '2026-10-06T10:00:00Z',
    ...overrides,
  };
}

describe('assessment-view-helpers', () => {
  describe('classifyBmi', () => {
    it('returns null for null or invalid BMI values', () => {
      expect(classifyBmi(null, 'ar')).toBeNull();
      expect(classifyBmi(undefined, 'ar')).toBeNull();
      expect(classifyBmi(0, 'ar')).toBeNull();
    });

    it('classifies normal weight correctly', () => {
      const result = classifyBmi(22.5, 'ar');
      expect(result).not.toBeNull();
      expect(result?.key).toBe('normal');
      expect(result?.label).toBe('وزن طبيعي وصحي');
    });

    it('classifies overweight and obesity classes accurately', () => {
      expect(classifyBmi(27.4, 'ar')?.key).toBe('overweight');
      expect(classifyBmi(32.1, 'ar')?.key).toBe('obese_1');
      expect(classifyBmi(37.5, 'ar')?.key).toBe('obese_2');
      expect(classifyBmi(42.0, 'ar')?.key).toBe('obese_3');
    });
  });

  describe('resolveFormMeta', () => {
    it('resolves seeded external fillout form correctly', () => {
      const arMeta = resolveFormMeta('evu5SnvQzaus', 'ar');
      expect(arMeta.title).toBe('تقييم حالة التغذية الأساسي');
      expect(arMeta.badge).toBe('استمارة خارجية');
      expect(arMeta.isExternal).toBe(true);

      const enMeta = resolveFormMeta('evu5SnvQzaus', 'en');
      expect(enMeta.title).toBe('Primary Nutritional Assessment');
      expect(enMeta.badge).toBe('External Form');
      expect(enMeta.isExternal).toBe(true);
    });

    it('retires nutrishift-internal-intake and keeps strictly 3 active forms with valid analysisConfig', () => {
      const formIds = SEEDED_ASSESSMENT_FORMS.map((f) => f.formId);
      expect(formIds).toEqual([
        'evu5SnvQzaus',
        'nutrishift-food-recall-72h',
        'aevNFNY2Gcus',
      ]);

      for (const form of SEEDED_ASSESSMENT_FORMS) {
        const parsed = InternalFormSchemaDefinitionSchema.parse(form.formSchema);
        expect(parsed.analysisConfig).toBeDefined();
        expect(parsed.analysisConfig?.webhookPath || parsed.analysisConfig?.webhookUrl).toBeTruthy();
      }

      const removedMeta = resolveFormMeta('nutrishift-internal-intake', 'ar');
      expect(removedMeta.badge).toBe('استمارة خارجية');
      expect(removedMeta.isExternal).toBe(true);
    });

    it('resolves type-based formId when not seeded', () => {
      const meta = resolveFormMeta('weekly_checkin', 'ar');
      expect(meta.title).toBe('استمارة المتابعة الأسبوعية');
      expect(meta.badge).toBe('استمارة داخلية');
      expect(meta.isExternal).toBe(false);
    });

    it('handles null/undefined and unrecognized formId gracefully', () => {
      expect(resolveFormMeta(null, 'ar').title).toBe('استمارة التقييم الإكلينيكي');
      expect(resolveFormMeta(undefined, 'en').title).toBe('Clinical Assessment Form');
      expect(resolveFormMeta('CUSTOM-FORM-999', 'ar').title).toBe('CUSTOM-FORM-999');
    });

    it('prefers DB formCatalog entries over hardcoded seeded catalog', () => {
      const dbCatalog = {
        evu5SnvQzaus: {
          formId: 'evu5SnvQzaus',
          formKind: 'external' as const,
          titleAr: 'عنوان مخصص من قاعدة البيانات',
          titleEn: 'Custom DB Title',
          platform: 'fillout' as const,
          baseUrl: 'https://forms.fillout.com/t/evu5SnvQzaus',
          urlParams: { codeKey: 'code', appointmentKey: 'appointment', phoneKey: 'phone', nameKey: 'name' },
          schemaAdapterKey: 'fillout_evu5SnvQzaus_v1',
          allowMultiplePerAppointment: false,
          isDefaultFallback: true,
          isActive: true,
          sortOrder: 10,
          createdAt: '2026-11-25 00:00:00',
          updatedAt: '2026-11-25 00:00:00',
        },
      };

      const arMeta = resolveFormMeta('evu5SnvQzaus', 'ar', dbCatalog);
      expect(arMeta.title).toBe('عنوان مخصص من قاعدة البيانات');

      const enMeta = resolveFormMeta('evu5SnvQzaus', 'en', dbCatalog);
      expect(enMeta.title).toBe('Custom DB Title');
    });
  });

  describe('resolveAssessmentTitle', () => {
    it('resolves seeded Fillout comprehensive title in Arabic', () => {
      const entry = createMockEntry({ formId: 'evu5SnvQzaus', assessmentType: 'intake' });
      const title = resolveAssessmentTitle(entry, 'ar');
      expect(title).toBe('تقييم حالة التغذية الأساسي');
    });

    it('falls back to assessment type label if formId is unrecognized', () => {
      const entry = createMockEntry({ formId: 'custom-unregistered', assessmentType: 'weekly_checkin' });
      const title = resolveAssessmentTitle(entry, 'ar');
      expect(title).toBe('استمارة المتابعة الأسبوعية');
    });
  });

  describe('calculateAssessmentTrajectories', () => {
    it('calculates deltas relative to baseline and previous visits', () => {
      const visit1 = createMockEntry({
        id: 'v1',
        submittedAt: '2026-10-01T10:00:00Z',
        assessmentType: 'intake',
        vitals: { weightKg: 90.0, heightCm: 170, bmi: 31.1 },
      });
      const visit2 = createMockEntry({
        id: 'v2',
        submittedAt: '2026-10-15T10:00:00Z',
        assessmentType: 'weekly_checkin',
        vitals: { weightKg: 88.0, heightCm: 170, bmi: 30.4 },
      });
      const visit3 = createMockEntry({
        id: 'v3',
        submittedAt: '2026-11-01T10:00:00Z',
        assessmentType: 'monthly_reassessment',
        vitals: { weightKg: 85.5, heightCm: 170, bmi: 29.6 },
      });

      const enriched = calculateAssessmentTrajectories([visit3, visit1, visit2], 'ar');

      // Returned sorted descending (v3, v2, v1)
      expect(enriched).toHaveLength(3);
      expect(enriched[0].id).toBe('v3');
      expect(enriched[0].deltaPreviousKg).toBeCloseTo(-2.5);
      expect(enriched[0].deltaBaselineKg).toBeCloseTo(-4.5);

      expect(enriched[1].id).toBe('v2');
      expect(enriched[1].deltaPreviousKg).toBeCloseTo(-2.0);
      expect(enriched[1].deltaBaselineKg).toBeCloseTo(-2.0);

      expect(enriched[2].id).toBe('v1');
      expect(enriched[2].deltaPreviousKg).toBeNull(); // baseline
      expect(enriched[2].deltaBaselineKg).toBe(0);
    });
  });

  describe('filterAssessmentEntries', () => {
    const defaultFilters: AssessmentFiltersState = {
      searchQuery: '',
      assessmentType: 'all',
      status: 'all',
      dateRange: 'all',
      onlyWithAlerts: false,
    };

    it('filters by search query matching appointment or notes', () => {
      const e1 = calculateAssessmentTrajectories([
        createMockEntry({ id: 'e1', appointmentId: 'APT-999', staffNotes: 'Patient doing well' }),
        createMockEntry({ id: 'e2', appointmentId: 'APT-111', staffNotes: 'Needs stricter diet' }),
      ], 'ar');

      const filtered = filterAssessmentEntries(e1, { ...defaultFilters, searchQuery: 'stricter' });
      expect(filtered).toHaveLength(1);
      expect(filtered[0].id).toBe('e2');
    });

    it('filters by onlyWithAlerts toggle', () => {
      const e1 = calculateAssessmentTrajectories([
        createMockEntry({
          id: 'with-alert',
          clinicalFlags: {
            hasChronicDiseases: true,
            hasMedications: false,
            hasAllergies: false,
            isPregnantOrLactating: false,
          },
        }),
        createMockEntry({
          id: 'without-alert',
          clinicalFlags: {
            hasChronicDiseases: false,
            hasMedications: false,
            hasAllergies: false,
            isPregnantOrLactating: false,
          },
        }),
      ], 'ar');

      const filtered = filterAssessmentEntries(e1, { ...defaultFilters, onlyWithAlerts: true });
      expect(filtered).toHaveLength(1);
      expect(filtered[0].id).toBe('with-alert');
    });
  });
});
