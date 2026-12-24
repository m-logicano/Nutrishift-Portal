import { NextRequest, NextResponse } from 'next/server';
import { requireStaff } from '@/lib/auth/guards';
import { getActiveImpersonationSession } from '@/modules/auth/application/impersonation.service';
import {
  hasPermission,
  resolveEffectivePermissions,
} from '@/modules/auth/application/permission-engine';
import { PatientNotFoundError } from '@/modules/patients/application/admin-edit-patient.service';
import { getPatientLifecyclePreflight } from '@/modules/patients/application/patient-lifecycle.service';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

interface RouteContext {
  readonly params: Promise<{ id: string }>;
}

/**
 * Pure HTTP GET Route Handler serving delete/deactivate preflight metadata
 * (family siblings, linked portal user, active subscription, upcoming appointments,
 * and local MariaDB record counts) without triggering Server Action revalidation.
 */
export async function GET(
  _request: NextRequest,
  context: RouteContext
): Promise<NextResponse> {
  try {
    const [staff, impersonation, { id }] = await Promise.all([
      requireStaff(),
      getActiveImpersonationSession(),
      context.params,
    ]);

    const patientId = decodeURIComponent(id || '').trim();
    if (!patientId) {
      return NextResponse.json({ error: 'Missing patientId parameter' }, { status: 400 });
    }

    const isImpersonating = Boolean(impersonation);
    const permContext = await resolveEffectivePermissions(
      isImpersonating ? impersonation?.assumedUserId || '' : staff.userId || staff.email,
      isImpersonating ? impersonation?.assumedRole || staff.staffRole : staff.staffRole,
      isImpersonating,
      isImpersonating ? undefined : staff.email
    );

    const canAccess =
      hasPermission(permContext, 'clinical:patients:delete') ||
      hasPermission(permContext, 'clinical:patients:deactivate');
    if (!canAccess) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const preflight = await getPatientLifecyclePreflight(patientId);
    return NextResponse.json(preflight);
  } catch (err: unknown) {
    if (typeof err === 'object' && err !== null && 'digest' in err) {
      throw err;
    }
    if (err instanceof PatientNotFoundError) {
      return NextResponse.json({ error: err.message }, { status: 404 });
    }
    console.error('[Patient Lifecycle Preflight API Error]:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to load lifecycle preflight' },
      { status: 500 }
    );
  }
}
