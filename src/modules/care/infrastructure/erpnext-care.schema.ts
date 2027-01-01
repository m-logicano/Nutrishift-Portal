import { z } from 'zod';
import { CARE_CONFIG } from '@/config/care';
import type { CareSessionStatus, SubscriptionTier } from '../domain/care-session.types';

/**
 * Single source of truth for verified ERPNext DocType query fields.
 * Every field below was verified against live ERPNext DocType Meta (HTTP 200).
 * Never add unprovisioned custom_* fields here (ERPNext REST GET throws HTTP 417).
 */
export const ERPNEXT_VERIFIED_FIELDS = {
  patientAppointment: [
    'name',
    'patient',
    'patient_name',
    'practitioner',
    'practitioner_name',
    'appointment_date',
    'appointment_time',
    'duration',
    'status',
    'custom_clinical_status',
    'add_video_conferencing',
    'google_meet_link',
    'billing_item',
    'appointment_type',
    'service_unit',
    'company',
    'notes',
    'position_in_queue',
    'custom_check_in_timestamp',
  ],
  patientAppointmentModality: [
    'name',
    'patient',
    'add_video_conferencing',
    'google_meet_link',
    'billing_item',
    'appointment_type',
    'notes',
  ],
  patientPhone: ['name', 'mobile', 'phone'],
  vitalSigns: [
    'name',
    'patient',
    'patient_name',
    'appointment',
    'signs_date',
    'signs_time',
    'weight',
    'height',
    'bmi',
    'upper_waist',
    'lower_waist',
    'mid_waist',
    'waist_to_height_ratio',
    'bmi_class',
    'body_mass_classification',
    'bp_systolic',
    'bp_diastolic',
    'pulse',
    'spo2',
    'respiratory_rate',
    'temperature',
    'rbs',
    'vital_signs_note',
    'nutrition_note',
    'owner',
    'docstatus',
    'modified',
  ],
  patientAssessment: [
    'name',
    'patient',
    'company',
    'healthcare_practitioner',
    'assessment_datetime',
    'assessment_description',
    'assessment_template',
    'total_score_obtained',
    'total_score',
    'creation',
  ],
} as const;

export const UNPROVISIONED_ERPNEXT_QUERY_FIELDS = [
  'custom_modality',
  'custom_meeting_link',
  'custom_branch',
  'custom_patient_phone',
  'patient_phone',
  'contact_mobile',
  'custom_inbody_url',
  'submission_date',
  'assessment_date',
  'vitals_json',
  'response_data',
  'personal_history_json',
] as const;

export const RawCareAppointmentSchema = z.object({
  name: z.string(),
  patient: z.string(),
  patient_name: z.string().optional().nullable(),
  practitioner: z.string().optional().nullable(),
  practitioner_name: z.string().optional().nullable(),
  appointment_date: z.string(),
  appointment_time: z.string().optional().nullable(),
  duration: z.number().optional().nullable(),
  status: z.string().optional().nullable(),
  custom_clinical_status: z.string().optional().nullable(),
  add_video_conferencing: z.union([z.number(), z.boolean(), z.string()]).optional().nullable(),
  google_meet_link: z.string().optional().nullable(),
  custom_modality: z.string().optional().nullable(),
  custom_meeting_link: z.string().optional().nullable(),
  billing_item: z.string().optional().nullable(),
  appointment_type: z.string().optional().nullable(),
  service_unit: z.string().optional().nullable(),
  company: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
  custom_patient_phone: z.string().optional().nullable(),
  patient_phone: z.string().optional().nullable(),
  contact_mobile: z.string().optional().nullable(),
  custom_branch: z.string().optional().nullable(),
  position_in_queue: z.number().optional().nullable(),
  custom_check_in_timestamp: z.string().optional().nullable(),
});

export const RawModalityAppointmentSchema = z.object({
  name: z.string(),
  patient: z.string().optional().nullable(),
  add_video_conferencing: z.union([z.number(), z.boolean(), z.string()]).optional().nullable(),
  google_meet_link: z.string().optional().nullable(),
  custom_modality: z.string().optional().nullable(),
  billing_item: z.string().optional().nullable(),
  appointment_type: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
});

export const RawPatientPhoneSchema = z.object({
  name: z.string(),
  mobile: z.string().optional().nullable(),
  phone: z.string().optional().nullable(),
});

export const RawVitalSignsSchema = z.object({
  name: z.string(),
  patient: z.string(),
  patient_name: z.string().optional().nullable(),
  appointment: z.string().optional().nullable(),
  signs_date: z.string(),
  signs_time: z.string().optional().nullable(),
  weight: z.union([z.number(), z.string()]).optional().nullable(),
  height: z.union([z.number(), z.string()]).optional().nullable(),
  bmi: z.union([z.number(), z.string()]).optional().nullable(),
  upper_waist: z.union([z.number(), z.string()]).optional().nullable(),
  lower_waist: z.union([z.number(), z.string()]).optional().nullable(),
  mid_waist: z.union([z.number(), z.string()]).optional().nullable(),
  waist_to_height_ratio: z.union([z.number(), z.string()]).optional().nullable(),
  bmi_class: z.string().optional().nullable(),
  body_mass_classification: z.string().optional().nullable(),
  bp_systolic: z.union([z.number(), z.string()]).optional().nullable(),
  bp_diastolic: z.union([z.number(), z.string()]).optional().nullable(),
  pulse: z.union([z.number(), z.string()]).optional().nullable(),
  spo2: z.union([z.number(), z.string()]).optional().nullable(),
  respiratory_rate: z.union([z.number(), z.string()]).optional().nullable(),
  temperature: z.union([z.number(), z.string()]).optional().nullable(),
  rbs: z.union([z.number(), z.string()]).optional().nullable(),
  vital_signs_note: z.string().optional().nullable(),
  nutrition_note: z.string().optional().nullable(),
  custom_inbody_url: z.string().optional().nullable(),
  owner: z.string().optional().nullable(),
  docstatus: z.number().int().optional().nullable(),
  modified: z.string().optional().nullable(),
});

/**
 * Guard schema validated before mutating an existing ERPNext Vital Signs document.
 */
export const ExistingVitalSignsGuardSchema = z.object({
  name: z.string(),
  patient: z.string(),
  appointment: z.string().optional().nullable(),
  docstatus: z.number().int().default(0),
  modified: z.string().optional().nullable(),
  signs_date: z.string(),
  signs_time: z.string().optional().nullable(),
  vital_signs_note: z.string().optional().nullable(),
  nutrition_note: z.string().optional().nullable(),
});

export const RawAssessmentQueueSchema = z.object({
  name: z.string(),
  patient: z.string().optional().nullable(),
  company: z.string().optional().nullable(),
  healthcare_practitioner: z.string().optional().nullable(),
  assessment_datetime: z.string().optional().nullable(),
  assessment_description: z.string().optional().nullable(),
  assessment_template: z.string().optional().nullable(),
  total_score_obtained: z.number().optional().nullable(),
  total_score: z.number().optional().nullable(),
  creation: z.string().optional().nullable(),
  assessment_name: z.string().optional().nullable(),
  assessment_date: z.string().optional().nullable(),
  submission_date: z.string().optional().nullable(),
  patient_name: z.string().optional().nullable(),
  customer: z.string().optional().nullable(),
  appointment: z.string().optional().nullable(),
  status: z.string().optional().nullable(),
  mobile_no: z.string().optional().nullable(),
  weight_kg: z.number().nullable().optional(),
  height_cm: z.number().nullable().optional(),
  bmi: z.number().nullable().optional(),
});

export interface ParsedNoteMetadata {
  cleanNotes?: string;
  noteModality?: string;
  noteMeetingLink?: string;
  noteBranch?: string;
  noteInbodyUrl?: string;
  noteSource?: string;
  noteServiceReportId?: string;
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function extractMarkerValue(text: string, prefix: string): { value?: string; stripped: string } {
  const regex = new RegExp(`${escapeRegExp(prefix)}([^\\]\\r\\n]+)\\]`, 'i');
  const match = text.match(regex);
  if (!match) {
    return { stripped: text };
  }
  const stripped = text.replace(regex, '').replace(/\n{3,}/g, '\n\n').trim();
  return { value: match[1].trim(), stripped };
}

function extractHumanOnlineMetadata(text: string): {
  isOnlineLabel: boolean;
  meetingLink?: string;
} {
  const markers = CARE_CONFIG.erpnext.noteMarkers;
  const escapedLabel = escapeRegExp(markers.meetingLinkLabel);
  const meetMatch = text.match(new RegExp(`${escapedLabel}\\s*(https?://\\S+)`, 'i'));
  return {
    isOnlineLabel: text.includes(markers.onlineSessionLabel) || Boolean(meetMatch),
    meetingLink: meetMatch?.[1]?.trim(),
  };
}

export function parseNoteMetadata(rawNote?: string | null): ParsedNoteMetadata {
  if (!rawNote?.trim()) {
    return {};
  }
  const markers = CARE_CONFIG.erpnext.noteMarkers;
  const mod = extractMarkerValue(rawNote, markers.modalityPrefix);
  const meet = extractMarkerValue(mod.stripped, markers.meetingPrefix);
  const branch = extractMarkerValue(meet.stripped, markers.branchPrefix);
  const inbody = extractMarkerValue(branch.stripped, markers.inbodyPrefix);
  const source = extractMarkerValue(inbody.stripped, markers.sourcePrefix);
  const serviceReport = extractMarkerValue(source.stripped, markers.serviceReportIdPrefix);
  const humanMeta = extractHumanOnlineMetadata(serviceReport.stripped);
  return {
    cleanNotes: serviceReport.stripped || undefined,
    noteModality: mod.value || (humanMeta.isOnlineLabel ? CARE_CONFIG.modalities.online : undefined),
    noteMeetingLink: meet.value || humanMeta.meetingLink,
    noteBranch: branch.value,
    noteInbodyUrl: inbody.value,
    noteSource: source.value,
    noteServiceReportId: serviceReport.value,
  };
}

export function appendNoteMarker(
  baseText: string | undefined,
  prefix: string,
  value: string | undefined
): string | undefined {
  const trimmed = value?.trim();
  if (!trimmed) {
    return baseText?.trim() || undefined;
  }
  const marker = `${prefix}${trimmed}]`;
  return baseText?.trim() ? `${baseText.trim()}\n${marker}` : marker;
}

export { isAutoGeneratedVitalsSummary } from '../domain/vitals-classifier';

export function isOnlineAppointmentRecord(rec: {
  add_video_conferencing?: number | boolean | string | null;
  google_meet_link?: string | null;
  custom_modality?: string | null;
  billing_item?: string | null;
  appointment_type?: string | null;
  notes?: string | null;
}): boolean {
  const videoFlag =
    rec.add_video_conferencing === 1 ||
    rec.add_video_conferencing === true ||
    rec.add_video_conferencing === '1';
  if (videoFlag || Boolean(rec.google_meet_link?.trim())) {
    return true;
  }
  const { noteModality } = parseNoteMetadata(rec.notes);
  const rawModality = (rec.custom_modality || noteModality || '').trim().toLowerCase();
  if (rawModality === 'telehealth' || rawModality === CARE_CONFIG.modalities.online) {
    return true;
  }
  const billingItem = (rec.billing_item || '').toLowerCase();
  const appointmentType = (rec.appointment_type || '').toLowerCase();
  return (
    billingItem.includes('telehealth') ||
    billingItem.includes(CARE_CONFIG.modalities.online) ||
    appointmentType.includes('telehealth') ||
    appointmentType.includes(CARE_CONFIG.modalities.online)
  );
}

export function toPositiveNumber(val: number | string | null | undefined): number | null {
  if (val === null || val === undefined || val === '') {
    return null;
  }
  const parsed = typeof val === 'number' ? val : Number(val);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

export function toPositiveInt(val: number | string | null | undefined): number | null {
  const num = toPositiveNumber(val);
  return num !== null ? Math.round(num) : null;
}

export function detectSubscriptionTier(
  billingItem?: string | null,
  appointmentType?: string | null
): SubscriptionTier {
  const label = (billingItem || appointmentType || '').toLowerCase();
  if (label.includes('vip') || label.includes('elite')) return 'vip';
  if (label.includes('intensive') || label.includes('مكثف')) return 'intensive';
  if (label.includes('comprehensive') || label.includes('شامل')) return 'comprehensive';
  if (label.includes('basic') || label.includes('starter') || label.includes('أساس')) return 'basic';
  return 'free';
}

export function mapCareSessionStatus(
  erpStatus?: string | null,
  clinicalStatus?: string | null
): CareSessionStatus {
  if (erpStatus === 'Closed') return 'completed';
  if (erpStatus === 'No Show') return 'no_show';
  if (clinicalStatus === 'In Examination' || clinicalStatus === 'In Consultation') {
    return 'in_consultation';
  }
  if (erpStatus === 'Checked In') return 'waiting';
  return 'scheduled';
}

export function mapSessionStatusToErpNext(newStatus: CareSessionStatus): {
  erpStatus: string;
  clinicalStatus: string | null;
} {
  if (newStatus === 'completed') return { erpStatus: 'Closed', clinicalStatus: 'Completed' };
  if (newStatus === 'no_show') return { erpStatus: 'No Show', clinicalStatus: null };
  if (newStatus === 'in_consultation') return { erpStatus: 'Checked In', clinicalStatus: 'In Examination' };
  if (newStatus === 'waiting') return { erpStatus: 'Checked In', clinicalStatus: 'Waiting' };
  return { erpStatus: 'Open', clinicalStatus: 'Waiting' };
}

export function buildErpNextListQuery(
  doctype: string,
  options: {
    fields: readonly string[];
    filters?: unknown[];
    orderBy?: string;
    limit?: number;
  }
): string {
  const params: string[] = [];
  if (options.filters && options.filters.length > 0) {
    params.push(`filters=${encodeURIComponent(JSON.stringify(options.filters))}`);
  }
  params.push(`fields=${encodeURIComponent(JSON.stringify(options.fields))}`);
  if (options.orderBy) {
    params.push(`order_by=${encodeURIComponent(options.orderBy)}`);
  }
  if (options.limit !== undefined) {
    params.push(`limit_page_length=${options.limit}`);
  }
  return `/api/resource/${encodeURIComponent(doctype)}?${params.join('&')}`;
}
