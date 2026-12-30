import {
  ASSESSMENT_CONFIG,
  type PrefillSourceKey,
  type VitalsPrefillFallbackPolicy,
} from '@/config/assessments';
import type { AssessmentPrefillVitals, InternalFormSchemaDefinition } from './assessment.types';

export interface PatientDemographicsSource {
  dob?: string | null;
  sex?: string | null;
  email?: string | null;
  mobile?: string | null;
  patient_name?: string | null;
  occupation?: string | null;
}

export interface PatientDemographicsPrefill {
  patientEmail: string | null;
  patientName: string | null;
  patientPhone: string | null;
  occupation: string | null;
  age: number | null;
  gender: 'Male' | 'Female' | 'Other' | null;
}

/**
 * Computes integer age from an ERPNext date-of-birth string.
 */
export function computeAgeFromDob(dob?: string | null): number | null {
  if (!dob) return null;
  const parsed = new Date(dob);
  if (Number.isNaN(parsed.getTime())) return null;

  const now = new Date();
  let age = now.getUTCFullYear() - parsed.getUTCFullYear();
  const monthDiff = now.getUTCMonth() - parsed.getUTCMonth();
  if (monthDiff < 0 || (monthDiff === 0 && now.getUTCDate() < parsed.getUTCDate())) {
    age -= 1;
  }
  return age >= ASSESSMENT_CONFIG.vitals.ageMin && age <= ASSESSMENT_CONFIG.vitals.ageMax ? age : null;
}

/**
 * Normalizes gender strings into canonical ERPNext/Fillout labels.
 */
export function normalizeGenderForPrefill(sex?: string | null): 'Male' | 'Female' | 'Other' | null {
  if (!sex) return null;
  const normalized = sex.trim().toLowerCase();
  if (normalized === 'female' || normalized === 'f' || normalized.includes('أنثى') || normalized.includes('انثى')) {
    return 'Female';
  }
  if (normalized === 'male' || normalized === 'm' || normalized.includes('ذكر')) {
    return 'Male';
  }
  if (normalized === 'other') return 'Other';
  return null;
}

/**
 * Extracts non-synthetic email and bio demographics from a Patient record.
 */
export function extractPatientDemographicsPrefill(
  patient?: PatientDemographicsSource | null
): PatientDemographicsPrefill {
  const rawEmail = patient?.email?.trim() || null;
  const isSynthetic =
    rawEmail !== null && rawEmail.toLowerCase().endsWith(ASSESSMENT_CONFIG.syntheticEmailDomain);

  return {
    patientEmail: isSynthetic ? null : rawEmail,
    patientName: patient?.patient_name?.trim() || null,
    patientPhone: patient?.mobile?.trim() || null,
    occupation: patient?.occupation?.trim() || null,
    age: computeAgeFromDob(patient?.dob),
    gender: normalizeGenderForPrefill(patient?.sex),
  };
}

/**
 * Returns a vitals object containing only non-null bio fields when no visit vitals exist.
 */
export function buildDemographicsOnlyVitals(
  demographics: Pick<PatientDemographicsPrefill, 'age' | 'gender'>
): AssessmentPrefillVitals | null {
  if (demographics.age === null && demographics.gender === null) {
    return null;
  }
  return {
    age: demographics.age,
    gender: demographics.gender,
  };
}

export interface PrefillValueContext {
  patientCode?: string | null;
  appointmentId?: string | null;
  patientPhone?: string | null;
  patientName?: string | null;
  patientEmail?: string | null;
  vitals?: AssessmentPrefillVitals | null;
}

export function isNonSyntheticEmail(email: string | null | undefined): email is string {
  if (!email) return false;
  const trimmed = email.trim();
  return trimmed.length > 0 && !trimmed.toLowerCase().endsWith(ASSESSMENT_CONFIG.syntheticEmailDomain);
}

/**
 * Resolves a canonical map of non-empty prefill values keyed by PrefillSourceKey.
 */
export function resolvePrefillValueMap(
  ctx: PrefillValueContext
): Partial<Record<PrefillSourceKey, string | number>> {
  const v = ctx.vitals ?? undefined;
  const raw: Partial<Record<PrefillSourceKey, string | number | null | undefined>> = {
    patientCode: ctx.patientCode || undefined,
    appointmentId: ctx.appointmentId || undefined,
    patientPhone: ctx.patientPhone ?? undefined,
    patientName: ctx.patientName || undefined,
    patientEmail: isNonSyntheticEmail(ctx.patientEmail) ? ctx.patientEmail.trim() : undefined,
    weightKg: v?.weightKg,
    heightCm: v?.heightCm,
    bmi: v?.bmi,
    age: v?.age,
    gender: v?.gender,
    upperWaistCm: v?.upperWaistCm,
    lowerWaistCm: v?.lowerWaistCm,
    midWaistCm: v?.midWaistCm,
    bpSystolic: v?.bpSystolic,
    bpDiastolic: v?.bpDiastolic,
    pulse: v?.pulse,
    spo2: v?.spo2,
    respiratoryRate: v?.respiratoryRate,
    temperature: v?.temperature,
    rbs: v?.rbs,
  };

  const out: Partial<Record<PrefillSourceKey, string | number>> = {};
  for (const [key, val] of Object.entries(raw)) {
    if (val !== undefined && val !== null && String(val).trim() !== '') {
      out[key as PrefillSourceKey] = val;
    }
  }
  return out;
}

/**
 * Collects schema-declared prefill bindings from both sections[].fields[] and prefillBindings[].
 */
export function collectSchemaPrefillBindings(
  schema?: InternalFormSchemaDefinition | null
): Array<{ source: PrefillSourceKey; urlParamKey?: string; fieldId?: string }> {
  if (!schema) return [];
  const bindings: Array<{ source: PrefillSourceKey; urlParamKey?: string; fieldId?: string }> = [];

  for (const section of schema.sections ?? []) {
    for (const field of section.fields) {
      if (field.prefillSource) {
        bindings.push({
          source: field.prefillSource,
          urlParamKey: field.urlParamKey,
          fieldId: field.id,
        });
      }
    }
  }
  for (const b of schema.prefillBindings ?? []) {
    bindings.push(b);
  }
  return bindings;
}

export interface VitalsFallbackCandidate {
  appointment?: string | null;
  signs_date?: string | null;
  weight?: number | string | null;
  height?: number | string | null;
}

export interface SelectPrefillVitalsDocOptions {
  appointmentId?: string | null;
  policy?: VitalsPrefillFallbackPolicy;
  targetDate?: string | null;
}

function toPositiveNumeric(raw: number | string | null | undefined): number | null {
  if (raw === null || raw === undefined || raw === '') return null;
  const num = typeof raw === 'number' ? raw : Number(raw);
  return Number.isFinite(num) && num > 0 ? num : null;
}

/**
 * Checks whether a Vital Signs document contains both positive weight and positive height.
 */
export function hasCoreVitalsMeasurements(doc: VitalsFallbackCandidate | null | undefined): boolean {
  if (!doc) return false;
  return toPositiveNumeric(doc.weight) !== null && toPositiveNumeric(doc.height) !== null;
}

/**
 * Selects the authoritative Vital Signs document for assessment prefill/prerequisites
 * according to the centralized vitals fallback policy.
 */
export function selectPrefillVitalsDoc<T extends VitalsFallbackCandidate>(
  docs: readonly T[],
  options: SelectPrefillVitalsDocOptions
): T | null {
  const policy = options.policy ?? ASSESSMENT_CONFIG.prerequisites.vitalsFallbackPolicy;
  const apptId = options.appointmentId?.trim() || null;

  if (apptId) {
    const apptDocs = docs.filter((d) => d.appointment?.trim() === apptId);
    const completeApptDoc = apptDocs.find(hasCoreVitalsMeasurements);
    if (completeApptDoc) return completeApptDoc;
    if (policy === 'appointment_only') return apptDocs[0] ?? null;
    if (apptDocs.length > 0) {
      const fallback = findPolicyFallbackDoc(docs, policy, options.targetDate);
      return fallback ?? apptDocs[0];
    }
  }

  if (policy === 'appointment_only') return null;
  return findPolicyFallbackDoc(docs, policy, options.targetDate);
}

function findPolicyFallbackDoc<T extends VitalsFallbackCandidate>(
  docs: readonly T[],
  policy: Exclude<VitalsPrefillFallbackPolicy, 'appointment_only'>,
  targetDate?: string | null
): T | null {
  if (policy === 'latest_patient') {
    return docs.find(hasCoreVitalsMeasurements) ?? null;
  }
  const normalizedTarget = targetDate?.trim().slice(0, 10) || null;
  if (!normalizedTarget) return null;
  return (
    docs.find(
      (d) =>
        !d.appointment?.trim() &&
        d.signs_date?.trim().slice(0, 10) === normalizedTarget &&
        hasCoreVitalsMeasurements(d)
    ) ?? null
  );
}
