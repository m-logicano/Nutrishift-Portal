import { CARE_CONFIG } from '@/config/care';
import { classifyVisceralRisk } from './vitals-classifier';
import type { VitalSignsRecord } from './vitals.types';
import {
  parseNoteMetadata,
  toPositiveInt,
  toPositiveNumber,
} from '../infrastructure/erpnext-care.schema';

/**
 * Minimal client-safe input shape satisfied by both ERPNext REST list rows
 * (`VitalSignsDoc`) and gateway rows (`RawVitalSignsSchema`).
 */
export interface MappableVitalSignsDoc {
  readonly name: string;
  readonly patient: string;
  readonly patient_name?: string | null;
  readonly appointment?: string | null;
  readonly signs_date: string;
  readonly signs_time?: string | null;
  readonly weight?: number | string | null;
  readonly height?: number | string | null;
  readonly bmi?: number | string | null;
  readonly upper_waist?: number | string | null;
  readonly lower_waist?: number | string | null;
  readonly mid_waist?: number | string | null;
  readonly waist_to_height_ratio?: number | string | null;
  readonly bmi_class?: string | null;
  readonly body_mass_classification?: string | null;
  readonly bp_systolic?: number | string | null;
  readonly bp_diastolic?: number | string | null;
  readonly pulse?: number | string | null;
  readonly spo2?: number | string | null;
  readonly respiratory_rate?: number | string | null;
  readonly temperature?: number | string | null;
  readonly rbs?: number | string | null;
  readonly vital_signs_note?: string | null;
  readonly nutrition_note?: string | null;
  readonly custom_inbody_url?: string | null;
  readonly owner?: string | null;
  readonly docstatus?: number | null;
  readonly modified?: string | null;
}

/**
 * Maps an ERPNext Vital Signs document into the canonical client-safe `VitalSignsRecord`.
 * Normalizes height from meters to centimeters, derives missing mid-waist, and strips system note markers.
 */
export function mapVitalSignsDoc(r: MappableVitalSignsDoc): VitalSignsRecord {
  const whtr = toPositiveNumber(r.waist_to_height_ratio);
  const rawHeight = toPositiveNumber(r.height);
  const heightCm =
    rawHeight !== null
      ? rawHeight <= CARE_CONFIG.vitals.heightMetersThreshold
        ? Math.round(rawHeight * 100)
        : rawHeight
      : null;

  const nutritionMeta = parseNoteMetadata(r.nutrition_note);
  const vitalMeta = parseNoteMetadata(r.vital_signs_note);

  const upper = toPositiveNumber(r.upper_waist);
  const lower = toPositiveNumber(r.lower_waist);
  const rawMid = toPositiveNumber(r.mid_waist);
  const midWaistCm =
    rawMid !== null
      ? rawMid
      : upper !== null && lower !== null
        ? Math.round(((upper + lower) / 2) * 10) / 10
        : null;

  const inbodyUrl =
    r.custom_inbody_url || nutritionMeta.noteInbodyUrl || vitalMeta.noteInbodyUrl || null;
  const noteModality = nutritionMeta.noteModality || vitalMeta.noteModality;
  const noteSource = nutritionMeta.noteSource || vitalMeta.noteSource;
  const serviceReportId =
    nutritionMeta.noteServiceReportId || vitalMeta.noteServiceReportId || null;
  const isSelfReported = noteSource === CARE_CONFIG.erpnext.noteMarkers.patientAssessmentSource;

  const source: VitalSignsRecord['source'] =
    noteModality === CARE_CONFIG.modalities.online
      ? CARE_CONFIG.modalities.online
      : (inbodyUrl || serviceReportId) && !isSelfReported
        ? 'inbody_scan'
        : CARE_CONFIG.modalities.clinic;

  const origin: VitalSignsRecord['origin'] = isSelfReported
    ? 'patient_assessment'
    : inbodyUrl || serviceReportId
      ? 'inbody_scan'
      : 'staff';

  return {
    id: r.name,
    patientId: r.patient,
    patientName: r.patient_name || r.patient,
    appointmentId: r.appointment || null,
    recordedDate: r.signs_date,
    recordedTime: r.signs_time || undefined,
    recordedBy: r.owner || undefined,
    source,
    origin,
    isSelfReported,
    weightKg: toPositiveNumber(r.weight),
    heightCm,
    bmi: toPositiveNumber(r.bmi),
    bmiClassification: r.bmi_class,
    upperWaistCm: upper,
    lowerWaistCm: lower,
    midWaistCm,
    waistToHeightRatio: whtr,
    visceralRisk: classifyVisceralRisk(whtr),
    bpSystolic: toPositiveInt(r.bp_systolic),
    bpDiastolic: toPositiveInt(r.bp_diastolic),
    pulse: toPositiveInt(r.pulse),
    spo2: toPositiveInt(r.spo2),
    respiratoryRate: toPositiveInt(r.respiratory_rate),
    temperature: toPositiveNumber(r.temperature),
    rbs: toPositiveNumber(r.rbs),
    notes: vitalMeta.cleanNotes || nutritionMeta.cleanNotes || null,
    inbodyAttachmentUrl: inbodyUrl,
    serviceReportId,
    docstatus: r.docstatus ?? 0,
    modified: r.modified || undefined,
  };
}
