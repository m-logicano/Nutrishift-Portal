import { z } from 'zod';
import { AUTH_CONFIG } from '@/config/auth';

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

export const PORTAL_MARITAL_STATUSES = [
  'Single',
  'Married',
  'Divorced',
  'Widowed',
] as const;

export type PortalBloodGroup = (typeof PORTAL_BLOOD_GROUPS)[number];
export type PortalMaritalStatus = (typeof PORTAL_MARITAL_STATUSES)[number];

export const PortalProfileSnapshotSchema = z.object({
  kind: z.enum(['customer', 'patient']),
  email: z.string().email(),
  customerId: z.string().nullable(),
  patientId: z.string().nullable(),
  fullName: z.string(),
  mobile: z.string(),
  country: z.string(),
  countryCode: z.string().length(2),
  governorate: z.string(),
  city: z.string(),
  addressLine1: z.string(),
  addressDocName: z.string().nullable(),
  dob: z.string(),
  sex: z.enum(['Female', 'Male']).nullable(),
  bloodGroup: z.enum(PORTAL_BLOOD_GROUPS).nullable(),
  maritalStatus: z.enum(PORTAL_MARITAL_STATUSES).nullable(),
  occupation: z.string(),
  status: z.string().nullable(),
});

export type PortalProfileSnapshot = z.infer<typeof PortalProfileSnapshotSchema>;

export const ProfileSyncTargetStatusSchema = z.enum(['synced', 'skipped', 'failed']);

export const ProfileTargetSyncReportSchema = z.object({
  customer: ProfileSyncTargetStatusSchema,
  patient: ProfileSyncTargetStatusSchema,
  frappeUser: ProfileSyncTargetStatusSchema,
  address: ProfileSyncTargetStatusSchema,
  ghostMember: ProfileSyncTargetStatusSchema,
});

export type ProfileTargetSyncReport = z.infer<typeof ProfileTargetSyncReportSchema>;

export interface UpdatePortalProfileResult {
  success: boolean;
  profile?: PortalProfileSnapshot;
  syncReport?: ProfileTargetSyncReport;
  error?: string;
  fieldErrors?: Record<string, string>;
}

export interface ChangePortalPasswordResult {
  success: boolean;
  message?: string;
  error?: string;
  fieldErrors?: Record<string, string>;
}

export const PortalProfileConfigContract = {
  rateLimit: {
    passwordChangeMaxAttempts: 5,
    passwordChangeWindowSeconds: 900,
    profileUpdateMaxAttempts: 20,
    profileUpdateWindowSeconds: 900,
  },
  passwordPolicy: {
    minLength: AUTH_CONFIG.password.minLength,
  },
} as const;
