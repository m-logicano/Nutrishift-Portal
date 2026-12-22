import type { StaffRole } from '@/config/permissions';

export type UserKind = 'customer' | 'patient' | 'staff';

export type PatientTier = 'free' | 'starter' | 'vip' | 'intensive' | 'elite';

export type { StaffRole };

// Union of all roles/tiers for backwards compatibility
export type UserRole =
  | 'customer'
  | 'free'
  | 'paid'
  | 'admin'
  | 'clinic_manager'
  | 'starter'
  | 'vip'
  | 'intensive'
  | 'elite'
  | 'receptionist'
  | 'dietitian'
  | 'nurse'
  | 'accountant';

export interface NutriUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  kind?: UserKind;
  staffRole?: StaffRole;
  tier?: PatientTier;
  patient_id?: string;
  customer_id?: string;
  erp_api_key?: string;
  erp_api_secret?: string;
  ghost_member_id?: string;
}

export interface BaseSession {
  userId: string;
  email: string;
  name: string;
  kind: UserKind;
  role: UserRole;
}

export interface CustomerSession extends BaseSession {
  kind: 'customer';
  customerId: string;
  patientId?: string;
  ghostMemberId?: string;
  tier?: PatientTier;
}

export interface PatientSession extends BaseSession {
  kind: 'patient';
  patientId: string;
  customerId: string;
  tier: PatientTier;
  ghostMemberId: string;
}

export interface StaffSession extends BaseSession {
  kind: 'staff';
  staffRole: StaffRole;
  patientId?: string;
}

export type AppSession = CustomerSession | PatientSession | StaffSession;

export interface NutriSession {
  user: {
    id: string;
    email: string;
    name: string;
    role: UserRole;
    kind?: UserKind;
    staffRole?: StaffRole;
    tier?: PatientTier;
    patient_id?: string;
    customer_id?: string;
    ghost_member_id?: string;
  };
  erp_api_key?: string;
  erp_api_secret?: string;
  expires: string;
}
