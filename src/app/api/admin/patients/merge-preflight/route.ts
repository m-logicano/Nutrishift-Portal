import { NextRequest, NextResponse } from 'next/server';
import { STAFF_ROLE_GROUPS } from '@/config/permissions';
import { requireStaff } from '@/lib/auth/guards';
import { getAccountMergePreflight } from '@/modules/patients/application/merge-patients.service';
import { PatientNotFoundError } from '@/modules/patients/application/admin-edit-patient.service';

/**
 * HTTP GET Route Handler for Account Merge Preflight (Rule 15 — read queries via GET).
 * Restricted to `admin` and `clinic_manager`.
 */
export async function GET(request: NextRequest) {
  try {
    await requireStaff(...STAFF_ROLE_GROUPS.clinicManagement);

    const { searchParams } = new URL(request.url);
    const mode = searchParams.get('mode');
    const targetPatientId = (searchParams.get('targetPatientId') || '').trim();
    const sourcePatientId = (searchParams.get('sourcePatientId') || '').trim();
    const sourceCustomerId = (searchParams.get('sourceCustomerId') || '').trim();

    if (!targetPatientId) {
      return NextResponse.json({ error: 'targetPatientId is required' }, { status: 400 });
    }

    if (mode === 'absorb_lead') {
      if (!sourceCustomerId) {
        return NextResponse.json({ error: 'sourceCustomerId is required' }, { status: 400 });
      }
      const preflight = await getAccountMergePreflight({
        mode: 'absorb_lead',
        targetPatientId,
        sourceCustomerId,
      });
      return NextResponse.json(preflight, { status: 200 });
    }

    if (mode === 'merge_patients') {
      if (!sourcePatientId) {
        return NextResponse.json({ error: 'sourcePatientId is required' }, { status: 400 });
      }
      const preflight = await getAccountMergePreflight({
        mode: 'merge_patients',
        targetPatientId,
        sourcePatientId,
      });
      return NextResponse.json(preflight, { status: 200 });
    }

    return NextResponse.json(
      { error: 'mode must be either absorb_lead or merge_patients' },
      { status: 400 }
    );
  } catch (err: unknown) {
    if (err instanceof PatientNotFoundError) {
      return NextResponse.json({ error: err.message }, { status: 404 });
    }
    const message = err instanceof Error ? err.message : 'Failed to load merge preflight';
    console.error('[GET /api/admin/patients/merge-preflight] Error:', err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
