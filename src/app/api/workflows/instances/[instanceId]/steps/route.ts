import { NextRequest, NextResponse } from 'next/server';
import { STAFF_ROLE_GROUPS } from '@/config/permissions';
import { requireStaff } from '@/lib/auth/guards';
import { getWorkflowInstanceStepTrace } from '@/lib/workflows/patient-workflows.service';
import { resolveAuthorizedTenantId } from '@/modules/tenants/application/resolve-authorized-tenant';

export const dynamic = 'force-dynamic';

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ instanceId: string }> }
): Promise<NextResponse> {
  try {
    await requireStaff(...STAFF_ROLE_GROUPS.clinicalTeam);
    const { tenantId } = await resolveAuthorizedTenantId(request.headers);
    const { instanceId } = await context.params;

    const cleanId = (instanceId || '').trim();
    if (!cleanId) {
      return NextResponse.json({ error: 'instanceId is required.' }, { status: 400 });
    }

    const steps = await getWorkflowInstanceStepTrace({ tenantId, instanceId: cleanId });
    if (!steps) {
      return NextResponse.json({ error: 'Workflow instance not found.' }, { status: 404 });
    }

    return NextResponse.json({ steps });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to load workflow step trace.';
    const status = message.toLowerCase().includes('unauthorized') || message.toLowerCase().includes('forbidden')
      ? 403
      : 500;
    console.error('[GET /api/workflows/instances/[instanceId]/steps] Error:', err);
    return NextResponse.json({ error: message }, { status });
  }
}
