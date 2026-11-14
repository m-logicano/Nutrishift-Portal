import type { DefaultSession } from 'next-auth';
import type { DefaultJWT } from 'next-auth/jwt';
import type { UserRole, UserKind, StaffRole, PatientTier } from '@/lib/auth/types';

declare module 'next-auth' {
  interface User {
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

  interface Session extends DefaultSession {
    user: {
      id: string;
      email: string;
      name: string;
      role: UserRole;
      kind: UserKind;
      staffRole?: StaffRole;
      tier?: PatientTier;
      patient_id: string;
      customer_id: string;
      ghost_member_id: string;
    };
    erp_api_key?: string;
    erp_api_secret?: string;
  }
}

declare module 'next-auth/jwt' {
  interface JWT extends DefaultJWT {
    role?: UserRole;
    kind?: UserKind;
    staffRole?: StaffRole;
    tier?: PatientTier;
    patient_id?: string;
    customer_id?: string;
    erp_api_key?: string;
    erp_api_secret?: string;
    ghost_member_id?: string;
  }
}
