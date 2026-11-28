import { AUTH_CONFIG } from './auth';

/**
 * Canonical ERPNext Patient blood group options.
 */
export const PORTAL_BLOOD_GROUPS = [
  'A+',
  'A-',
  'B+',
  'B-',
  'AB+',
  'AB-',
  'O+',
  'O-',
] as const;

export type PortalBloodGroup = (typeof PORTAL_BLOOD_GROUPS)[number];

/**
 * Canonical ERPNext Patient marital status options.
 */
export const PORTAL_MARITAL_STATUSES = [
  'Single',
  'Married',
  'Divorced',
  'Widowed',
] as const;

export type PortalMaritalStatus = (typeof PORTAL_MARITAL_STATUSES)[number];

/**
 * Portal self-service profile limits, validation bounds, and cache keys.
 */
export const PORTAL_PROFILE_CONFIG = {
  validation: {
    minNameLength: AUTH_CONFIG.password.minNameLength,
    maxNameLength: 120,
    maxGovernorateLength: 120,
    maxCityLength: 120,
    maxAddressLine1Length: 200,
    maxOccupationLength: 120,
    maxBirthAgeYears: 130,
    defaultCountry: 'Egypt',
    defaultCountryCode: 'EG',
    defaultPhoneCountry: 'eg',
  },
  rateLimit: {
    profileUpdatePrefix: 'portal-profile-update',
    profileUpdateMaxAttempts: 20,
    profileUpdateWindowSeconds: 900,
    passwordChangePrefix: 'portal-password-change',
    passwordChangeMaxAttempts: 5,
    passwordChangeWindowSeconds: 900,
  },
  cacheTags: {
    patient: (patientId: string) => `patient-${patientId}`,
    customerEmail: (email: string) => `customer-${email.trim().toLowerCase()}`,
    customerId: (customerId: string) => `customer-id-${customerId}`,
    addressEntity: (entityId: string) => `address-entity-${entityId}`,
  },
} as const;
