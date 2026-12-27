import { getAppointmentVitalSigns, getPatientProfile } from '@/lib/erpnext/services';
import type { VitalSignsDoc } from '@/lib/erpnext/types';
import { mapVitalSignsDoc } from '@/modules/care/infrastructure/erpnext-care.gateway';
import type { AssessmentPrefillVitals } from '../domain/assessment.types';
import {
  extractPatientDemographicsPrefill,
  type PatientDemographicsSource,
} from '../domain/prefill-vitals';

export interface ResolveAppointmentPrefillInput {
  appointmentId?: string | null;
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
  getPatientProfile?: (patientId: string) => Promise<PatientDemographicsSource | null>;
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

/**
 * Resolves prefill vitals STRICTLY from vitals recorded for the given appointmentId.
 * Never falls back to historical patient vitals from previous appointments.
 */
export async function resolveAppointmentAssessmentPrefill(
  input: ResolveAppointmentPrefillInput,
  deps: ResolveAppointmentPrefillDeps = {}
): Promise<ResolvedAppointmentPrefill> {
  const fetchApptVitals = deps.getAppointmentVitalSigns ?? getAppointmentVitalSigns;
  const fetchPatient = deps.getPatientProfile ?? getPatientProfile;

  const [vitalsDoc, patientDoc] = await Promise.all([
    input.appointmentId ? fetchApptVitals(input.appointmentId) : Promise.resolve(null),
    input.patient
      ? Promise.resolve(input.patient)
      : input.patientId
        ? fetchPatient(input.patientId)
        : Promise.resolve(null),
  ]);

  const demographics = extractPatientDemographicsPrefill(patientDoc);
  return {
    vitals: mapDocToPrefillVitals(vitalsDoc, demographics.age, demographics.gender),
    patientEmail: demographics.patientEmail,
    patientName: demographics.patientName,
    patientPhone: demographics.patientPhone,
    occupation: demographics.occupation,
  };
}
