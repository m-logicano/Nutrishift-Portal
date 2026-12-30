import { ASSESSMENT_CONFIG, type AssessmentDatePreset } from '@/config/assessments';
import {
  extractAssessmentAiMeta,
  resolveSectionAiAnalysis,
} from '@/components/admin/assessments/dynamic/resolve-section-ai-analysis';
import { SEEDED_ASSESSMENT_FORMS } from '@/config/forms/seed-catalog';
import type { AdminUiLocale } from '@/config/locale';
import { PATIENT_PROFILE_CONFIG } from '@/config/patient-profile';
import { assessmentsCopyAr } from '@/copy/assessments.ar';
import { assessmentsCopyEn } from '@/copy/assessments.en';
import type { AppointmentDoc } from '@/lib/erpnext/types';
import {
  addClinicDays,
  formatClinicDateTime,
  formatDateDDMMYYYY,
  getCairoOffset,
  getClinicToday,
} from '@/lib/timezone';
import type {
  AiClinicalPoint,
  AssessmentFormDefinition,
  AssessmentType,
  PatientAssessmentLedgerEntry,
  RecommendationDispatchSummary,
  SectionAiAnalysisEntry,
} from '@/modules/assessments/domain/assessment.types';
import type { UnifiedFoodRecallAnalysis } from '@/modules/assessments/domain/food-recall.types';

export type AssessmentViewMode = 'timeline' | 'cards' | 'ledger';

export interface AssessmentFiltersState {
  readonly searchQuery: string;
  readonly selectedFormIds: readonly string[];
  readonly status: string;
  readonly datePreset: AssessmentDatePreset;
  readonly dateFrom: string;
  readonly dateTo: string;
  readonly onlyWithAlerts: boolean;
  readonly onlyLastAppointment: boolean;
}

export interface LinkedAppointmentSummary {
  readonly id: string;
  readonly date: string | null;
  readonly time: string | null;
  readonly appointmentType: string | null;
  readonly practitionerName: string | null;
  readonly status: string;
}

export interface RegisteredFilterFormOption {
  readonly formId: string;
  readonly title: string;
  readonly isExternal: boolean;
  readonly sortOrder: number;
}

export interface OverallWeightSummary {
  readonly baselineWeightKg: number;
  readonly latestWeightKg: number;
  readonly totalDeltaKg: number;
  readonly baselineDateKey: string | null;
  readonly latestDateKey: string | null;
  readonly weightedCount: number;
}

export interface AssessmentTimelineDayGroup {
  readonly dateKey: string;
  readonly formattedDate: string;
  readonly relativeLabel: 'today' | 'yesterday' | null;
  readonly entries: readonly EnrichedAssessmentEntry[];
}

export interface PaginatedAssessmentsResult<T> {
  readonly pageItems: readonly T[];
  readonly currentPage: number;
  readonly totalPages: number;
  readonly pageSize: number;
  readonly totalItems: number;
  readonly startIndex: number;
  readonly endIndex: number;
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
  readonly linkedAppointment: LinkedAppointmentSummary | null;
  readonly submittedDateKey: string | null;
  readonly submittedTimeStr: string | null;
  readonly recommendationDispatch?: RecommendationDispatchSummary | null;
}

const LOCAL_MARIADB_REGEX = /^(\d{4}-\d{2}-\d{2})(?:[ T](\d{2}:\d{2}(?::\d{2})?))?$/;
const EXPLICIT_TZ_REGEX = /(Z|[+-]\d{2}:?\d{2})$/i;
const ISO_DATE_PREFIX_REGEX = /^(\d{4}-\d{2}-\d{2})/;

function normalizeHour24(timeStr: string): string {
  return timeStr.startsWith('24:') ? `00${timeStr.slice(2)}` : timeStr;
}

/**
 * Extracts the clinic-timezone calendar date ('YYYY-MM-DD') from a timestamp.
 * Preserves MariaDB local datetimes directly and converts explicit UTC/offset instants to Africa/Cairo.
 */
export function toClinicCalendarDate(raw: string | null | undefined): string | null {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return null;

  if (!EXPLICIT_TZ_REGEX.test(trimmed)) {
    const localMatch = LOCAL_MARIADB_REGEX.exec(trimmed);
    if (localMatch) {
      return localMatch[1];
    }
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return null;
  return getClinicToday(parsed);
}

/**
 * Extracts the clinic-timezone time string ('HH:mm:ss') from a timestamp.
 */
export function toClinicDisplayTime(raw: string | null | undefined): string | null {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return null;

  if (!EXPLICIT_TZ_REGEX.test(trimmed)) {
    const localMatch = LOCAL_MARIADB_REGEX.exec(trimmed);
    if (localMatch) {
      const timePart = localMatch[2];
      if (!timePart) return null;
      return normalizeHour24(timePart.length === 5 ? `${timePart}:00` : timePart);
    }
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return null;
  const formatted = formatClinicDateTime(parsed);
  const timePart = formatted.split(' ')[1];
  return timePart ? normalizeHour24(timePart) : null;
}

function toClinicTimestampMs(raw: string | null | undefined): number {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return 0;

  if (!EXPLICIT_TZ_REGEX.test(trimmed)) {
    const localMatch = LOCAL_MARIADB_REGEX.exec(trimmed);
    if (localMatch) {
      const datePart = localMatch[1];
      const timePart = normalizeHour24(
        localMatch[2] ? (localMatch[2].length === 5 ? `${localMatch[2]}:00` : localMatch[2]) : '00:00:00'
      );
      const offset = getCairoOffset(datePart);
      return new Date(`${datePart}T${timePart}${offset}`).getTime();
    }
  }

  const ms = new Date(trimmed).getTime();
  return Number.isNaN(ms) ? 0 : ms;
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

  const copy =
    locale === 'en'
      ? assessmentsCopyEn.vitalsTrajectory.bmiCategories
      : assessmentsCopyAr.vitalsTrajectory.bmiCategories;

  if (bmi < 18.5) {
    return { key: 'underweight', label: copy.underweight, badgeColorClass: 'bg-sky-50 text-sky-800 border-sky-200', dotColorClass: 'bg-sky-500' };
  }
  if (bmi < 25.0) {
    return { key: 'normal', label: copy.normal, badgeColorClass: 'bg-emerald-50 text-emerald-800 border-emerald-200', dotColorClass: 'bg-emerald-500' };
  }
  if (bmi < 30.0) {
    return { key: 'overweight', label: copy.overweight, badgeColorClass: 'bg-amber-50 text-amber-800 border-amber-200', dotColorClass: 'bg-amber-400' };
  }
  if (bmi < 35.0) {
    return { key: 'obese_1', label: copy.obese_1, badgeColorClass: 'bg-orange-50 text-orange-800 border-orange-200', dotColorClass: 'bg-orange-500' };
  }
  if (bmi < 40.0) {
    return { key: 'obese_2', label: copy.obese_2, badgeColorClass: 'bg-rose-50 text-rose-800 border-rose-200', dotColorClass: 'bg-rose-500' };
  }
  return { key: 'obese_3', label: copy.obese_3, badgeColorClass: 'bg-purple-50 text-purple-800 border-purple-200', dotColorClass: 'bg-purple-600' };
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
  const catalogEntry =
    dbForm ?? (formId ? SEEDED_ASSESSMENT_FORMS.find((f) => f.formId === formId) : undefined);

  if (catalogEntry) {
    const isExternal = catalogEntry.formKind === 'external';
    const badge = isExternal
      ? locale === 'en' ? 'External Form' : 'استمارة خارجية'
      : locale === 'en' ? 'Nutrishift Native' : 'استمارة داخلية';
    const title = locale === 'en' ? catalogEntry.titleEn : catalogEntry.titleAr;
    return { title, badge, isExternal, platform: catalogEntry.platform };
  }

  const typeMap: Record<string, { ar: string; en: string }> = {
    intake: { ar: 'تقييم حالة التغذية الأساسي', en: 'Primary Nutritional Assessment' },
    weekly_checkin: { ar: 'استمارة المتابعة الأسبوعية', en: 'Weekly Follow-up Check-in' },
    monthly_reassessment: { ar: 'إعادة التقييم الإكلينيكي الشهري', en: 'Monthly Clinical Reassessment' },
    food_recall: { ar: 'استدعاء الوجبات الغذائية', en: 'Dietary Food Recall' },
    symptoms: { ar: 'استمارة تقييم الأعراض والشكاوى', en: 'Symptoms & Complaints Assessment' },
  };

  if (formId && typeMap[formId]) {
    return {
      title: locale === 'en' ? typeMap[formId].en : typeMap[formId].ar,
      badge: locale === 'en' ? 'Nutrishift Native' : 'استمارة داخلية',
      isExternal: false,
    };
  }

  const isExternal = Boolean(formId && formId.length > 0);
  const badge = isExternal
    ? locale === 'en' ? 'External Form' : 'استمارة خارجية'
    : locale === 'en' ? 'Nutrishift Native' : 'استمارة داخلية';
  const title = formId || (locale === 'en' ? 'Clinical Assessment Form' : 'استمارة التقييم الإكلينيكي');
  return { title, badge, isExternal };
}

/**
 * Returns strictly the active registered assessment forms from DB catalog (or active seeded catalog fallback).
 */
export function resolveRegisteredFilterForms(
  formCatalog?: Readonly<Record<string, AssessmentFormDefinition>>,
  locale: AdminUiLocale = 'ar'
): RegisteredFilterFormOption[] {
  const catalogValues = formCatalog ? Object.values(formCatalog) : [];
  const source =
    catalogValues.length > 0
      ? catalogValues.filter((form) => form.isActive)
      : SEEDED_ASSESSMENT_FORMS.filter((form) => form.isActive);

  return source
    .map((form) => ({
      formId: form.formId,
      title: locale === 'en' ? form.titleEn : form.titleAr,
      isExternal: form.formKind === 'external',
      sortOrder: form.sortOrder,
    }))
    .sort((a, b) => a.sortOrder - b.sortOrder || a.title.localeCompare(b.title));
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
    intake: { ar: 'تقييم حالة التغذية الأساسي', en: 'Primary Nutritional Assessment' },
    weekly_checkin: { ar: 'استمارة المتابعة الأسبوعية', en: 'Weekly Follow-up Check-in' },
    monthly_reassessment: { ar: 'إعادة التقييم الإكلينيكي الشهري', en: 'Monthly Clinical Reassessment' },
    food_recall: { ar: 'استدعاء الوجبات الغذائية', en: 'Dietary Food Recall' },
    symptoms: { ar: 'استمارة تقييم الأعراض والشكاوى', en: 'Symptoms & Complaints Assessment' },
  };

  if (entry.assessmentType && typeMap[entry.assessmentType]) {
    return locale === 'en' ? typeMap[entry.assessmentType].en : typeMap[entry.assessmentType].ar;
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

function toLinkedAppointmentSummary(appt: AppointmentDoc): LinkedAppointmentSummary {
  const rawDate = (appt.appointment_date || appt.encounter_date || '').trim();
  const dateMatch = ISO_DATE_PREFIX_REGEX.exec(rawDate);
  const rawTime = (appt.appointment_time || appt.encounter_time || '').trim();

  return {
    id: appt.name,
    date: dateMatch ? dateMatch[1] : null,
    time: rawTime || null,
    appointmentType: appt.appointment_type?.trim() || null,
    practitionerName: appt.practitioner_name?.trim() || null,
    status: appt.status,
  };
}

/**
 * Resolves the most recent non-cancelled/non-no-show appointment chronologically.
 */
export function resolveLastAppointment(
  appointments: readonly AppointmentDoc[]
): LinkedAppointmentSummary | null {
  const excluded: readonly string[] = PATIENT_PROFILE_CONFIG.appointmentStatusBuckets.cancelledOrNoShow;
  const active = appointments
    .filter((appt) => !excluded.includes(appt.status))
    .map(toLinkedAppointmentSummary);

  if (active.length === 0) return null;

  active.sort((a, b) => {
    const dateCmp = (b.date ?? '').localeCompare(a.date ?? '');
    if (dateCmp !== 0) return dateCmp;
    const timeCmp = (b.time ?? '').localeCompare(a.time ?? '');
    if (timeCmp !== 0) return timeCmp;
    return b.id.localeCompare(a.id);
  });

  return active[0] ?? null;
}

/**
 * Calculates longitudinal trajectory deltas (keeping deltas continuous across weightless forms),
 * resolves clinic calendar dates, and joins linked appointment metadata.
 */
export function calculateAssessmentTrajectories(
  assessments: readonly PatientAssessmentLedgerEntry[],
  locale: AdminUiLocale = 'ar',
  formCatalog?: Readonly<Record<string, AssessmentFormDefinition>>,
  appointments: readonly AppointmentDoc[] = [],
  recommendationDispatchByAssessmentId?: Readonly<Record<string, RecommendationDispatchSummary>>
): EnrichedAssessmentEntry[] {
  if (assessments.length === 0) return [];

  const appointmentMap = new Map<string, LinkedAppointmentSummary>();
  for (const appt of appointments) {
    appointmentMap.set(appt.name, toLinkedAppointmentSummary(appt));
  }

  const chronological = [...assessments].sort(
    (a, b) => toClinicTimestampMs(a.submittedAt) - toClinicTimestampMs(b.submittedAt)
  );

  const baselineEntry =
    chronological.find((e) => e.assessmentType === 'intake' && e.vitals.weightKg != null) ||
    chronological.find((e) => e.vitals.weightKg != null) ||
    chronological[0];
  const baselineWeight = baselineEntry?.vitals.weightKg ?? null;

  let previousWeightedKg: number | null = null;
  const enrichedAscending = chronological.map((entry) => {
    const currentWeight = entry.vitals.weightKg ?? null;
    const deltaBaselineKg =
      currentWeight != null && baselineWeight != null
        ? Number((currentWeight - baselineWeight).toFixed(1))
        : null;
    const deltaPreviousKg =
      currentWeight != null && previousWeightedKg != null
        ? Number((currentWeight - previousWeightedKg).toFixed(1))
        : null;

    if (currentWeight != null) {
      previousWeightedKg = currentWeight;
    }

    const alertTags = extractAlertTags(entry, locale);
    const hasCriticalFlags =
      alertTags.length > 0 ||
      entry.clinicalFlags.hasChronicDiseases ||
      entry.clinicalFlags.hasAllergies;

    const obesitySection = entry.sections?.obesityActivity as { targetWeightKg?: number } | undefined;
    const targetWeightKg = obesitySection?.targetWeightKg ?? null;
    const remainingToTargetKg =
      currentWeight != null && targetWeightKg != null
        ? Number((currentWeight - targetWeightKg).toFixed(1))
        : null;

    const formMeta = resolveFormMeta(entry.formId, locale, formCatalog);

    return {
      ...entry,
      displayTitle: resolveAssessmentTitle(entry, locale, formCatalog),
      formBadge: formMeta.badge,
      isExternal: formMeta.isExternal,
      deltaPreviousKg,
      deltaBaselineKg,
      bmiClassification: classifyBmi(entry.vitals.bmi, locale),
      alertTags,
      hasCriticalFlags,
      targetWeightKg,
      remainingToTargetKg,
      linkedAppointment: entry.appointmentId ? appointmentMap.get(entry.appointmentId) ?? null : null,
      submittedDateKey: toClinicCalendarDate(entry.submittedAt),
      submittedTimeStr: toClinicDisplayTime(entry.submittedAt),
      recommendationDispatch: recommendationDispatchByAssessmentId?.[entry.id] ?? null,
    } satisfies EnrichedAssessmentEntry;
  });

  return enrichedAscending.reverse();
}

/**
 * Computes overall weight progress anchored to earliest and latest weighted entries across the dossier.
 */
export function computeOverallWeightSummary(
  entries: readonly EnrichedAssessmentEntry[]
): OverallWeightSummary | null {
  const weightedDesc = entries.filter((entry) => entry.vitals.weightKg != null);
  if (weightedDesc.length < 2) return null;

  const latest = weightedDesc[0];
  const baseline = weightedDesc[weightedDesc.length - 1];
  const latestWeightKg = latest.vitals.weightKg as number;
  const baselineWeightKg = baseline.vitals.weightKg as number;

  return {
    baselineWeightKg,
    latestWeightKg,
    totalDeltaKg: Number((latestWeightKg - baselineWeightKg).toFixed(1)),
    baselineDateKey: baseline.submittedDateKey,
    latestDateKey: latest.submittedDateKey,
    weightedCount: weightedDesc.length,
  };
}

/**
 * Resolves inclusive YYYY-MM-DD bounds in CLINIC_TIMEZONE for ready presets or custom range.
 */
export function resolveAssessmentDateRange(
  preset: AssessmentDatePreset,
  dateFrom: string,
  dateTo: string,
  referenceDate?: Date | string | number | null
): { readonly from: string | null; readonly to: string | null; readonly isInvalidRange: boolean } {
  const today = getClinicToday(referenceDate);

  if (preset === 'all') return { from: null, to: null, isInvalidRange: false };
  if (preset === 'today') return { from: today, to: today, isInvalidRange: false };
  if (preset === 'yesterday') {
    const yesterday = addClinicDays(-1, today);
    return { from: yesterday, to: yesterday, isInvalidRange: false };
  }
  if (preset === 'last_7_days') return { from: addClinicDays(-6, today), to: today, isInvalidRange: false };
  if (preset === 'last_30_days') return { from: addClinicDays(-29, today), to: today, isInvalidRange: false };
  if (preset === 'last_90_days') return { from: addClinicDays(-89, today), to: today, isInvalidRange: false };
  if (preset === 'this_month') return { from: `${today.slice(0, 7)}-01`, to: today, isInvalidRange: false };
  if (preset === 'this_year') return { from: `${today.slice(0, 4)}-01-01`, to: today, isInvalidRange: false };

  const cleanFrom = dateFrom.trim() || null;
  const cleanTo = dateTo.trim() || null;
  const isInvalidRange = Boolean(cleanFrom && cleanTo && cleanFrom > cleanTo);
  return { from: cleanFrom, to: cleanTo, isInvalidRange };
}

function matchesSearchQuery(entry: EnrichedAssessmentEntry, query: string): boolean {
  if (!query) return true;
  const targets = [
    entry.id,
    entry.displayTitle,
    entry.externalSubmissionId,
    entry.appointmentId,
    entry.linkedAppointment?.practitionerName,
    entry.linkedAppointment?.appointmentType,
    entry.staffNotes,
    ...entry.alertTags,
  ];
  return targets.some((value) => (value ?? '').toLowerCase().includes(query));
}

export interface FilterAssessmentContext {
  readonly lastAppointmentId?: string | null;
  readonly referenceDate?: Date | string | number | null;
}

/**
 * Filters enriched assessment entries according to toolbar criteria.
 */
export function filterAssessmentEntries(
  entries: readonly EnrichedAssessmentEntry[],
  filters: AssessmentFiltersState,
  context?: FilterAssessmentContext
): EnrichedAssessmentEntry[] {
  const query = filters.searchQuery.trim().toLowerCase();
  const dateRange = resolveAssessmentDateRange(
    filters.datePreset,
    filters.dateFrom,
    filters.dateTo,
    context?.referenceDate
  );

  if (dateRange.isInvalidRange) {
    return [];
  }

  return entries.filter((entry) => {
    if (!matchesSearchQuery(entry, query)) return false;

    if (filters.selectedFormIds.length > 0 && !filters.selectedFormIds.includes(entry.formId)) {
      return false;
    }

    if (filters.status !== 'all' && entry.status !== filters.status) {
      return false;
    }

    if (filters.onlyLastAppointment) {
      if (!context?.lastAppointmentId || entry.appointmentId !== context.lastAppointmentId) {
        return false;
      }
    }

    if (dateRange.from || dateRange.to) {
      if (!entry.submittedDateKey) return true;
      if (dateRange.from && entry.submittedDateKey < dateRange.from) return false;
      if (dateRange.to && entry.submittedDateKey > dateRange.to) return false;
    }

    if (filters.onlyWithAlerts && !entry.hasCriticalFlags) {
      return false;
    }

    return true;
  });
}

/**
 * Slices filtered assessments into a clamped page window.
 */
export function paginateAssessmentEntries<T>(
  items: readonly T[],
  page: number,
  pageSize: number
): PaginatedAssessmentsResult<T> {
  const safePageSize =
    Number.isFinite(pageSize) && pageSize > 0
      ? Math.floor(pageSize)
      : ASSESSMENT_CONFIG.patientTimeline.defaultPageSize;
  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / safePageSize));
  const currentPage = Math.min(Math.max(1, Math.floor(page)), totalPages);
  const startOffset = (currentPage - 1) * safePageSize;
  const pageItems = items.slice(startOffset, startOffset + safePageSize);

  return {
    pageItems,
    currentPage,
    totalPages,
    pageSize: safePageSize,
    totalItems,
    startIndex: totalItems === 0 ? 0 : startOffset + 1,
    endIndex: Math.min(startOffset + pageItems.length, totalItems),
  };
}

/**
 * Groups ordered assessments chronologically by clinic calendar day for the vertical timeline.
 */
export function groupAssessmentsByDay(
  entries: readonly EnrichedAssessmentEntry[],
  referenceDate?: Date | string | number | null
): AssessmentTimelineDayGroup[] {
  const todayKey = getClinicToday(referenceDate);
  const yesterdayKey = addClinicDays(-1, todayKey);
  const groups: AssessmentTimelineDayGroup[] = [];
  const groupIndexByKey = new Map<string, number>();

  for (const entry of entries) {
    const key = entry.submittedDateKey ?? 'unknown';
    const existingIdx = groupIndexByKey.get(key);
    if (existingIdx !== undefined) {
      (groups[existingIdx].entries as EnrichedAssessmentEntry[]).push(entry);
      continue;
    }

    const relativeLabel =
      key === todayKey ? 'today' : key === yesterdayKey ? 'yesterday' : null;
    const formattedDate = key === 'unknown' ? '—' : formatDateDDMMYYYY(key);

    groupIndexByKey.set(key, groups.length);
    groups.push({
      dateKey: key,
      formattedDate,
      relativeLabel,
      entries: [entry],
    });
  }

  return groups;
}

export interface CollectiveGuidanceItem {
  readonly text: string;
  readonly sectionTitle?: string;
}

export interface CollectiveAssessmentGuidance {
  readonly cons: readonly CollectiveGuidanceItem[];
  readonly suggestedActions: readonly CollectiveGuidanceItem[];
  readonly hasClinicalAnalysis: boolean;
}

function pickLocalizedPointText(point: AiClinicalPoint | string, locale: AdminUiLocale): string {
  if (typeof point === 'string') return point.trim();
  const primary = locale === 'en' ? point.textEn : point.textAr;
  const secondary = locale === 'en' ? point.textAr : point.textEn;
  return (primary ?? secondary ?? '').trim();
}

function pushUniqueGuidance(
  target: CollectiveGuidanceItem[],
  seen: Set<string>,
  rawText: string | null | undefined,
  sectionTitle?: string
): void {
  const normalized = (rawText ?? '').trim();
  if (!normalized) return;
  const dedupeKey = normalized.toLowerCase();
  if (seen.has(dedupeKey)) return;
  seen.add(dedupeKey);
  target.push(sectionTitle ? { text: normalized, sectionTitle } : { text: normalized });
}

interface GuidanceCollector {
  readonly locale: AdminUiLocale;
  readonly cons: CollectiveGuidanceItem[];
  readonly suggestedActions: CollectiveGuidanceItem[];
  readonly seenCons: Set<string>;
  readonly seenActions: Set<string>;
}

function createGuidanceCollector(locale: AdminUiLocale): GuidanceCollector {
  return {
    locale,
    cons: [],
    suggestedActions: [],
    seenCons: new Set<string>(),
    seenActions: new Set<string>(),
  };
}

function appendSectionEntryGuidance(
  sectionEntry: Partial<SectionAiAnalysisEntry>,
  sectionTitle: string | undefined,
  collector: GuidanceCollector
): void {
  const rawCons = Array.isArray(sectionEntry.cons) ? sectionEntry.cons : [];
  for (const pt of rawCons) {
    pushUniqueGuidance(
      collector.cons,
      collector.seenCons,
      pickLocalizedPointText(pt, collector.locale),
      sectionTitle
    );
  }
  const rawActions = Array.isArray(sectionEntry.suggestedActions)
    ? sectionEntry.suggestedActions
    : [];
  for (const pt of rawActions) {
    pushUniqueGuidance(
      collector.suggestedActions,
      collector.seenActions,
      pickLocalizedPointText(pt, collector.locale),
      sectionTitle
    );
  }
  if (rawActions.length === 0 && Array.isArray(sectionEntry.recommendations)) {
    for (const rec of sectionEntry.recommendations) {
      pushUniqueGuidance(collector.suggestedActions, collector.seenActions, rec, sectionTitle);
    }
  }
}

function appendSchemaGuidance(
  entry: PatientAssessmentLedgerEntry,
  allSections: Record<string, unknown>,
  formCatalog: Readonly<Record<string, AssessmentFormDefinition>> | undefined,
  collector: GuidanceCollector
): Set<string> {
  const processedIds = new Set<string>();
  const formDef = entry.formId
    ? formCatalog?.[entry.formId] ?? SEEDED_ASSESSMENT_FORMS.find((f) => f.formId === entry.formId)
    : undefined;

  const patientContext = { ...entry.vitals, ...entry.clinicalFlags };

  for (const sec of formDef?.formSchema?.sections ?? []) {
    processedIds.add(sec.id);
    const title = collector.locale === 'en' ? sec.titleEn : sec.titleAr;
    const resolved = resolveSectionAiAnalysis(sec.id, sec.fields, allSections, patientContext);
    if (resolved.storedAnalysis) {
      appendSectionEntryGuidance(resolved.storedAnalysis, title, collector);
    }
    for (const rule of resolved.ruleActions) {
      const ruleText =
        collector.locale === 'en'
          ? rule.descriptionEn || rule.titleEn
          : rule.descriptionAr || rule.titleAr;
      pushUniqueGuidance(collector.suggestedActions, collector.seenActions, ruleText, title);
    }
  }
  return processedIds;
}

function appendExtraAiSections(
  rawSectionAi: Record<string, Partial<SectionAiAnalysisEntry>>,
  processedIds: Set<string>,
  collector: GuidanceCollector
): number {
  const entries = Object.entries(rawSectionAi);
  for (const [sectionId, sectionEntry] of entries) {
    if (processedIds.has(sectionId) || !sectionEntry || typeof sectionEntry !== 'object') continue;
    appendSectionEntryGuidance(sectionEntry, undefined, collector);
  }
  return entries.length;
}

function appendFoodRecallGuidance(
  recallAnalysis: UnifiedFoodRecallAnalysis | undefined,
  recallTag: string,
  collector: GuidanceCollector
): boolean {
  const clinical = recallAnalysis?.clinicalAssessment;
  if (!clinical) return false;

  for (const defect of clinical.identifiedNutritionalDefects ?? []) {
    pushUniqueGuidance(collector.cons, collector.seenCons, defect.issue, recallTag);
  }
  for (const fix of clinical.proposedNutritionalFixes ?? []) {
    const swap = fix.recommendedSwap?.trim();
    const target = fix.targetMealOrHabit?.trim();
    pushUniqueGuidance(
      collector.suggestedActions,
      collector.seenActions,
      target && swap ? `${target}: ${swap}` : swap,
      recallTag
    );
  }
  return true;
}

/**
 * Aggregates challenges/cons and suggested actions collectively across all analyzed sections,
 * AI metadata priority actions, deterministic schema rules, and Food Recall clinical insights.
 */
export function extractCollectiveAssessmentGuidance(
  entry: PatientAssessmentLedgerEntry,
  locale: AdminUiLocale = 'ar',
  formCatalog?: Readonly<Record<string, AssessmentFormDefinition>>
): CollectiveAssessmentGuidance {
  const copy = (locale === 'en' ? assessmentsCopyEn : assessmentsCopyAr).collectiveSummary;
  const allSections = (entry.sections ?? {}) as Record<string, unknown>;
  const collector = createGuidanceCollector(locale);
  const aiMeta = extractAssessmentAiMeta(allSections);

  for (const action of aiMeta?.priorityActions ?? []) {
    pushUniqueGuidance(collector.suggestedActions, collector.seenActions, action, copy.priorityTag);
  }

  const processedIds = appendSchemaGuidance(entry, allSections, formCatalog, collector);
  const extraCount = appendExtraAiSections(
    (allSections.sectionAiAnalysis ?? {}) as Record<string, Partial<SectionAiAnalysisEntry>>,
    processedIds,
    collector
  );
  const hasRecallClinical = appendFoodRecallGuidance(
    allSections.foodRecallAnalysis as UnifiedFoodRecallAnalysis | undefined,
    copy.recallTag,
    collector
  );

  const hasClinicalAnalysis = Boolean(
    aiMeta ||
      extraCount > 0 ||
      hasRecallClinical ||
      collector.cons.length > 0 ||
      collector.suggestedActions.length > 0
  );

  return { cons: collector.cons, suggestedActions: collector.suggestedActions, hasClinicalAnalysis };
}
