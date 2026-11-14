/**
 * Referral Center Configuration
 * Location: src/config/referrals.ts
 * Strictly centralized domain constants and SLA thresholds.
 */

export const REFERRAL_CACHE_TAGS = {
  all: 'referrals',
  outbound: 'referrals-outbound',
  inbound: 'referrals-inbound',
  directory: 'referrals-directory',
  metrics: 'referrals-metrics',
} as const;

export const REFERRAL_SLA_CONFIG = {
  EMERGENCY: {
    targetResponseMinutes: 120, // 2 hours
    alertThresholdMinutes: 60,  // Alert if unacknowledged after 1h
    targetAppointmentHours: 4,
    color: '#ef4444',
  },
  URGENT: {
    targetResponseMinutes: 1440, // 24 hours
    alertThresholdMinutes: 720,  // Alert after 12h
    targetAppointmentHours: 72,  // 3 days
    color: '#f59e0b',
  },
  ROUTINE: {
    targetResponseMinutes: 10080, // 7 days
    alertThresholdMinutes: 4320,  // Alert after 3 days
    targetAppointmentHours: 336,  // 14 days
    color: '#10b981',
  },
  EXPIRATION_DAYS: 90,
} as const;

export const FACILITY_AUTO_SPECIALTY_EXCLUSIONS = [
  'LAB',
  'IMAGING_CENTER',
  'OTHER',
] as const;

export const REFERRAL_REASONS = [
  'EQUIPMENT_DEFICIT',
  'SPECIALIST_CONSULTATION',
  'ADVANCED_DIAGNOSTICS',
  'SURGICAL_INTERVENTION',
  'INTENSIVE_CARE',
  'SERVICE_UNAVAILABLE',
  'PATIENT_REQUEST',
  'SECOND_OPINION',
  'CONTINUED_CARE',
  'OTHER',
] as const;

export const REFERRAL_PAGINATION = {
  DEFAULT_PAGE_SIZE: 20,
  MAX_PAGE_SIZE: 100,
} as const;
