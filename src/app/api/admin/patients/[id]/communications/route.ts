import { NextRequest, NextResponse } from 'next/server';
import { getRequiredDefaultTenantId } from '@/config/communications';
import { requireStaff } from '@/lib/auth/guards';
import { getPatientCommunicationsSection } from '@/lib/communications/patient-communications.service';
import { requirePermission } from '@/modules/auth/application/permission-engine';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

interface RouteContext {
  params: Promise<{ id: string }>;
}

/**
 * Targeted HTTP GET endpoint for refreshing or paginating a single patient's communications timeline.
 */
export async function GET(request: NextRequest, context: RouteContext): Promise<NextResponse> {
  try {
    await requireStaff();
    await requirePermission('clinical:communications:read');

    const { id } = await context.params;
    const patientId = decodeURIComponent(id || '').trim();
    if (!patientId) {
      return NextResponse.json({ error: 'Missing patientId' }, { status: 400 });
    }

    const { searchParams } = new URL(request.url);
    const before = searchParams.get('before') || undefined;
    const limitParam = searchParams.get('limit');
    const limit = limitParam ? Number(limitParam) : undefined;

    const data = await getPatientCommunicationsSection({
      tenantId: getRequiredDefaultTenantId(),
      patientId,
      before,
      limit: Number.isFinite(limit) ? limit : undefined,
    });

    return NextResponse.json(data);
  } catch (err: unknown) {
    if (typeof err === 'object' && err !== null && 'digest' in err) {
      throw err;
    }
    const message = err instanceof Error ? err.message : 'Failed to fetch patient communications';
    const status = message.toLowerCase().includes('forbidden') ? 403 : 500;
    console.error('[GET /api/admin/patients/[id]/communications] Error:', err);
    return NextResponse.json({ error: message }, { status });
  }
}
