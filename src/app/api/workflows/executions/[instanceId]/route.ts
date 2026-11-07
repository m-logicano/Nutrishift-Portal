import { NextRequest, NextResponse } from 'next/server';
import { workflowEngineService } from '@/modules/workflows/application/workflow-engine.service';
import { workflowStepLogRepo } from '@/modules/workflows/infrastructure/repos/workflow-step-log.repo';

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ instanceId: string }> }
): Promise<NextResponse> {
  try {
    const { instanceId } = await context.params;
    const summary = await workflowEngineService.getInstanceExecution(instanceId);

    if (!summary) {
      return NextResponse.json({ error: 'Workflow execution instance not found' }, { status: 404 });
    }

    const stepLogs = await workflowStepLogRepo.listByInstance(instanceId);

    return NextResponse.json({
      instance: summary,
      stepLogs,
    });
  } catch (error) {
    return NextResponse.json({ error: (error as Error).message }, { status: 500 });
  }
}
