import { NextRequest, NextResponse } from 'next/server';
import { requireStaff } from '@/lib/auth/guards';
import { STAFF_ROLE_GROUPS } from '@/config/permissions';
import { erpnextPatientGateway } from '@/modules/patients/infrastructure/erpnext-patient.gateway';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

function resolveRedirectAuthResponse(err: unknown): NextResponse | null {
  if (typeof err !== 'object' || err === null || !('digest' in err)) {
    return null;
  }
  const digest = (err as { digest?: unknown }).digest;
  if (typeof digest !== 'string' || !digest.startsWith('NEXT_REDIRECT;')) {
    return null;
  }

  const destination = digest.split(';')[2] ?? '';
  if (
    destination.includes('reason=insufficient_role') ||
    destination.includes('reason=staff_only')
  ) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }
  return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
}

function normalizeOptionalField(value: string | null | undefined): string | null {
  const trimmed = value?.trim() ?? '';
  return trimmed.length > 0 ? trimmed : null;
}

/**
 * Staff Patient Contact Summary Read API (Rule 15).
 * Lightweight GET endpoint used lazily by PatientHoverPreview when a link
 * does not have preloaded phone/email data.
 */
export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
): Promise<NextResponse> {
  try {
    await requireStaff(...STAFF_ROLE_GROUPS.clinicalTeam);
  } catch (err: unknown) {
    const authResponse = resolveRedirectAuthResponse(err);
    if (authResponse) {
      return authResponse;
    }
    console.error('[Admin Patient Contact API Auth Error]:', err);
    return NextResponse.json({ error: 'Authentication failed' }, { status: 401 });
  }

  const { id } = await context.params;
  const patientId = decodeURIComponent(id ?? '').trim();
  if (!patientId) {
    return NextResponse.json({ error: 'Patient ID is required' }, { status: 400 });
  }

  try {
    const patient = await erpnextPatientGateway.findPatientByCode(patientId);
    if (!patient) {
      return NextResponse.json({ error: 'Patient not found' }, { status: 404 });
    }

    return NextResponse.json({
      patientId: patient.name,
      patientName: normalizeOptionalField(patient.patient_name),
      phone: normalizeOptionalField(patient.mobile),
      email: normalizeOptionalField(patient.email),
    });
  } catch (err: unknown) {
    console.error(`[Admin Patient Contact API Error] patientId=${patientId}:`, err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to load patient contact info' },
      { status: 500 }
    );
  }
}
