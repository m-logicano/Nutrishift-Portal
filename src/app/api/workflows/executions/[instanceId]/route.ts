import { NextRequest, NextResponse } from 'next/server';
import { requirePermission, UnauthorizedError } from '@/modules/auth/application/permission-engine';
import { resolveAuthorizedTenantId } from '@/modules/tenants/application/resolve-authorized-tenant';
import { workflowEngineService } from '@/modules/workflows/application/workflow-engine.service';
import { workflowStepLogRepo } from '@/modules/workflows/infrastructure/repos/workflow-step-log.repo';

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ instanceId: string }> }
): Promise<NextResponse> {
  try {
    await requirePermission('admin:settings:general');
    const { tenantId } = await resolveAuthorizedTenantId(request.headers);
    const { instanceId } = await context.params;
    const summary = await workflowEngineService.getInstanceExecution(instanceId);

    if (!summary || summary.tenantId !== tenantId) {
      return NextResponse.json({ error: 'Workflow execution instance not found' }, { status: 404 });
    }

    const stepLogs = await workflowStepLogRepo.listByInstance(instanceId);
    return NextResponse.json({ instance: summary, stepLogs });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    return NextResponse.json({ error: (error as Error).message }, { status: 500 });
  }
}
