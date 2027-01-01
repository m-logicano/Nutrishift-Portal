import { NextRequest, NextResponse } from 'next/server';
import { getRequiredDefaultTenantId } from '@/config/communications';
import { getApiStaffSession } from '@/lib/auth/guards';
import {
  getPatientCommunicationsSection,
  getPatientCommunicationsUpdates,
} from '@/lib/communications/patient-communications.service';
import { requirePermission } from '@/modules/auth/application/permission-engine';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

interface RouteContext {
  params: Promise<{ id: string }>;
}

/**
 * Targeted HTTP GET endpoint for refreshing or paginating a single patient's communications timeline.
 * Supports `?updatesOnly=true` for lightweight polling without ERPNext or static config lookups.
 */
export async function GET(request: NextRequest, context: RouteContext): Promise<NextResponse> {
  const authResult = await getApiStaffSession();
  if (!authResult.ok) {
    return NextResponse.json(
      { error: authResult.error },
      { status: authResult.status, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  try {
    await requirePermission('clinical:communications:read');

    const { id } = await context.params;
    const patientId = decodeURIComponent(id || '').trim();
    if (!patientId) {
      return NextResponse.json({ error: 'Missing patientId' }, { status: 400 });
    }

    const { searchParams } = new URL(request.url);
    const updatesOnly = searchParams.get('updatesOnly') === 'true';
    const before = searchParams.get('before') || undefined;
    const limitParam = searchParams.get('limit');
    const parsedLimit = limitParam ? Number(limitParam) : undefined;
    const limit = parsedLimit !== undefined && Number.isFinite(parsedLimit) ? parsedLimit : undefined;
    const tenantId = getRequiredDefaultTenantId();

    const data = updatesOnly
      ? await getPatientCommunicationsUpdates({ tenantId, patientId, limit })
      : await getPatientCommunicationsSection({ tenantId, patientId, before, limit });

    return NextResponse.json(data, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to fetch patient communications';
    const status = message.toLowerCase().includes('forbidden') ? 403 : 500;
    console.error('[GET /api/admin/patients/[id]/communications] Error:', err);
    return NextResponse.json(
      { error: message },
      { status, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
