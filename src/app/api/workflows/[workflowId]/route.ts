import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { ensureWorkflowActionsBootstrapped } from '@/lib/bootstrap/register-workflow-actions';
import { requirePermission, UnauthorizedError } from '@/modules/auth/application/permission-engine';
import { resolveAuthorizedTenantId } from '@/modules/tenants/application/resolve-authorized-tenant';
import { workflowDefinitionService } from '@/modules/workflows/application/workflow-definition.service';
import { WorkflowAstSchema } from '@/modules/workflows/domain/contracts/workflow-ast.contract';

const UpdateWorkflowRequestSchema = z.object({
  name: z.string().min(2).max(128).optional(),
  description: z.string().nullable().optional(),
  triggerEvent: z.string().min(1).max(128).optional(),
  astDefinition: WorkflowAstSchema.optional(),
  isActive: z.boolean().optional(),
  version: z.number().int().optional(),
});

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ workflowId: string }> }
): Promise<NextResponse> {
  try {
    await requirePermission('admin:settings:general');
    ensureWorkflowActionsBootstrapped();
    const { workflowId } = await context.params;
    const { tenantId } = await resolveAuthorizedTenantId(request.headers);

    const item = await workflowDefinitionService.getWorkflow(workflowId, tenantId);
    if (!item) {
      return NextResponse.json({ error: 'Workflow not found' }, { status: 404 });
    }

    return NextResponse.json({ workflow: item });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    return NextResponse.json({ error: (error as Error).message }, { status: 500 });
  }
}

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ workflowId: string }> }
): Promise<NextResponse> {
  try {
    await requirePermission('admin:settings:general');
    ensureWorkflowActionsBootstrapped();
    const { workflowId } = await context.params;
    const { tenantId } = await resolveAuthorizedTenantId(request.headers);
    const body = await request.json();

    const parseResult = UpdateWorkflowRequestSchema.safeParse(body);
    if (!parseResult.success) {
      return NextResponse.json(
        {
          error: 'Validation failed',
          details: parseResult.error.issues.map((e: z.ZodIssue) => `${e.path.join('.')}: ${e.message}`),
        },
        { status: 400 }
      );
    }

    const updated = await workflowDefinitionService.updateWorkflow(
      workflowId,
      tenantId,
      parseResult.data
    );

    return NextResponse.json({ success: true, workflow: updated });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    return NextResponse.json({ error: (error as Error).message }, { status: 400 });
  }
}
