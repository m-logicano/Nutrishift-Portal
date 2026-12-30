import { PATIENT_PROFILE_CONFIG } from '@/config/patient-profile';

/**
 * Assessment Domain Constants and Status Configurations
 * Feature: 049-patient-assessment-system
 */

export const ASSESSMENT_STATUSES = [
  'Submitted',
  'In_Review',
  'Approved',
  'Archived',
  'Conflict',
] as const;

export type AssessmentStatus = (typeof ASSESSMENT_STATUSES)[number];

export const ASSESSMENT_TYPES = [
  'intake',
  'weekly_checkin',
  'monthly_reassessment',
  'food_recall',
  'symptoms',
] as const;

export const AI_ANALYSIS_STATUSES = [
  'pending',
  'awaiting_prerequisites',
  'dispatched',
  'failed',
] as const;

export type AiAnalysisStatus = (typeof AI_ANALYSIS_STATUSES)[number];

export const DISPATCH_STATUSES = [
  'pending',
  'awaiting_prerequisites',
  'sent',
  'partial',
  'skipped_no_provider',
  'failed',
] as const;

export const RECOMMENDATION_DISPATCH_STATUSES = [
  'not_sent',
  'queued',
  'dispatched',
  'delivered',
  'read',
  'failed',
  'bounced',
  'manual',
] as const;

export type RecommendationDispatchStatus = (typeof RECOMMENDATION_DISPATCH_STATUSES)[number];

export const SYNC_TARGET_STATUSES = [
  'pending',
  'synced',
  'skipped_conflict',
  'skipped_no_vitals',
  'skipped_clinic_authoritative',
  'skipped_existing_vitals',
  'failed',
] as const;

export const ANALYSIS_STRUCTURE_BUCKETS = [
  'pros',
  'cons',
  'suggestedActions',
] as const;

export const ASSESSMENT_DATE_PRESETS = [
  'all',
  'today',
  'yesterday',
  'last_7_days',
  'last_30_days',
  'last_90_days',
  'this_month',
  'this_year',
  'custom',
] as const;

export type AssessmentDatePreset = (typeof ASSESSMENT_DATE_PRESETS)[number];

export type AssessmentType = (typeof ASSESSMENT_TYPES)[number];

export const PREFILL_SOURCE_KEYS = [
  'patientCode',
  'appointmentId',
  'patientPhone',
  'patientName',
  'patientEmail',
  'weightKg',
  'heightCm',
  'bmi',
  'age',
  'gender',
  'upperWaistCm',
  'lowerWaistCm',
  'midWaistCm',
  'bpSystolic',
  'bpDiastolic',
  'pulse',
  'spo2',
  'respiratoryRate',
  'temperature',
  'rbs',
] as const;

export type PrefillSourceKey = (typeof PREFILL_SOURCE_KEYS)[number];

export const VITALS_PREFILL_FALLBACK_POLICIES = [
  'appointment_only',
  'same_day_unlinked',
  'latest_patient',
] as const;

export type VitalsPrefillFallbackPolicy = (typeof VITALS_PREFILL_FALLBACK_POLICIES)[number];

export const ASSESSMENT_CONFIG = {
  vitals: {
    heightMinCm: 50,
    heightMaxCm: 250,
    weightMinKg: 20,
    weightMaxKg: 350,
    ageMin: 1,
    ageMax: 120,
  },
  prerequisites: {
    vitalsFallbackPolicy: 'same_day_unlinked' as VitalsPrefillFallbackPolicy,
  },
  idempotencyTtlSeconds: 86400, // 24 hours
  primaryFormId: 'evu5SnvQzaus',
  filloutBaseUrl: 'https://forms.fillout.com/t',
  filloutApiBaseUrl: 'https://api.fillout.com/v1/api',
  filloutUrlParams: {
    codeKey: 'code',
    appointmentKey: 'appointment',
    phoneKey: 'phone',
    nameKey: 'name',
    modalityKey: 'modality',
  },
  syntheticEmailDomain: '@portal.nutri-shift.com',
  webhook: {
    signatureHeader: 'x-fillout-signature',
    secretHeader: 'x-fillout-secret',
    lockPrefix: 'assessment-webhook:',
    lockTtlSeconds: 86400,
    authMode: 'hmac_or_secret' as const,
  },
  googleForms: {
    secretHeader: 'x-google-forms-secret',
    defaultFormId: 'nutrishift-food-recall-72h',
  },
  dispatch: {
    sourceModule: 'assessments',
    primaryChannel: 'whatsapp' as const,
    defaultChannels: ['whatsapp', 'email'] as const,
    defaultFallbackName: 'المشترك',
    prereqUnlockAttemptKey: 'prereq-unlock',
  },
  identity: {
    onAppointmentNotFound: 'conflict_if_supplied' as const,
    onAppointmentMismatch: 'conflict' as const,
  },
  review: {
    maxStaffNotesLength: 4000,
    defaultQueueLimit: 100,
  },
  recommendations: {
    defaultTemplateSlug: 'assessment-public-recommendations',
    messageKind: 'assessment_recommendations',
    manualProviderType: 'manual_whatsapp',
    manualDeliveryPath: 'manual_wa_me',
    autoDeliveryPath: 'auto',
    maxPrivateConclusionsLength: 8000,
    maxPublicRecommendationsLength: 4000,
    maxSubjectLength: 255,
    templateVariables: [
      'salutation',
      'patientName',
      'formTitle',
      'recommendations',
      'practitionerName',
      'assessmentDate',
    ] as const,
  },
  patientTimeline: {
    defaultPageSize: 6,
    pageSizeOptions: [6, 12, 24, 50] as const,
    viewModeStorageKey: 'nutrishift_assessments_view_mode_v2',
    viewModeChangeEvent: 'nutrishift:assessments:view-mode-changed',
    datePresets: ASSESSMENT_DATE_PRESETS,
    dayHeaderTones: ['emerald', 'amber', 'teal', 'rose'] as const,
  },
  aiWebhook: {
    secretHeader: 'x-webhook-secret',
    signatureHeader: 'x-n8n-signature',
    maxDoctorSectionNoteLength: 4000,
    outboundTimeoutMs: 5000,
    n8nBaseUrlFallback: 'https://n8n.mdibridge.com/webhook',
    intakeWebhookPath: 'nutrishift-primary-intake-ai-analysis',
    foodRecallWebhookPath: 'nutrishift-72h-food-recall-analysis',
    symptomsWebhookPath: 'nutrishift-3-symptoms-ai-analysis',
    defaultOutputStructure: ANALYSIS_STRUCTURE_BUCKETS,
    defaultPanels: {
      showOverallTriage: true,
      showPriorityActions: true,
      showClinicalDataQuality: true,
      showCalculatedMetrics: true,
      showSectionSummary: false,
    },
  },
  sectionTones: {
    palette: PATIENT_PROFILE_CONFIG.dossierHeaderTones,
    cycle: ['emerald', 'teal', 'amber', 'rose'] as const,
    map: {
      personal_history: 'emerald',
      personalhistory: 'emerald',
      vitals_section: 'emerald',
      obesity_activity: 'teal',
      obesityactivity: 'teal',
      eating_behavior: 'amber',
      eatingbehavior: 'amber',
      lifestyle_section: 'amber',
      food_preferences: 'teal',
      foodpreferences: 'teal',
      dietaryhabits: 'amber',
      weight_history: 'emerald',
      weighthistory: 'emerald',
      lifestyle_activity: 'teal',
      lifestyleactivity: 'teal',
      medical_history: 'rose',
      medicalhistory: 'rose',
      family_history: 'amber',
      familyhistory: 'amber',
      chief_complaints: 'rose',
      chiefcomplaints: 'rose',
      day_1_recall: 'emerald',
      day_2_recall: 'teal',
      day_3_recall: 'amber',
      daily_indicators_notes: 'rose',
      dailyindicatorsnotes: 'rose',
      personal_and_complaint: 'emerald',
      personalandcomplaint: 'emerald',
      anemia_symptoms: 'rose',
      anemiasymptoms: 'rose',
      musculoskeletal_symptoms: 'amber',
      musculoskeletalsymptoms: 'amber',
      gi_colon_health: 'teal',
      gicolonhealth: 'teal',
      kidney_urinary_health: 'rose',
      kidneyurinaryhealth: 'rose',
    } as const,
  },
} as const;

export type AssessmentSectionToneKey = keyof typeof PATIENT_PROFILE_CONFIG.dossierHeaderTones;

/**
 * Resolves the clinical dossier header tone for an assessment section card,
 * reusing Patient Profile's centralized palette without duplicating styles.
 */
export function resolveAssessmentSectionTone(
  sectionId: string,
  index = 0
): AssessmentSectionToneKey {
  const normalized = sectionId.trim().toLowerCase().replace(/[^a-z0-9_]/g, '');
  const compact = normalized.replace(/_/g, '');
  const map = ASSESSMENT_CONFIG.sectionTones.map as Readonly<Record<string, AssessmentSectionToneKey>>;
  if (map[normalized]) return map[normalized];
  if (map[compact]) return map[compact];
  const cycle = ASSESSMENT_CONFIG.sectionTones.cycle;
  return cycle[Math.abs(index) % cycle.length];
}
