import { describe, expect, it } from 'vitest';
import { SEEDED_ASSESSMENT_FORMS } from '@/config/forms/seed-catalog';
import type { AppointmentDoc } from '@/lib/erpnext/types';
import {
  InternalFormSchemaDefinitionSchema,
  type AssessmentFormDefinition,
  type PatientAssessmentLedgerEntry,
} from '@/modules/assessments/domain/assessment.types';
import {
  calculateAssessmentTrajectories,
  classifyBmi,
  computeOverallWeightSummary,
  extractCollectiveAssessmentGuidance,
  filterAssessmentEntries,
  groupAssessmentsByDay,
  paginateAssessmentEntries,
  resolveAssessmentDateRange,
  resolveAssessmentTitle,
  resolveFormMeta,
  resolveLastAppointment,
  resolveRegisteredFilterForms,
  toClinicCalendarDate,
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

    it('keeps weighted deltaPreviousKg continuous across intervening weightless forms', () => {
      const intake = createMockEntry({
        id: 'v1',
        submittedAt: '2026-10-01 10:00:00',
        assessmentType: 'intake',
        vitals: { weightKg: 90.0, heightCm: 170, bmi: 31.1 },
      });
      const foodRecall = createMockEntry({
        id: 'recall-1',
        formId: 'nutrishift-food-recall-72h',
        submittedAt: '2026-10-10 12:00:00',
        assessmentType: 'food_recall',
        vitals: { weightKg: null, heightCm: null, bmi: null },
      });
      const followup = createMockEntry({
        id: 'v2',
        submittedAt: '2026-10-15 10:00:00',
        assessmentType: 'weekly_checkin',
        vitals: { weightKg: 87.5, heightCm: 170, bmi: 30.3 },
      });

      const enriched = calculateAssessmentTrajectories([followup, foodRecall, intake], 'ar');
      expect(enriched[0].id).toBe('v2');
      expect(enriched[0].deltaPreviousKg).toBeCloseTo(-2.5);
      expect(enriched[0].deltaBaselineKg).toBeCloseTo(-2.5);
      expect(enriched[1].id).toBe('recall-1');
      expect(enriched[1].deltaPreviousKg).toBeNull();
      expect(enriched[1].deltaBaselineKg).toBeNull();

      const summary = computeOverallWeightSummary(enriched);
      expect(summary).toEqual({
        baselineWeightKg: 90.0,
        latestWeightKg: 87.5,
        totalDeltaKg: -2.5,
        baselineDateKey: '2026-10-01',
        latestDateKey: '2026-10-15',
        weightedCount: 2,
      });
    });

    it('joins linkedAppointment details from appointments list', () => {
      const appointments: AppointmentDoc[] = [
        {
          name: 'HLC-APP-2026-00044',
          patient: 'PAT-2026-00009',
          appointment_date: '2026-12-01',
          appointment_time: '19:30:00',
          appointment_type: 'متابعة أونلاين',
          practitioner_name: 'د. نيرة طارق',
          status: 'Scheduled',
        },
      ];
      const entry = createMockEntry({
        id: 'e-linked',
        appointmentId: 'HLC-APP-2026-00044',
        submittedAt: '2026-12-01 20:42:04',
      });

      const enriched = calculateAssessmentTrajectories([entry], 'ar', undefined, appointments);
      expect(enriched[0].linkedAppointment).toEqual({
        id: 'HLC-APP-2026-00044',
        date: '2026-12-01',
        time: '19:30:00',
        appointmentType: 'متابعة أونلاين',
        practitionerName: 'د. نيرة طارق',
        status: 'Scheduled',
      });
    });
  });

  describe('toClinicCalendarDate', () => {
    it('keeps MariaDB local datetime anchored without UTC drift and converts UTC ISO timestamps to Cairo day', () => {
      expect(toClinicCalendarDate('2026-12-01 23:45:00')).toBe('2026-12-01');
      // 2026-12-01T22:30:00Z is 2026-12-02 00:30:00 in Africa/Cairo (+02:00)
      expect(toClinicCalendarDate('2026-12-01T22:30:00Z')).toBe('2026-12-02');
    });
  });

  describe('resolveRegisteredFilterForms', () => {
    it('returns only active registered forms from formCatalog and ignores inactive or uncataloged forms', () => {
      const catalog: Record<string, AssessmentFormDefinition> = {
        evu5SnvQzaus: {
          formId: 'evu5SnvQzaus',
          formKind: 'external',
          titleAr: 'تقييم حالة التغذية الأساسي',
          titleEn: 'Primary Nutritional Assessment',
          platform: 'fillout',
          baseUrl: 'https://forms.fillout.com/t/evu5SnvQzaus',
          urlParams: { codeKey: 'code', appointmentKey: 'appointment', phoneKey: 'phone', nameKey: 'name' },
          schemaAdapterKey: 'fillout_evu5SnvQzaus_v1',
          allowMultiplePerAppointment: false,
          isDefaultFallback: true,
          isActive: true,
          sortOrder: 10,
          createdAt: '2026-11-01 00:00:00',
          updatedAt: '2026-11-01 00:00:00',
        },
        retired_form: {
          formId: 'retired_form',
          formKind: 'internal',
          titleAr: 'نموذج قديم موقوف',
          titleEn: 'Retired Form',
          platform: 'internal',
          baseUrl: '/portal/assessments/retired_form',
          urlParams: { codeKey: 'code', appointmentKey: 'appointment', phoneKey: 'phone', nameKey: 'name' },
          schemaAdapterKey: 'internal_form_v1',
          allowMultiplePerAppointment: false,
          isDefaultFallback: false,
          isActive: false,
          sortOrder: 5,
          createdAt: '2026-11-01 00:00:00',
          updatedAt: '2026-11-01 00:00:00',
        },
        aevNFNY2Gcus: {
          formId: 'aevNFNY2Gcus',
          formKind: 'external',
          titleAr: 'استمارة الأعراض والشكاوى الرئيسية',
          titleEn: '3-Symptoms Intake',
          platform: 'fillout',
          baseUrl: 'https://forms.fillout.com/t/aevNFNY2Gcus',
          urlParams: { codeKey: 'code', appointmentKey: 'appointment', phoneKey: 'phone', nameKey: 'name' },
          schemaAdapterKey: 'symptoms_complaint_v1',
          allowMultiplePerAppointment: true,
          isDefaultFallback: false,
          isActive: true,
          sortOrder: 30,
          createdAt: '2026-11-01 00:00:00',
          updatedAt: '2026-11-01 00:00:00',
        },
      };

      const options = resolveRegisteredFilterForms(catalog, 'ar');
      expect(options.map((o) => o.formId)).toEqual(['evu5SnvQzaus', 'aevNFNY2Gcus']);
    });
  });

  describe('resolveLastAppointment', () => {
    it('selects the most recent non-cancelled appointment by date and time', () => {
      const appointments: AppointmentDoc[] = [
        {
          name: 'HLC-APP-OLDER',
          patient: 'PAT-1',
          appointment_date: '2026-11-10',
          appointment_time: '10:00:00',
          status: 'Closed',
        },
        {
          name: 'HLC-APP-CANCELLED-LATEST',
          patient: 'PAT-1',
          appointment_date: '2026-12-05',
          appointment_time: '15:00:00',
          status: 'Cancelled',
        },
        {
          name: 'HLC-APP-LATEST-ACTIVE',
          patient: 'PAT-1',
          appointment_date: '2026-12-01',
          appointment_time: '18:30:00',
          practitioner_name: 'Dr. Sara',
          status: 'Scheduled',
        },
      ];

      const latest = resolveLastAppointment(appointments);
      expect(latest?.id).toBe('HLC-APP-LATEST-ACTIVE');
      expect(latest?.date).toBe('2026-12-01');
    });
  });

  describe('resolveAssessmentDateRange', () => {
    it('computes today, yesterday, last_7_days, this_month, and flags inverted custom ranges', () => {
      const ref = new Date('2026-12-02T12:00:00+02:00');
      expect(resolveAssessmentDateRange('today', '', '', ref)).toEqual({
        from: '2026-12-02',
        to: '2026-12-02',
        isInvalidRange: false,
      });
      expect(resolveAssessmentDateRange('yesterday', '', '', ref)).toEqual({
        from: '2026-12-01',
        to: '2026-12-01',
        isInvalidRange: false,
      });
      expect(resolveAssessmentDateRange('last_7_days', '', '', ref)).toEqual({
        from: '2026-11-26',
        to: '2026-12-02',
        isInvalidRange: false,
      });
      expect(resolveAssessmentDateRange('this_month', '', '', ref)).toEqual({
        from: '2026-12-01',
        to: '2026-12-02',
        isInvalidRange: false,
      });
      expect(resolveAssessmentDateRange('custom', '2026-12-10', '2026-12-01', ref)).toEqual({
        from: '2026-12-10',
        to: '2026-12-01',
        isInvalidRange: true,
      });
    });
  });

  describe('filterAssessmentEntries', () => {
    const defaultFilters: AssessmentFiltersState = {
      searchQuery: '',
      selectedFormIds: [],
      status: 'all',
      datePreset: 'all',
      dateFrom: '',
      dateTo: '',
      onlyWithAlerts: false,
      onlyLastAppointment: false,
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

    it('filters by multi-select registered form checkboxes', () => {
      const entries = calculateAssessmentTrajectories([
        createMockEntry({ id: 'f1', formId: 'evu5SnvQzaus' }),
        createMockEntry({ id: 'f2', formId: 'nutrishift-food-recall-72h' }),
        createMockEntry({ id: 'f3', formId: 'aevNFNY2Gcus' }),
      ], 'ar');

      const filtered = filterAssessmentEntries(entries, {
        ...defaultFilters,
        selectedFormIds: ['evu5SnvQzaus', 'aevNFNY2Gcus'],
      });
      expect(filtered.map((e) => e.id).sort()).toEqual(['f1', 'f3']);
    });

    it('filters by onlyLastAppointment against lastAppointmentId', () => {
      const entries = calculateAssessmentTrajectories([
        createMockEntry({ id: 'a1', appointmentId: 'HLC-APP-2026-00044' }),
        createMockEntry({ id: 'a2', appointmentId: 'HLC-APP-2026-00010' }),
        createMockEntry({ id: 'a3', appointmentId: null }),
      ], 'ar');

      const filtered = filterAssessmentEntries(
        entries,
        { ...defaultFilters, onlyLastAppointment: true },
        { lastAppointmentId: 'HLC-APP-2026-00044' }
      );
      expect(filtered.map((e) => e.id)).toEqual(['a1']);
    });

    it('filters by ready datePreset and custom dateFrom/dateTo boundaries', () => {
      const ref = new Date('2026-12-02T12:00:00+02:00');
      const entries = calculateAssessmentTrajectories([
        createMockEntry({ id: 'd-today', submittedAt: '2026-12-02 09:00:00' }),
        createMockEntry({ id: 'd-yest', submittedAt: '2026-12-01 20:42:04' }),
        createMockEntry({ id: 'd-old', submittedAt: '2026-11-01 10:00:00' }),
      ], 'ar');

      expect(
        filterAssessmentEntries(entries, { ...defaultFilters, datePreset: 'yesterday' }, { referenceDate: ref }).map((e) => e.id)
      ).toEqual(['d-yest']);

      expect(
        filterAssessmentEntries(
          entries,
          { ...defaultFilters, datePreset: 'custom', dateFrom: '2026-12-01', dateTo: '2026-12-02' },
          { referenceDate: ref }
        ).map((e) => e.id)
      ).toEqual(['d-today', 'd-yest']);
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

  describe('paginateAssessmentEntries & groupAssessmentsByDay', () => {
    it('paginates with 6/page default and clamps out-of-range page', () => {
      const items = Array.from({ length: 14 }, (_, idx) =>
        createMockEntry({ id: `item-${idx + 1}`, submittedAt: `2026-11-${String(20 - idx).padStart(2, '0')} 10:00:00` })
      );
      const page1 = paginateAssessmentEntries(items, 1, 6);
      expect(page1.pageItems).toHaveLength(6);
      expect(page1.totalPages).toBe(3);
      expect(page1.startIndex).toBe(1);
      expect(page1.endIndex).toBe(6);

      const clamped = paginateAssessmentEntries(items, 99, 6);
      expect(clamped.currentPage).toBe(3);
      expect(clamped.pageItems).toHaveLength(2);
      expect(clamped.startIndex).toBe(13);
      expect(clamped.endIndex).toBe(14);
    });

    it('groups assessments chronologically by clinic calendar day with Today/Yesterday markers', () => {
      const ref = new Date('2026-12-02T14:00:00+02:00');
      const entries = calculateAssessmentTrajectories([
        createMockEntry({ id: 't1', submittedAt: '2026-12-02 11:00:00' }),
        createMockEntry({ id: 'y1', submittedAt: '2026-12-01 20:45:33' }),
        createMockEntry({ id: 'y2', submittedAt: '2026-12-01 20:42:04' }),
        createMockEntry({ id: 'o1', submittedAt: '2026-11-25 14:00:00' }),
      ], 'ar');

      const groups = groupAssessmentsByDay(entries, ref);
      expect(groups).toHaveLength(3);
      expect(groups[0]).toMatchObject({ dateKey: '2026-12-02', formattedDate: '02/12/2026', relativeLabel: 'today' });
      expect(groups[0].entries).toHaveLength(1);
      expect(groups[1]).toMatchObject({ dateKey: '2026-12-01', formattedDate: '01/12/2026', relativeLabel: 'yesterday' });
      expect(groups[1].entries).toHaveLength(2);
      expect(groups[2]).toMatchObject({ dateKey: '2026-11-25', formattedDate: '25/11/2026', relativeLabel: null });
      expect(groups[2].entries).toHaveLength(1);
    });
  });

  describe('extractCollectiveAssessmentGuidance', () => {
    it('aggregates deduplicated cons and suggestedActions across sectionAiAnalysis, priorityActions, and form catalog titles', () => {
      const formCatalog: Record<string, AssessmentFormDefinition> = {
        evu5SnvQzaus: {
          formId: 'evu5SnvQzaus',
          formKind: 'external',
          titleAr: 'تقييم حالة التغذية الأساسي',
          titleEn: 'Primary Nutritional Assessment',
          platform: 'fillout',
          baseUrl: 'https://forms.fillout.com/t/evu5SnvQzaus',
          urlParams: { codeKey: 'code', appointmentKey: 'appointment', phoneKey: 'phone', nameKey: 'name' },
          schemaAdapterKey: 'fillout_evu5SnvQzaus_v1',
          allowMultiplePerAppointment: false,
          isDefaultFallback: true,
          isActive: true,
          sortOrder: 10,
          formSchema: InternalFormSchemaDefinitionSchema.parse({
            version: 1,
            sections: [
              {
                id: 'dietary_habits',
                titleAr: 'العادات الغذائية',
                titleEn: 'Dietary Habits',
                fields: [{ id: 'f1', labelAr: 'سؤال', labelEn: 'Question', type: 'text', required: false }],
              },
              {
                id: 'medical_history',
                titleAr: 'التاريخ الطبي',
                titleEn: 'Medical History',
                fields: [{ id: 'f2', labelAr: 'سؤال ٢', labelEn: 'Question 2', type: 'text', required: false }],
              },
            ],
          }),
          createdAt: '2026-11-01 00:00:00',
          updatedAt: '2026-11-01 00:00:00',
        },
      };

      const entry = createMockEntry({
        id: 'guidance-1',
        formId: 'evu5SnvQzaus',
        clinicalFlags: {
          hasChronicDiseases: false,
          hasMedications: false,
          hasAllergies: false,
          isPregnantOrLactating: false,
        },
        sections: {
          aiAnalysisMeta: {
            priorityActions: ['تأكيد فحص الحديد خلال 48 ساعة', 'رفع البروتين في الإفطار'],
          },
          sectionAiAnalysis: {
            dietary_habits: {
              sectionId: 'dietary_habits',
              pros: [{ textAr: 'انتظام شرب الماء', fieldIds: [] }],
              cons: [
                { textAr: 'نقص الألياف اليومية', textEn: 'Low daily fiber', fieldIds: [] },
                { textAr: 'اعتماد على سكريات سريعة', textEn: 'Reliance on simple sugars', fieldIds: [] },
              ],
              suggestedActions: [
                { textAr: 'رفع البروتين في الإفطار', textEn: 'Increase breakfast protein', fieldIds: [] },
                { textAr: 'إضافة طبق سلطة للغداء', textEn: 'Add salad at lunch', fieldIds: [] },
              ],
              highlights: [],
              recommendations: [],
              matchedFields: [],
            },
            medical_history: {
              sectionId: 'medical_history',
              pros: [],
              cons: [
                { textAr: 'نقص الألياف اليومية', textEn: 'Low daily fiber', fieldIds: [] },
                { textAr: 'ارتفاع ضغط غير منتظم', textEn: 'Irregular blood pressure', fieldIds: [] },
              ],
              suggestedActions: [],
              highlights: [],
              recommendations: ['قياس الضغط صباحاً ومساءً'],
              matchedFields: [],
            },
          },
        },
      });

      const arGuidance = extractCollectiveAssessmentGuidance(entry, 'ar', formCatalog);
      expect(arGuidance.hasClinicalAnalysis).toBe(true);
      expect(arGuidance.cons.map((item) => item.text)).toEqual([
        'نقص الألياف اليومية',
        'اعتماد على سكريات سريعة',
        'ارتفاع ضغط غير منتظم',
      ]);
      expect(arGuidance.cons[0].sectionTitle).toBe('العادات الغذائية');
      expect(arGuidance.cons[2].sectionTitle).toBe('التاريخ الطبي');
      expect(arGuidance.suggestedActions.map((item) => item.text)).toEqual([
        'تأكيد فحص الحديد خلال 48 ساعة',
        'رفع البروتين في الإفطار',
        'إضافة طبق سلطة للغداء',
        'قياس الضغط صباحاً ومساءً',
      ]);
      expect(arGuidance.suggestedActions[0].sectionTitle).toBe('أولوية');

      const enGuidance = extractCollectiveAssessmentGuidance(entry, 'en', formCatalog);
      expect(enGuidance.cons.map((item) => item.text)).toEqual([
        'Low daily fiber',
        'Reliance on simple sugars',
        'Irregular blood pressure',
      ]);
      expect(enGuidance.cons[0].sectionTitle).toBe('Dietary Habits');
    });

    it('falls back to foodRecallAnalysis defects and proposed fixes for 72h food recall entries', () => {
      const recallEntry = createMockEntry({
        id: 'recall-guidance-1',
        formId: 'nutrishift-food-recall-72h',
        assessmentType: 'food_recall',
        sections: {
          foodRecallAnalysis: {
            recallMeta: {
              recallId: '11111111-1111-4111-8111-111111111111',
              recallScope: '72-h',
              totalDays: 3,
              recordedDays: 3,
              coveragePct: 100,
              collectedVia: 'fillout',
            },
            recallDays: [],
            overallAverages: {
              recordedDaysCount: 3,
              avgDailyCaloriesKcal: 1850,
              avgDailyProteinG: 62,
              avgDailyCarbsG: 240,
              avgDailyFatG: 70,
              avgDailyFiberG: 11,
              macroCalorieSplitPct: { proteinPct: 14, carbsPct: 52, fatPct: 34 },
            },
            clinicalAssessment: {
              identifiedNutritionalDefects: [
                {
                  category: 'micronutrient_and_fiber_deficit',
                  issue: 'انخفاض حاد في الألياف النباتية',
                  evidenceFromLog: '11 جم/يوم فقط',
                  severity: 'high',
                },
              ],
              proposedNutritionalFixes: [
                {
                  targetMealOrHabit: 'الإفطار',
                  currentChoice: 'خبز أبيض ومربى',
                  recommendedSwap: 'خبز حبوب كاملة مع بيض وخضروات',
                  clinicalRationale: 'تحسين الشبع والألياف',
                },
              ],
              summaryOfAnalysis: 'ملخص',
            },
          },
        },
      });

      const guidance = extractCollectiveAssessmentGuidance(recallEntry, 'ar');
      expect(guidance.hasClinicalAnalysis).toBe(true);
      expect(guidance.cons).toEqual([
        { text: 'انخفاض حاد في الألياف النباتية', sectionTitle: 'تحليل الوجبات' },
      ]);
      expect(guidance.suggestedActions).toEqual([
        { text: 'الإفطار: خبز حبوب كاملة مع بيض وخضروات', sectionTitle: 'تحليل الوجبات' },
      ]);
    });

    it('includes deterministic rule actions when clinicalFlags match schema analysis rules', () => {
      const flaggedEntry = createMockEntry({
        id: 'flagged-1',
        formId: 'evu5SnvQzaus',
        clinicalFlags: {
          hasChronicDiseases: false,
          hasMedications: false,
          hasAllergies: true,
          allergiesNotes: 'Peanut allergy',
          isPregnantOrLactating: false,
        },
        sections: {},
      });

      const guidance = extractCollectiveAssessmentGuidance(flaggedEntry, 'ar');
      expect(guidance.hasClinicalAnalysis).toBe(true);
      expect(guidance.suggestedActions.length).toBeGreaterThan(0);
    });

    it('returns empty arrays with hasClinicalAnalysis false when no analysis or triggered rules exist yet', () => {
      const bareEntry = createMockEntry({
        id: 'bare-1',
        clinicalFlags: {
          hasChronicDiseases: false,
          hasMedications: false,
          hasAllergies: false,
          isPregnantOrLactating: false,
        },
        sections: {},
      });
      const guidance = extractCollectiveAssessmentGuidance(bareEntry, 'ar');
      expect(guidance).toEqual({
        cons: [],
        suggestedActions: [],
        hasClinicalAnalysis: false,
      });
    });
  });
});
