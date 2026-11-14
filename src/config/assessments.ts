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
] as const;

export type AssessmentType = (typeof ASSESSMENT_TYPES)[number];

export const ASSESSMENT_CONFIG = {
  vitals: {
    heightMinCm: 50,
    heightMaxCm: 250,
    weightMinKg: 20,
    weightMaxKg: 350,
    ageMin: 1,
    ageMax: 120,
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
  },
  syntheticEmailDomain: '@portal.nutri-shift.com',
  webhook: {
    signatureHeader: 'x-fillout-signature',
    secretHeader: 'x-fillout-secret',
    lockPrefix: 'assessment-webhook:',
    lockTtlSeconds: 86400,
    authMode: 'hmac_or_secret' as const,
  },
  dispatch: {
    sourceModule: 'assessments',
    primaryChannel: 'whatsapp' as const,
    defaultChannels: ['whatsapp', 'email'] as const,
    defaultFallbackName: 'المشترك',
  },
  identity: {
    onAppointmentNotFound: 'conflict_if_supplied' as const,
    onAppointmentMismatch: 'conflict' as const,
  },
  review: {
    maxStaffNotesLength: 4000,
    defaultQueueLimit: 100,
  },
} as const;
