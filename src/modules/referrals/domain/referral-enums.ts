/**
 * Referral Center Domain Enums
 * Location: src/modules/referrals/domain/referral-enums.ts
 */

export const ReferralScope = {
  THIS_TENANT: 'THIS_TENANT',
  INTERNAL_NETWORK: 'INTERNAL_NETWORK',
  CONTRACTED: 'CONTRACTED',
  KNOWN_EXTERNAL: 'KNOWN_EXTERNAL',
  EXTERNAL: 'EXTERNAL',
} as const;

export type ReferralScope = typeof ReferralScope[keyof typeof ReferralScope];

export const ReferralStatus = {
  PENDING: 'PENDING',
  ACCEPTED: 'ACCEPTED',
  REJECTED: 'REJECTED',
  SCHEDULED: 'SCHEDULED',
  ATTENDED: 'ATTENDED',
  CLOSED_LOOP: 'CLOSED_LOOP',
  CANCELLED: 'CANCELLED',
} as const;

export type ReferralStatus = typeof ReferralStatus[keyof typeof ReferralStatus];

export const UrgencyLevel = {
  ROUTINE: 'ROUTINE',
  URGENT: 'URGENT',
  EMERGENCY: 'EMERGENCY',
} as const;

export type UrgencyLevel = typeof UrgencyLevel[keyof typeof UrgencyLevel];

export const FacilityType = {
  HOSPITAL: 'HOSPITAL',
  CLINIC: 'CLINIC',
  LAB: 'LAB',
  IMAGING_CENTER: 'IMAGING_CENTER',
  SPECIALIST_CENTER: 'SPECIALIST_CENTER',
  EMERGENCY: 'EMERGENCY',
  PHYSIOTHERAPY: 'PHYSIOTHERAPY',
  OTHER: 'OTHER',
} as const;

export type FacilityType = typeof FacilityType[keyof typeof FacilityType];
