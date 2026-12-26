/**
 * Portal Appointment & Care Pathway Configuration
 * Centralized thresholds for detecting patient pathway readiness (Rule §2: No Hardcoded Values).
 */

export const PORTAL_PATHWAY_CONFIG = {
  /** Maximum age (in calendar days) for a vital sign record to count as fresh for an upcoming/active visit */
  VITAL_FRESHNESS_DAYS: 7,
  /** Appointment statuses treated as active or upcoming in the patient pathway */
  ACTIVE_APPOINTMENT_STATUSES: ['Checked In', 'In Examination', 'Scheduled', 'Open'] as const,
} as const;
