import type { AppointmentDoc, PatientDoc } from '@/lib/erpnext/types';
import { PATIENT_PROFILE_CONFIG } from '@/config/patient-profile';

const MS_PER_DAY = 86_400_000;
const ISO_DATE_PREFIX_REGEX = /^(\d{4})-(\d{2})-(\d{2})/;

export type SubscriptionExpiryState =
  | 'free'
  | 'active'
  | 'expiring_soon'
  | 'expired'
  | 'no_expiry';

export interface SubscriptionExpirySnapshot {
  readonly tier: string;
  readonly state: SubscriptionExpiryState;
  readonly expiresAt: string | null;
  readonly daysRemaining: number | null;
  readonly isExpiringSoon: boolean;
  readonly isExpired: boolean;
}

export interface NextAppointmentSnapshot {
  readonly id: string;
  readonly date: string;
  readonly time: string | null;
  readonly practitionerName: string | null;
  readonly appointmentType: string | null;
  readonly status: string;
}

export interface PatientVisitKpiSummary {
  readonly totalVisits: number;
  readonly completedVisits: number;
  readonly upcomingVisits: number;
  readonly cancelledOrNoShowVisits: number;
  readonly nextAppointment: NextAppointmentSnapshot | null;
  readonly lastCompletedDate: string | null;
}

export interface PatientClinicalFlags {
  readonly hasAllergies: boolean;
  readonly allergiesText: string | null;
  readonly hasMedicalHistory: boolean;
  readonly medicalHistoryText: string | null;
  readonly hasInsurance: boolean;
  readonly hasFamilyLinkage: boolean;
}

function trimOrNull(value: string | null | undefined): string | null {
  const trimmed = (value ?? '').trim();
  return trimmed.length > 0 ? trimmed : null;
}

function parseIsoDateParts(
  rawDate: string | null | undefined
): { year: number; month: number; day: number } | null {
  const cleaned = trimOrNull(rawDate);
  if (!cleaned) return null;
  const match = ISO_DATE_PREFIX_REGEX.exec(cleaned);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const check = new Date(Date.UTC(year, month - 1, day));
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }
  return { year, month, day };
}

function formatUtcDateKey(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Computes patient age in completed years from an ISO DOB string.
 * Returns null if missing, malformed, in the future, or outside clinical bounds.
 */
export function computePatientAge(
  dob: string | null | undefined,
  referenceDate: Date = new Date()
): number | null {
  const parts = parseIsoDateParts(dob);
  if (!parts) return null;

  const refYear = referenceDate.getUTCFullYear();
  const refMonth = referenceDate.getUTCMonth() + 1;
  const refDay = referenceDate.getUTCDate();
  const birthdayPassed =
    refMonth > parts.month || (refMonth === parts.month && refDay >= parts.day);
  const age = refYear - parts.year - (birthdayPassed ? 0 : 1);

  const { minYears, maxYears } = PATIENT_PROFILE_CONFIG.ageBounds;
  return age >= minYears && age <= maxYears ? age : null;
}

/**
 * Computes subscription expiry status and remaining days relative to referenceDate.
 */
export function computeSubscriptionExpirySnapshot(
  tier: string | null | undefined,
  expiresAt: string | null | undefined,
  referenceDate: Date = new Date()
): SubscriptionExpirySnapshot {
  const normalizedTier = trimOrNull(tier)?.toLowerCase() ?? PATIENT_PROFILE_CONFIG.subscription.freeTierKey;
  if (normalizedTier === PATIENT_PROFILE_CONFIG.subscription.freeTierKey) {
    return { tier: normalizedTier, state: 'free', expiresAt: null, daysRemaining: null, isExpiringSoon: false, isExpired: false };
  }

  const parsedExpiry = parseIsoDateParts(expiresAt);
  if (!parsedExpiry) {
    return { tier: normalizedTier, state: 'no_expiry', expiresAt: null, daysRemaining: null, isExpiringSoon: false, isExpired: false };
  }

  const expiryUtcMs = Date.UTC(parsedExpiry.year, parsedExpiry.month - 1, parsedExpiry.day);
  const todayUtcMs = Date.UTC(
    referenceDate.getUTCFullYear(),
    referenceDate.getUTCMonth(),
    referenceDate.getUTCDate()
  );
  const daysRemaining = Math.ceil((expiryUtcMs - todayUtcMs) / MS_PER_DAY);
  const threshold = PATIENT_PROFILE_CONFIG.subscription.expiringSoonThresholdDays;
  const isExpired = daysRemaining < 0;
  const isExpiringSoon = !isExpired && daysRemaining <= threshold;
  const state: SubscriptionExpiryState = isExpired ? 'expired' : isExpiringSoon ? 'expiring_soon' : 'active';

  return { tier: normalizedTier, state, expiresAt: trimOrNull(expiresAt), daysRemaining, isExpiringSoon, isExpired };
}

function resolveAppointmentDate(appt: AppointmentDoc): string | null {
  const raw = appt.appointment_date || appt.encounter_date;
  const parts = parseIsoDateParts(raw);
  if (!parts) return null;
  return `${parts.year}-${String(parts.month).padStart(2, '0')}-${String(parts.day).padStart(2, '0')}`;
}

function toNextAppointmentSnapshot(appt: AppointmentDoc, date: string): NextAppointmentSnapshot {
  return {
    id: appt.name,
    date,
    time: trimOrNull(appt.appointment_time || appt.encounter_time),
    practitionerName: trimOrNull(appt.practitioner_name),
    appointmentType: trimOrNull(appt.appointment_type),
    status: appt.status,
  };
}

function compareUpcoming(a: NextAppointmentSnapshot, b: NextAppointmentSnapshot): number {
  const dateDiff = a.date.localeCompare(b.date);
  if (dateDiff !== 0) return dateDiff;
  const sentinel = PATIENT_PROFILE_CONFIG.missingTimeSortSentinel;
  return (a.time ?? sentinel).localeCompare(b.time ?? sentinel);
}

/**
 * Aggregates appointment KPI counts, nearest upcoming visit, and last completed date.
 */
export function computeVisitKpis(
  appointments: readonly AppointmentDoc[],
  referenceDate: Date = new Date()
): PatientVisitKpiSummary {
  const todayKey = formatUtcDateKey(referenceDate);
  const { completed, upcoming, cancelledOrNoShow } = PATIENT_PROFILE_CONFIG.appointmentStatusBuckets;
  const upcomingSnapshots: NextAppointmentSnapshot[] = [];
  let completedVisits = 0;
  let cancelledOrNoShowVisits = 0;
  let lastCompletedDate: string | null = null;

  for (const appt of appointments) {
    const date = resolveAppointmentDate(appt);
    if ((completed as readonly string[]).includes(appt.status)) {
      completedVisits += 1;
      if (date && (!lastCompletedDate || date > lastCompletedDate)) lastCompletedDate = date;
      continue;
    }
    if ((cancelledOrNoShow as readonly string[]).includes(appt.status)) {
      cancelledOrNoShowVisits += 1;
      continue;
    }
    if ((upcoming as readonly string[]).includes(appt.status) && date && date >= todayKey) {
      upcomingSnapshots.push(toNextAppointmentSnapshot(appt, date));
    }
  }

  upcomingSnapshots.sort(compareUpcoming);
  return {
    totalVisits: appointments.length,
    completedVisits,
    upcomingVisits: upcomingSnapshots.length,
    cancelledOrNoShowVisits,
    nextAppointment: upcomingSnapshots[0] ?? null,
    lastCompletedDate,
  };
}

/**
 * Derives clinical safety, insurance coverage, and family linkage flags from a PatientDoc.
 */
export function computeClinicalFlags(profile: PatientDoc): PatientClinicalFlags {
  const allergiesText = trimOrNull(profile.allergies);
  const medicalHistoryText = trimOrNull(profile.medical_history);
  const hasInsurance = Boolean(
    trimOrNull(profile.custom_insurance_company) ||
      trimOrNull(profile.custom_insurance_plan) ||
      trimOrNull(profile.custom_insurance_policy_no) ||
      trimOrNull(profile.custom_insurance_code)
  );
  const hasFamilyLinkage = Boolean(
    trimOrNull(profile.custom_family_role) || trimOrNull(profile.custom_primary_patient)
  );

  return {
    hasAllergies: Boolean(allergiesText),
    allergiesText,
    hasMedicalHistory: Boolean(medicalHistoryText),
    medicalHistoryText,
    hasInsurance,
    hasFamilyLinkage,
  };
}
