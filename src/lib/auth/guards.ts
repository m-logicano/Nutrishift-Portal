import 'server-only';
import { auth } from '@/auth';
import { redirect } from 'next/navigation';
import type { UserRole } from './types';

export interface AuthenticatedSession {
  userId: string;
  email: string;
  name: string;
  patientId: string;
  customerId: string;
  role: UserRole;
  ghostMemberId: string;
}

/**
 * Returns a strictly-typed, validated session or redirects to /login.
 * Use in Server Components and Server Actions to prevent unsafe type casting.
 */
export async function requireAuth(): Promise<AuthenticatedSession> {
  const session = await auth();
  const user = session?.user as Record<string, unknown> | undefined;

  if (!user) {
    redirect('/login?reason=session_expired');
  }

  const patientId = (user.patient_id as string) || '';
  if (!patientId) {
    redirect('/login?reason=no_patient');
  }

  return {
    userId: (user.id as string) || '',
    email: (user.email as string) || '',
    name: (user.name as string) || '',
    patientId,
    customerId: (user.customer_id as string) || '',
    role: (user.role as UserRole) || 'free',
    ghostMemberId: (user.ghost_member_id as string) || '',
  };
}

/**
 * Requires a minimum role level (e.g. 'paid' or 'admin').
 * Redirects to /packages if user is on free tier.
 */
export async function requireRole(
  ...allowedRoles: UserRole[]
): Promise<AuthenticatedSession> {
  const session = await requireAuth();

  if (!allowedRoles.includes(session.role)) {
    redirect('/packages?reason=upgrade_required');
  }

  return session;
}
