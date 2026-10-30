import 'server-only';
import { auth } from '@/auth';
import { redirect } from 'next/navigation';
import type {
  UserRole,
  UserKind,
  StaffRole,
  PatientTier,
  PatientSession,
  StaffSession,
  AppSession,
} from './types';

export interface AuthenticatedSession {
  userId: string;
  email: string;
  name: string;
  patientId: string;
  customerId: string;
  role: UserRole;
  ghostMemberId: string;
  kind: UserKind;
  staffRole?: StaffRole;
  tier?: PatientTier;
}

/**
 * Returns raw authenticated user session, or redirects to /login.
 */
async function getRawUser() {
  const session = await auth();
  const user = session?.user as Record<string, unknown> | undefined;

  if (!user) {
    redirect('/login?reason=session_expired');
  }

  return user;
}

/**
 * Strictly gates patient-only portal views (Dashboard, Diet Plan, Measurements).
 * If a staff member visits, cleanly routes them to the Admin Desk.
 */
export async function requirePatient(): Promise<PatientSession> {
  const user = await getRawUser();
  const role = (user.role as UserRole) || 'free';
  const kind = (user.kind as UserKind) || (['admin', 'receptionist', 'dietitian'].includes(role) ? 'staff' : 'patient');

  if (kind === 'staff') {
    redirect('/admin/dashboard');
  }

  const patientId = (user.patient_id as string) || '';
  if (!patientId) {
    redirect('/login?reason=no_patient');
  }

  const tier = (user.tier as PatientTier) || (role === 'paid' ? 'vip' : (role as PatientTier)) || 'free';

  return {
    userId: (user.id as string) || '',
    email: (user.email as string) || '',
    name: (user.name as string) || '',
    kind: 'patient',
    patientId,
    customerId: (user.customer_id as string) || '',
    role,
    tier,
    ghostMemberId: (user.ghost_member_id as string) || '',
  };
}

/**
 * Strictly gates staff/admin console views (Receptionist desk, Patient directory, Ops).
 * If a patient visits, redirects them back to their patient dashboard.
 */
export async function requireStaff(...allowedRoles: StaffRole[]): Promise<StaffSession> {
  const user = await getRawUser();
  const role = (user.role as UserRole) || 'free';
  const kind = (user.kind as UserKind) || (['admin', 'receptionist', 'dietitian'].includes(role) ? 'staff' : 'patient');

  if (kind !== 'staff') {
    redirect('/dashboard?reason=staff_only');
  }

  const staffRole: StaffRole =
    (user.staffRole as StaffRole) ||
    (role === 'receptionist' ? 'receptionist' : role === 'dietitian' ? 'dietitian' : 'admin');

  if (allowedRoles.length > 0 && !allowedRoles.includes(staffRole)) {
    redirect('/admin/dashboard?reason=insufficient_role');
  }

  return {
    userId: (user.id as string) || '',
    email: (user.email as string) || '',
    name: (user.name as string) || '',
    kind: 'staff',
    staffRole,
    role: staffRole,
    patientId: (user.patient_id as string) || undefined,
  };
}

/**
 * Universal auth guard supporting both Patient and Staff sessions.
 * Preserved for backwards compatibility with existing server actions.
 */
export async function requireAuth(): Promise<AuthenticatedSession> {
  const user = await getRawUser();
  const role = (user.role as UserRole) || 'free';
  const kind = (user.kind as UserKind) || (['admin', 'receptionist', 'dietitian'].includes(role) ? 'staff' : 'patient');
  const patientId = (user.patient_id as string) || '';

  // For patients, require patientId. Staff can proceed without a patientId.
  if (kind === 'patient' && !patientId) {
    redirect('/login?reason=no_patient');
  }

  const staffRole: StaffRole | undefined =
    (user.staffRole as StaffRole) ||
    (role === 'receptionist' ? 'receptionist' : role === 'dietitian' ? 'dietitian' : role === 'admin' ? 'admin' : undefined);

  const tier = (user.tier as PatientTier) || (role === 'paid' ? 'vip' : (role as PatientTier)) || 'free';

  return {
    userId: (user.id as string) || '',
    email: (user.email as string) || '',
    name: (user.name as string) || '',
    patientId,
    customerId: (user.customer_id as string) || '',
    role,
    kind,
    staffRole,
    tier,
    ghostMemberId: (user.ghost_member_id as string) || '',
  };
}

/**
 * Requires a minimum role level (e.g. 'paid', 'admin', 'receptionist').
 */
export async function requireRole(...allowedRoles: UserRole[]): Promise<AuthenticatedSession> {
  const session = await requireAuth();

  if (!allowedRoles.includes(session.role)) {
    const isStaff = session.kind === 'staff' || ['admin', 'receptionist', 'dietitian'].includes(session.role);
    if (isStaff) {
      redirect('/admin/dashboard?reason=insufficient_role');
    } else {
      redirect('/packages?reason=upgrade_required');
    }
  }

  return session;
}
