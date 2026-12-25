import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { WORKFLOW_TRIGGER_MODES } from '@/config/workflows';
import { logAudit } from '@/lib/audit/logger';
import { ensureWorkflowActionsBootstrapped } from '@/lib/bootstrap/register-workflow-actions';
import { requirePermission, UnauthorizedError } from '@/modules/auth/application/permission-engine';
import { resolveAuthorizedTenantId } from '@/modules/tenants/application/resolve-authorized-tenant';
import { workflowDefinitionService } from '@/modules/workflows/application/workflow-definition.service';
import { WorkflowAstSchema } from '@/modules/workflows/domain/contracts/workflow-ast.contract';

const CreateWorkflowRequestSchema = z.object({
  name: z.string().trim().min(2).max(128),
  description: z.string().nullable().optional(),
  triggerEvent: z.string().trim().min(1).max(128),
  triggerMode: z.enum(WORKFLOW_TRIGGER_MODES).optional(),
  categoryTag: z.string().trim().max(64).nullable().optional(),
  astDefinition: WorkflowAstSchema,
  isActive: z.boolean().optional(),
  createdBy: z.string().optional(),
});

export async function GET(request: NextRequest): Promise<NextResponse> {
  try {
    await requirePermission('admin:settings:general');
    ensureWorkflowActionsBootstrapped();
    const { tenantId } = await resolveAuthorizedTenantId(request.headers);
    const list = await workflowDefinitionService.listWorkflows(tenantId);
    return NextResponse.json({ workflows: list });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    return NextResponse.json({ error: (error as Error).message }, { status: 500 });
  }
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const permCtx = await requirePermission('admin:settings:general');
    ensureWorkflowActionsBootstrapped();
    const { tenantId } = await resolveAuthorizedTenantId(request.headers);
    const body = await request.json();

    const parseResult = CreateWorkflowRequestSchema.safeParse(body);
    if (!parseResult.success) {
      return NextResponse.json(
        {
          error: 'Validation failed',
          details: parseResult.error.issues.map((e: z.ZodIssue) => `${e.path.join('.')}: ${e.message}`),
        },
        { status: 400 }
      );
    }

    const created = await workflowDefinitionService.createWorkflow({
      tenantId,
      createdBy: parseResult.data.createdBy ?? permCtx.userId,
      ...parseResult.data,
    });

    await logAudit({
      actor: permCtx.userId,
      actorRole: permCtx.roleId,
      action: 'workflow.create',
      targetType: 'WorkflowDefinition',
      targetId: created.id,
      metadata: {
        name: created.name,
        triggerEvent: created.trigger_event,
        triggerMode: created.trigger_mode,
        isActive: created.is_active,
        tenantId,
      },
    });

    return NextResponse.json({ success: true, workflow: created }, { status: 201 });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    return NextResponse.json({ error: (error as Error).message }, { status: 400 });
  }
}
