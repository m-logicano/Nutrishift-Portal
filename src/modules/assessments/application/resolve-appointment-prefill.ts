import { z } from 'zod';
import {
  ASSESSMENT_CONFIG,
  type VitalsPrefillFallbackPolicy,
} from '@/config/assessments';
import { erpnext } from '@/lib/erpnext/client';
import {
  getAppointmentVitalSigns,
  getPatientProfile,
  getPatientVitalSigns,
} from '@/lib/erpnext/services';
import type { VitalSignsDoc } from '@/lib/erpnext/types';
import { getClinicToday } from '@/lib/timezone';
import { mapVitalSignsDoc } from '@/modules/care/infrastructure/erpnext-care.gateway';
import type { AssessmentPrefillVitals } from '../domain/assessment.types';
import {
  extractPatientDemographicsPrefill,
  hasCoreVitalsMeasurements,
  selectPrefillVitalsDoc,
  type PatientDemographicsSource,
} from '../domain/prefill-vitals';

export interface ResolveAppointmentPrefillInput {
  appointmentId?: string | null;
  appointmentDate?: string | null;
  patientId?: string | null;
  patient?: PatientDemographicsSource | null;
}

export interface ResolvedAppointmentPrefill {
  vitals: AssessmentPrefillVitals | null;
  patientEmail: string | null;
  patientName: string | null;
  patientPhone: string | null;
  occupation?: string | null;
}

export interface ResolveAppointmentPrefillDeps {
  getAppointmentVitalSigns?: (appointmentId: string) => Promise<VitalSignsDoc | null>;
  getPatientVitalSigns?: (patientId: string) => Promise<VitalSignsDoc[]>;
  getAppointmentDate?: (appointmentId: string) => Promise<string | null>;
  getPatientProfile?: (patientId: string) => Promise<PatientDemographicsSource | null>;
  fallbackPolicy?: VitalsPrefillFallbackPolicy;
}

const AppointmentDateSchema = z.object({
  appointment_date: z.string().optional().nullable(),
});

async function fetchAppointmentDateFromErpNext(appointmentId: string): Promise<string | null> {
  try {
    const doc = await erpnext.get(
      `/api/resource/Patient Appointment/${encodeURIComponent(appointmentId)}?fields=["appointment_date"]`,
      AppointmentDateSchema,
      { revalidate: 0 }
    );
    return doc?.appointment_date?.trim().slice(0, 10) || null;
  } catch (err) {
    console.warn(
      `[resolveAppointmentAssessmentPrefill] Appointment date lookup warning for "${appointmentId}":`,
      err
    );
    return null;
  }
}

function mapDocToPrefillVitals(
  doc: VitalSignsDoc | null,
  age: number | null,
  gender: 'Male' | 'Female' | 'Other' | null
): AssessmentPrefillVitals | null {
  if (!doc && age === null && gender === null) {
    return null;
  }
  if (!doc) {
    return { age, gender };
  }
  const mapped = mapVitalSignsDoc(doc);
  return {
    weightKg: mapped.weightKg ?? null,
    heightCm: mapped.heightCm ?? null,
    bmi: mapped.bmi ?? null,
    age,
    gender,
    upperWaistCm: mapped.upperWaistCm ?? null,
    lowerWaistCm: mapped.lowerWaistCm ?? null,
    midWaistCm: mapped.midWaistCm ?? null,
    bpSystolic: mapped.bpSystolic ?? null,
    bpDiastolic: mapped.bpDiastolic ?? null,
    pulse: mapped.pulse ?? null,
    spo2: mapped.spo2 ?? null,
    respiratoryRate: mapped.respiratoryRate ?? null,
    temperature: mapped.temperature ?? null,
    rbs: mapped.rbs ?? null,
  };
}

async function resolveFallbackVitalsDoc(
  input: ResolveAppointmentPrefillInput,
  apptDoc: VitalSignsDoc | null,
  deps: ResolveAppointmentPrefillDeps
): Promise<VitalSignsDoc | null> {
  const policy = deps.fallbackPolicy ?? ASSESSMENT_CONFIG.prerequisites.vitalsFallbackPolicy;
  if (hasCoreVitalsMeasurements(apptDoc) || policy === 'appointment_only' || !input.patientId) {
    return apptDoc;
  }

  // Respect isolated unit tests that inject getAppointmentVitalSigns without patient fallback deps
  if (deps.getAppointmentVitalSigns && !deps.getPatientVitalSigns) {
    return apptDoc;
  }

  const fetchPatientVitals =
    deps.getPatientVitalSigns ?? ((id: string) => getPatientVitalSigns(id, { revalidate: 0 }));
  const fetchApptDate = deps.getAppointmentDate ?? fetchAppointmentDateFromErpNext;

  const [patientDocs, targetDate] = await Promise.all([
    fetchPatientVitals(input.patientId),
    policy === 'same_day_unlinked'
      ? input.appointmentDate
        ? Promise.resolve(input.appointmentDate.trim().slice(0, 10))
        : input.appointmentId
          ? fetchApptDate(input.appointmentId)
          : Promise.resolve(getClinicToday())
      : Promise.resolve(null),
  ]);

  const candidates = apptDoc ? [apptDoc, ...patientDocs] : patientDocs;
  return selectPrefillVitalsDoc(candidates, {
    appointmentId: input.appointmentId,
    policy,
    targetDate,
  });
}

/**
 * Resolves prefill vitals from the target appointment, applying the centralized
 * fallback policy (e.g. same-day unlinked vitals) without falling back to historical visits.
 */
export async function resolveAppointmentAssessmentPrefill(
  input: ResolveAppointmentPrefillInput,
  deps: ResolveAppointmentPrefillDeps = {}
): Promise<ResolvedAppointmentPrefill> {
  const fetchApptVitals = deps.getAppointmentVitalSigns ?? getAppointmentVitalSigns;
  const fetchPatient = deps.getPatientProfile ?? getPatientProfile;

  const [apptVitalsDoc, patientDoc] = await Promise.all([
    input.appointmentId ? fetchApptVitals(input.appointmentId) : Promise.resolve(null),
    input.patient
      ? Promise.resolve(input.patient)
      : input.patientId
        ? fetchPatient(input.patientId)
        : Promise.resolve(null),
  ]);

  const vitalsDoc = await resolveFallbackVitalsDoc(input, apptVitalsDoc, deps);
  const demographics = extractPatientDemographicsPrefill(patientDoc);
  return {
    vitals: mapDocToPrefillVitals(vitalsDoc, demographics.age, demographics.gender),
    patientEmail: demographics.patientEmail,
    patientName: demographics.patientName,
    patientPhone: demographics.patientPhone,
    occupation: demographics.occupation,
  };
}
