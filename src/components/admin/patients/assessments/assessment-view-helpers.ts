import { SEEDED_ASSESSMENT_FORMS } from '@/config/forms/seed-catalog';
import type { AdminUiLocale } from '@/config/locale';
import { assessmentsCopyAr } from '@/copy/assessments.ar';
import { assessmentsCopyEn } from '@/copy/assessments.en';
import type {
  AssessmentFormDefinition,
  AssessmentType,
  PatientAssessmentLedgerEntry,
} from '@/modules/assessments/domain/assessment.types';

export type AssessmentViewMode = 'cards' | 'ledger' | 'timeline';

export interface AssessmentFiltersState {
  readonly searchQuery: string;
  readonly assessmentType: string;
  readonly status: string;
  readonly dateRange: string;
  readonly onlyWithAlerts: boolean;
}

export interface BmiClassification {
  readonly key: 'underweight' | 'normal' | 'overweight' | 'obese_1' | 'obese_2' | 'obese_3';
  readonly label: string;
  readonly badgeColorClass: string;
  readonly dotColorClass: string;
}

export interface EnrichedAssessmentEntry extends PatientAssessmentLedgerEntry {
  readonly displayTitle: string;
  readonly formBadge: string;
  readonly isExternal: boolean;
  readonly deltaPreviousKg: number | null;
  readonly deltaBaselineKg: number | null;
  readonly bmiClassification: BmiClassification | null;
  readonly alertTags: readonly string[];
  readonly hasCriticalFlags: boolean;
  readonly targetWeightKg: number | null;
  readonly remainingToTargetKg: number | null;
}

/**
 * Classifies BMI into WHO clinical nutrition categories.
 */
export function classifyBmi(
  bmi: number | null | undefined,
  locale: AdminUiLocale = 'ar'
): BmiClassification | null {
  if (bmi == null || Number.isNaN(bmi) || bmi <= 0) {
    return null;
  }

  const copy = locale === 'en' ? assessmentsCopyEn.vitalsTrajectory.bmiCategories : assessmentsCopyAr.vitalsTrajectory.bmiCategories;

  if (bmi < 18.5) {
    return {
      key: 'underweight',
      label: copy.underweight,
      badgeColorClass: 'bg-sky-50 text-sky-800 border-sky-200',
      dotColorClass: 'bg-sky-500',
    };
  }
  if (bmi < 25.0) {
    return {
      key: 'normal',
      label: copy.normal,
      badgeColorClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
      dotColorClass: 'bg-emerald-500',
    };
  }
  if (bmi < 30.0) {
    return {
      key: 'overweight',
      label: copy.overweight,
      badgeColorClass: 'bg-amber-50 text-amber-800 border-amber-200',
      dotColorClass: 'bg-amber-400',
    };
  }
  if (bmi < 35.0) {
    return {
      key: 'obese_1',
      label: copy.obese_1,
      badgeColorClass: 'bg-orange-50 text-orange-800 border-orange-200',
      dotColorClass: 'bg-orange-500',
    };
  }
  if (bmi < 40.0) {
    return {
      key: 'obese_2',
      label: copy.obese_2,
      badgeColorClass: 'bg-rose-50 text-rose-800 border-rose-200',
      dotColorClass: 'bg-rose-500',
    };
  }
  return {
    key: 'obese_3',
    label: copy.obese_3,
    badgeColorClass: 'bg-purple-50 text-purple-800 border-purple-200',
    dotColorClass: 'bg-purple-600',
  };
}

export interface FormMeta {
  readonly title: string;
  readonly badge: string;
  readonly isExternal: boolean;
  readonly platform?: string;
}

/**
 * Resolves form metadata (title, badge, platform) given a formId and optional locale.
 */
export function resolveFormMeta(
  formId: string | null | undefined,
  locale: AdminUiLocale = 'ar',
  formCatalog?: Readonly<Record<string, AssessmentFormDefinition>>
): FormMeta {
  const dbForm = formId && formCatalog ? formCatalog[formId] : undefined;
  const catalogEntry = dbForm ?? (formId ? SEEDED_ASSESSMENT_FORMS.find((f) => f.formId === formId) : undefined);
  if (catalogEntry) {
    const isExternal = catalogEntry.formKind === 'external';
    const badge = isExternal
      ? (locale === 'en' ? 'External Form' : 'استمارة خارجية')
      : (locale === 'en' ? 'Nutrishift Native' : 'استمارة داخلية');
    const title = locale === 'en' ? catalogEntry.titleEn : catalogEntry.titleAr;
    return {
      title,
      badge,
      isExternal,
      platform: catalogEntry.platform,
    };
  }

  const typeMap: Record<string, { ar: string; en: string }> = {
    intake: {
      ar: 'تقييم حالة التغذية الأساسي',
      en: 'Primary Nutritional Assessment',
    },
    weekly_checkin: {
      ar: 'استمارة المتابعة الأسبوعية',
      en: 'Weekly Follow-up Check-in',
    },
    monthly_reassessment: {
      ar: 'إعادة التقييم الإكلينيكي الشهري',
      en: 'Monthly Clinical Reassessment',
    },
    food_recall: {
      ar: 'استدعاء الوجبات الغذائية',
      en: 'Dietary Food Recall',
    },
    symptoms: {
      ar: 'استمارة تقييم الأعراض والشكاوى',
      en: 'Symptoms & Complaints Assessment',
    },
  };

  if (formId && typeMap[formId]) {
    return {
      title: locale === 'en' ? typeMap[formId].en : typeMap[formId].ar,
      badge: locale === 'en' ? 'Nutrishift Native' : 'استمارة داخلية',
      isExternal: false,
    };
  }

  const isExternal = Boolean(formId && formId.length > 0 && formId !== 'nutrishift-internal-intake');
  const badge = isExternal
    ? (locale === 'en' ? 'External Form' : 'استمارة خارجية')
    : (locale === 'en' ? 'Nutrishift Native' : 'استمارة داخلية');
  const title = formId || (locale === 'en' ? 'Clinical Assessment Form' : 'استمارة التقييم الإكلينيكي');

  return {
    title,
    badge,
    isExternal,
  };
}

/**
 * Resolves the localized display title of an assessment based on the form catalog or type.
 */
export function resolveAssessmentTitle(
  entry: PatientAssessmentLedgerEntry,
  locale: AdminUiLocale = 'ar',
  formCatalog?: Readonly<Record<string, AssessmentFormDefinition>>
): string {
  if (entry.formId) {
    const meta = resolveFormMeta(entry.formId, locale, formCatalog);
    if (meta.title && meta.title !== entry.formId) {
      return meta.title;
    }
  }

  const typeMap: Record<AssessmentType, { ar: string; en: string }> = {
    intake: {
      ar: 'تقييم حالة التغذية الأساسي',
      en: 'Primary Nutritional Assessment',
    },
    weekly_checkin: {
      ar: 'استمارة المتابعة الأسبوعية',
      en: 'Weekly Follow-up Check-in',
    },
    monthly_reassessment: {
      ar: 'إعادة التقييم الإكلينيكي الشهري',
      en: 'Monthly Clinical Reassessment',
    },
    food_recall: {
      ar: 'استدعاء الوجبات الغذائية',
      en: 'Dietary Food Recall',
    },
    symptoms: {
      ar: 'استمارة تقييم الأعراض والشكاوى',
      en: 'Symptoms & Complaints Assessment',
    },
  };

  if (entry.assessmentType && typeMap[entry.assessmentType]) {
    return locale === 'en'
      ? typeMap[entry.assessmentType].en
      : typeMap[entry.assessmentType].ar;
  }

  return (
    entry.erpnextAssessmentName ||
    entry.formId ||
    (locale === 'en' ? 'Clinical Assessment Form' : 'استمارة التقييم الإكلينيكي')
  );
}

/**
 * Extracts alert tags from clinical flags and warnings.
 */
export function extractAlertTags(
  entry: PatientAssessmentLedgerEntry,
  locale: AdminUiLocale = 'ar'
): string[] {
  const alertsCopy = locale === 'en' ? assessmentsCopyEn.alerts : assessmentsCopyAr.alerts;
  const tags: string[] = [];

  if (entry.clinicalFlags.hasChronicDiseases) {
    tags.push(entry.clinicalFlags.chronicDiseasesNotes || alertsCopy.chronicDiseases);
  }
  if (entry.clinicalFlags.hasMedications) {
    tags.push(entry.clinicalFlags.medicationsNotes || alertsCopy.medications);
  }
  if (entry.clinicalFlags.hasAllergies) {
    tags.push(entry.clinicalFlags.allergiesNotes || alertsCopy.allergies);
  }
  if (entry.clinicalFlags.isPregnantOrLactating) {
    tags.push(alertsCopy.pregnancyLactation);
  }
  for (const warning of entry.warnings) {
    if (warning && !tags.includes(warning)) {
      tags.push(warning);
    }
  }

  return tags;
}

/**
 * Calculates longitudinal trajectory deltas (weight changes and BMI categories)
 * relative to baseline and preceding assessments.
 */
export function calculateAssessmentTrajectories(
  assessments: readonly PatientAssessmentLedgerEntry[],
  locale: AdminUiLocale = 'ar',
  formCatalog?: Readonly<Record<string, AssessmentFormDefinition>>
): EnrichedAssessmentEntry[] {
  if (assessments.length === 0) {
    return [];
  }

  // 1. Sort ascending chronologically to compute forward deltas
  const chronological = [...assessments].sort((a, b) => {
    const timeA = new Date(a.submittedAt).getTime();
    const timeB = new Date(b.submittedAt).getTime();
    return timeA - timeB;
  });

  // 2. Identify baseline entry (earliest intake, or first chronological entry)
  const baselineEntry =
    chronological.find((e) => e.assessmentType === 'intake' && e.vitals.weightKg != null) ||
    chronological[0];

  const baselineWeight = baselineEntry?.vitals.weightKg ?? null;

  // 3. Map with trajectory deltas
  const enrichedAscending = chronological.map((entry, index) => {
    const currentWeight = entry.vitals.weightKg ?? null;
    let deltaPreviousKg: number | null = null;
    let deltaBaselineKg: number | null = null;

    if (currentWeight != null) {
      if (baselineWeight != null) {
        deltaBaselineKg = Number((currentWeight - baselineWeight).toFixed(1));
      }

      if (index > 0) {
        const prevWeight = chronological[index - 1].vitals.weightKg ?? null;
        if (prevWeight != null) {
          deltaPreviousKg = Number((currentWeight - prevWeight).toFixed(1));
        }
      }
    }

    const alertTags = extractAlertTags(entry, locale);
    const hasCriticalFlags =
      alertTags.length > 0 ||
      entry.clinicalFlags.hasChronicDiseases ||
      entry.clinicalFlags.hasAllergies;

    // Check target weight from obesityActivity section if recorded
    const obesitySection = entry.sections?.obesityActivity as
      | { targetWeightKg?: number }
      | undefined;
    const targetWeightKg = obesitySection?.targetWeightKg ?? null;
    const remainingToTargetKg =
      currentWeight != null && targetWeightKg != null
        ? Number((currentWeight - targetWeightKg).toFixed(1))
        : null;

    const displayTitle = resolveAssessmentTitle(entry, locale, formCatalog);
    const formMeta = resolveFormMeta(entry.formId, locale, formCatalog);
    const isExternal = formMeta.isExternal;
    const formBadge = formMeta.badge;

    const enriched: EnrichedAssessmentEntry = {
      ...entry,
      displayTitle,
      formBadge,
      isExternal,
      deltaPreviousKg,
      deltaBaselineKg,
      bmiClassification: classifyBmi(entry.vitals.bmi, locale),
      alertTags,
      hasCriticalFlags,
      targetWeightKg,
      remainingToTargetKg,
    };

    return enriched;
  });

  // 4. Return sorted descending (newest submission first for clinician views)
  return enrichedAscending.reverse();
}

/**
 * Filters enriched assessment entries according to the active toolbar filters.
 */
export function filterAssessmentEntries(
  entries: readonly EnrichedAssessmentEntry[],
  filters: AssessmentFiltersState
): EnrichedAssessmentEntry[] {
  const query = filters.searchQuery.trim().toLowerCase();
  const now = new Date();

  return entries.filter((entry) => {
    // 1. Text Search Filter
    if (query) {
      const idMatch = entry.id.toLowerCase().includes(query);
      const titleMatch = entry.displayTitle.toLowerCase().includes(query);
      const subIdMatch = entry.externalSubmissionId.toLowerCase().includes(query);
      const apptMatch = entry.appointmentId?.toLowerCase().includes(query) ?? false;
      const notesMatch = entry.staffNotes?.toLowerCase().includes(query) ?? false;
      const flagsMatch = entry.alertTags.some((tag) => tag.toLowerCase().includes(query));

      if (!idMatch && !titleMatch && !subIdMatch && !apptMatch && !notesMatch && !flagsMatch) {
        return false;
      }
    }

    // 2. Assessment Type Filter
    if (filters.assessmentType !== 'all') {
      if (entry.assessmentType !== filters.assessmentType) {
        return false;
      }
    }

    // 3. Status Filter
    if (filters.status !== 'all') {
      if (entry.status !== filters.status) {
        return false;
      }
    }

    // 4. Date Range Filter
    if (filters.dateRange !== 'all') {
      const submissionDate = new Date(entry.submittedAt);
      if (Number.isNaN(submissionDate.getTime())) {
        return true; // Keep malformed date to surface visibly
      }

      const diffDays = (now.getTime() - submissionDate.getTime()) / (1000 * 60 * 60 * 24);

      if (filters.dateRange === 'last_30_days' && diffDays > 30) {
        return false;
      }
      if (filters.dateRange === 'last_90_days' && diffDays > 90) {
        return false;
      }
      if (filters.dateRange === 'this_year') {
        if (submissionDate.getFullYear() !== now.getFullYear()) {
          return false;
        }
      }
    }

    // 5. Only Alerts Filter
    if (filters.onlyWithAlerts) {
      if (!entry.hasCriticalFlags) {
        return false;
      }
    }

    return true;
  });
}
