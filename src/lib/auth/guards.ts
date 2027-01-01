import 'server-only';
import { auth } from '@/auth';
import { redirect } from 'next/navigation';
import { isStaffRoleId } from '@/config/permissions';
import {
  getStaffOverrides,
  isStaffUserRevoked,
} from '@/modules/auth/infrastructure/role-policy.repo';
import { getActiveImpersonationSession } from '@/modules/auth/application/impersonation.service';
import { isPortalAccountRevoked } from '@/modules/auth/infrastructure/portal-revocation.repo';
import type {
  UserRole,
  UserKind,
  StaffRole,
  PatientTier,
  PatientSession,
  StaffSession,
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
  const kind = (user.kind as UserKind) || (isStaffRoleId(role) ? 'staff' : 'patient');

  if (kind === 'staff') {
    redirect('/admin/dashboard');
  }

  const patientId = (user.patient_id as string) || '';
  if (!patientId) {
    redirect('/login?reason=no_patient');
  }

  const userId = (user.id as string) || '';
  const email = (user.email as string) || '';
  const emailLower = email.trim().toLowerCase();
  const customerId = (user.customer_id as string) || '';

  if (await isPortalAccountRevoked([userId, emailLower, customerId], { patientId, customerId })) {
    redirect('/login?reason=account_disabled');
  }

  const tier = (user.tier as PatientTier) || (role === 'paid' ? 'vip' : (role as PatientTier)) || 'free';

  return {
    userId,
    email,
    name: (user.name as string) || '',
    kind: 'patient',
    patientId,
    customerId,
    role,
    tier,
    ghostMemberId: (user.ghost_member_id as string) || '',
  };
}

export type ApiStaffAuthResult =
  | { readonly ok: true; readonly staff: StaffSession }
  | { readonly ok: false; readonly status: 401 | 403; readonly error: string };

async function resolveStaffSessionFromUser(
  user: Record<string, unknown>,
  allowedRoles: readonly StaffRole[]
): Promise<ApiStaffAuthResult | { readonly ok: false; readonly status: 403; readonly error: string; readonly redirectPath: string }> {
  const role = (user.role as UserRole) || 'free';
  const kind = (user.kind as UserKind) || (isStaffRoleId(role) ? 'staff' : 'patient');

  if (kind !== 'staff') {
    return {
      ok: false,
      status: 403,
      error: 'Forbidden: staff access required',
      redirectPath: '/dashboard?reason=staff_only',
    };
  }

  const userId = (user.id as string) || '';
  const email = (user.email as string) || '';
  const emailLower = email.trim().toLowerCase();

  if (await isStaffUserRevoked([userId, emailLower])) {
    return {
      ok: false,
      status: 403,
      error: 'Forbidden: account disabled',
      redirectPath: '/login?reason=account_disabled',
    };
  }

  const staffRole = await resolveEffectiveStaffRole(user, role, userId, emailLower);
  if (!staffRole) {
    return {
      ok: false,
      status: 403,
      error: 'Forbidden: invalid staff role',
      redirectPath: '/login?reason=invalid_staff_role',
    };
  }

  if (allowedRoles.length > 0 && !allowedRoles.includes(staffRole)) {
    return {
      ok: false,
      status: 403,
      error: 'Forbidden: insufficient staff role',
      redirectPath: '/admin/dashboard?reason=insufficient_role',
    };
  }

  return {
    ok: true,
    staff: {
      userId,
      email,
      name: (user.name as string) || '',
      kind: 'staff',
      staffRole,
      role: staffRole,
      patientId: (user.patient_id as string) || undefined,
    },
  };
}

async function resolveEffectiveStaffRole(
  user: Record<string, unknown>,
  role: UserRole,
  userId: string,
  emailLower: string
): Promise<StaffRole | null> {
  const impersonation = await getActiveImpersonationSession();
  if (impersonation && isStaffRoleId(impersonation.assumedRole)) {
    return impersonation.assumedRole;
  }

  const rawStaffRole = (user.staffRole as string) || (isStaffRoleId(role) ? role : '');
  let staffRole: StaffRole | null = isStaffRoleId(rawStaffRole) ? rawStaffRole : null;

  if (userId || emailLower) {
    const overrides = await getStaffOverrides();
    const override = overrides[userId] ?? (emailLower ? overrides[emailLower] : undefined);
    if (override && isStaffRoleId(override.roleId)) {
      staffRole = override.roleId;
    }
  }

  return staffRole;
}

/**
 * Non-redirecting staff auth guard for HTTP Route Handlers.
 * Returns structured 401/403 status instead of throwing NEXT_REDIRECT.
 */
export async function getApiStaffSession(
  ...allowedRoles: StaffRole[]
): Promise<ApiStaffAuthResult> {
  const session = await auth();
  const user = session?.user as Record<string, unknown> | undefined;
  if (!user) {
    return { ok: false, status: 401, error: 'Unauthorized: staff session required' };
  }

  const resolved = await resolveStaffSessionFromUser(user, allowedRoles);
  if (!resolved.ok) {
    return { ok: false, status: resolved.status, error: resolved.error };
  }

  return resolved;
}

/**
 * Strictly gates staff/admin console views (Receptionist desk, Patient directory, Ops).
 * Honors active revocation, impersonation assumedRole, and live StaffOverridesRegistry,
 * failing closed on unrecognized staff roles.
 */
export async function requireStaff(...allowedRoles: StaffRole[]): Promise<StaffSession> {
  const user = await getRawUser();
  const resolved = await resolveStaffSessionFromUser(user, allowedRoles);

  if (!resolved.ok) {
    const target = 'redirectPath' in resolved ? resolved.redirectPath : '/login?reason=session_expired';
    redirect(target);
  }

  return resolved.staff;
}

/**
 * Universal auth guard supporting both Patient and Staff sessions.
 * Resolves live revocation, impersonation, and StaffOverridesRegistry for staff users.
 */
export async function requireAuth(): Promise<AuthenticatedSession> {
  const user = await getRawUser();
  let role = (user.role as UserRole) || 'free';
  const kind = (user.kind as UserKind) || (isStaffRoleId(role) ? 'staff' : 'patient');
  const patientId = (user.patient_id as string) || '';

  // For patients, require patientId. Staff can proceed without a patientId.
  if (kind === 'patient' && !patientId) {
    redirect('/login?reason=no_patient');
  }

  const userId = (user.id as string) || '';
  const email = (user.email as string) || '';
  const emailLower = email.trim().toLowerCase();

  let staffRole: StaffRole | undefined;
  const customerId = (user.customer_id as string) || '';
  if (kind === 'staff') {
    if (await isStaffUserRevoked([userId, emailLower])) {
      redirect('/login?reason=account_disabled');
    }

    const impersonation = await getActiveImpersonationSession();
    if (impersonation && isStaffRoleId(impersonation.assumedRole)) {
      staffRole = impersonation.assumedRole;
      role = impersonation.assumedRole;
    } else {
      const candidateStaffRole = (user.staffRole as string) || (isStaffRoleId(role) ? role : undefined);
      staffRole = isStaffRoleId(candidateStaffRole) ? candidateStaffRole : undefined;

      if (userId || emailLower) {
        const overrides = await getStaffOverrides();
        const override = overrides[userId] ?? (emailLower ? overrides[emailLower] : undefined);
        if (override && isStaffRoleId(override.roleId)) {
          staffRole = override.roleId;
          role = override.roleId;
        }
      }
    }
  } else if (
    await isPortalAccountRevoked([userId, emailLower, customerId], {
      patientId: patientId || undefined,
      customerId: customerId || undefined,
    })
  ) {
    redirect('/login?reason=account_disabled');
  }

  const tier = (user.tier as PatientTier) || (role === 'paid' ? 'vip' : (role as PatientTier)) || 'free';

  return {
    userId,
    email,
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
    const isStaff = session.kind === 'staff' || isStaffRoleId(session.role);
    if (isStaff) {
      redirect('/admin/dashboard?reason=insufficient_role');
    } else {
      redirect('/packages?reason=upgrade_required');
    }
  }

  return session;
}
