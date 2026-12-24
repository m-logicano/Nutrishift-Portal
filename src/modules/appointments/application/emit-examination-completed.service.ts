import * as Sentry from '@sentry/nextjs';
import { WORKFLOW_DOMAIN_EVENTS } from '@/config/workflows';
import { erpnext } from '@/lib/erpnext/client';
import {
  AppointmentDocSchema,
  PatientDocSchema,
  type AppointmentDoc,
  type PatientDoc,
  type VitalSignsDoc,
} from '@/lib/erpnext/types';
import { getPatientVitalSigns } from '@/lib/erpnext/services';
import { publishDomainEvent } from '@/modules/workflows/infrastructure/event-bus.listener';
import type { ExaminationCompletedPayload } from './workflow-actions';

export interface EmitExaminationCompletedParams {
  readonly tenantId: string;
  readonly appointmentId: string;
  readonly examinationEndTime?: string | null;
}

export interface EmitExaminationCompletedDeps {
  readonly loadAppointment?: (appointmentId: string) => Promise<AppointmentDoc | null>;
  readonly loadPatient?: (patientId: string) => Promise<PatientDoc | null>;
  readonly loadVitals?: (patientId: string) => Promise<VitalSignsDoc[]>;
  readonly publishEvent?: typeof publishDomainEvent;
}

function normalizeNullableString(value: string | null | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function normalizePatientSex(raw: string | null | undefined): 'male' | 'female' | 'other' | null {
  const clean = normalizeNullableString(raw)?.toLowerCase();
  if (!clean) return null;
  if (clean === 'male' || clean === 'm') return 'male';
  if (clean === 'female' || clean === 'f') return 'female';
  return 'other';
}

function computeWeightMetrics(
  currentWeightKg: number | null,
  targetWeightKg: number | null
): { weightDeltaKg: number | null; inferredGoal: 'weight_loss' | 'weight_gain' | 'maintenance' | null } {
  if (currentWeightKg === null || targetWeightKg === null) {
    return { weightDeltaKg: null, inferredGoal: null };
  }
  const delta = Number((currentWeightKg - targetWeightKg).toFixed(2));
  if (delta > 0.5) return { weightDeltaKg: delta, inferredGoal: 'weight_loss' };
  if (delta < -0.5) return { weightDeltaKg: delta, inferredGoal: 'weight_gain' };
  return { weightDeltaKg: delta, inferredGoal: 'maintenance' };
}

function parseConditionTags(raw: string | null | undefined): string[] {
  if (!raw) return [];
  return raw
    .split(',')
    .map((tag) => tag.trim())
    .filter(Boolean);
}

async function defaultLoadAppointment(appointmentId: string): Promise<AppointmentDoc | null> {
  return erpnext.get<AppointmentDoc>(
    `/api/resource/Patient Appointment/${encodeURIComponent(appointmentId)}`,
    AppointmentDocSchema,
    { revalidate: 0 }
  );
}

async function defaultLoadPatient(patientId: string): Promise<PatientDoc | null> {
  return erpnext.get<PatientDoc>(
    `/api/resource/Patient/${encodeURIComponent(patientId)}`,
    PatientDocSchema,
    { revalidate: 0 }
  );
}

/**
 * Hydrates fresh (uncached) appointment, patient, and vitals data and dispatches
 * `appointment.examination_completed` with strict per-appointment deduplication.
 * Errors are logged loudly and captured in Sentry without rolling back the closed visit.
 */
export async function emitExaminationCompletedEvent(
  params: EmitExaminationCompletedParams,
  deps: EmitExaminationCompletedDeps = {}
): Promise<string[]> {
  const loadAppointment = deps.loadAppointment ?? defaultLoadAppointment;
  const loadPatient = deps.loadPatient ?? defaultLoadPatient;
  const loadVitals = deps.loadVitals ?? getPatientVitalSigns;
  const emit = deps.publishEvent ?? publishDomainEvent;

  try {
    const appointment = await loadAppointment(params.appointmentId);
    if (!appointment || !appointment.patient) {
      throw new Error(
        `[emitExaminationCompletedEvent] Appointment "${params.appointmentId}" not found or missing patient.`
      );
    }

    const [patient, vitalsList] = await Promise.all([
      loadPatient(appointment.patient),
      loadVitals(appointment.patient).catch((err) => {
        console.warn(
          `[emitExaminationCompletedEvent] Failed loading vitals for patientId="${appointment.patient}":`,
          err
        );
        return [] as VitalSignsDoc[];
      }),
    ]);

    if (!patient) {
      throw new Error(
        `[emitExaminationCompletedEvent] Patient "${appointment.patient}" not found for appointment "${params.appointmentId}".`
      );
    }

    const latestWeight =
      typeof vitalsList[0]?.weight === 'number' && Number.isFinite(vitalsList[0].weight)
        ? vitalsList[0].weight
        : null;
    const targetWeight =
      typeof patient.custom_target_weight_kg === 'number' &&
      Number.isFinite(patient.custom_target_weight_kg)
        ? patient.custom_target_weight_kg
        : null;
    const { weightDeltaKg, inferredGoal } = computeWeightMetrics(latestWeight, targetWeight);

    const payload: ExaminationCompletedPayload = {
      appointmentId: appointment.name,
      patientId: patient.name,
      patientName: patient.patient_name || appointment.patient_name || patient.name,
      patientPhone: normalizeNullableString(patient.mobile),
      patientEmail: normalizeNullableString(patient.email),
      patientSex: normalizePatientSex(patient.sex),
      patientSexRaw: normalizeNullableString(patient.sex),
      practitionerId: normalizeNullableString(appointment.practitioner),
      practitionerName: normalizeNullableString(appointment.practitioner_name),
      appointmentType: normalizeNullableString(appointment.appointment_type),
      examinationEndTime: normalizeNullableString(params.examinationEndTime),
      primaryGoal: appointment.custom_primary_goal ?? patient.custom_primary_goal ?? null,
      targetWeightKg: targetWeight,
      currentWeightKg: latestWeight,
      weightDeltaKg,
      inferredGoal,
      clinicalConditionTags: parseConditionTags(patient.custom_clinical_condition_tags),
    };

    return await emit(
      WORKFLOW_DOMAIN_EVENTS.APPOINTMENT_EXAMINATION_COMPLETED,
      payload,
      params.tenantId,
      { dedupKey: `exam_completed:${appointment.name}` }
    );
  } catch (err) {
    console.error(
      `[emitExaminationCompletedEvent] Failed for appointmentId="${params.appointmentId}", tenantId="${params.tenantId}":`,
      err
    );
    Sentry.captureException(err, {
      extra: { appointmentId: params.appointmentId, tenantId: params.tenantId },
    });
    return [];
  }
}
