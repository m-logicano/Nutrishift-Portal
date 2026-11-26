import { NextRequest, NextResponse } from 'next/server';
import { requireStaff } from '@/lib/auth/guards';
import { getPatientProfileSectionsBundle } from '@/lib/patients/patient-profile-sections.service';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

interface RouteContext {
  params: Promise<{
    id: string;
  }>;
}

/**
 * Single-Patient Clinical Dossier Sections API.
 * Hydrates secondary sections (appointments, documents, assessments, vitals, inbody, invoices, audit)
 * via HTTP GET without triggering Next.js Server Action router revalidation.
 */
export async function GET(
  request: NextRequest,
  context: RouteContext
): Promise<NextResponse> {
  try {
    await requireStaff();

    const { id } = await context.params;
    const patientId = decodeURIComponent(id || '').trim();

    if (!patientId) {
      return NextResponse.json(
        { error: 'Missing or invalid patientId parameter' },
        { status: 400 }
      );
    }

    const { searchParams } = new URL(request.url);
    const customerId = searchParams.get('customerId') || undefined;

    const bundle = await getPatientProfileSectionsBundle({
      patientId,
      customerId,
    });

    return NextResponse.json(bundle);
  } catch (err: unknown) {
    if (typeof err === 'object' && err !== null && 'digest' in err) {
      throw err;
    }
    console.error('[Admin Patient Sections API Error]:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to fetch patient sections bundle' },
      { status: 500 }
    );
  }
}
