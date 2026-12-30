import { NextRequest, NextResponse } from 'next/server';
import { requireStaff } from '@/lib/auth/guards';
import { STAFF_ROLE_GROUPS } from '@/config/permissions';
import { CARE_COPY } from '@/copy/care';
import { getAppointmentVitalsBundle } from '@/lib/care/get-appointment-vitals.service';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

interface RouteContext {
  params: Promise<{
    id: string;
  }>;
}

/**
 * Retrieves appointment-linked vitals and patient historical vitals via HTTP GET
 * without triggering Next.js Server Action router revalidation.
 */
export async function GET(
  request: NextRequest,
  context: RouteContext
): Promise<NextResponse> {
  try {
    await requireStaff(...STAFF_ROLE_GROUPS.clinicalTeam);

    const { id } = await context.params;
    const appointmentId = decodeURIComponent(id || '').trim();
    const { searchParams } = new URL(request.url);
    const patientId = (searchParams.get('patientId') || '').trim();

    if (!appointmentId && !patientId) {
      return NextResponse.json(
        { error: 'Appointment ID or Patient ID is required' },
        { status: 400 }
      );
    }

    const data = await getAppointmentVitalsBundle(appointmentId, patientId);
    return NextResponse.json({ success: true, data });
  } catch (err: unknown) {
    if (typeof err === 'object' && err !== null && 'digest' in err) {
      throw err;
    }
    console.error('[Admin Appointment Vitals API Error]:', err);
    return NextResponse.json(
      {
        success: false,
        error: err instanceof Error ? err.message : CARE_COPY.ar.errors.fetchFailed,
      },
      { status: 500 }
    );
  }
}
