import { NextRequest, NextResponse } from 'next/server';
import { workflowDefinitionService } from '@/modules/workflows/application/workflow-definition.service';
import { WorkflowAstSchema } from '@/modules/workflows/domain/contracts/workflow-ast.contract';
import { z } from 'zod';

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
    const { workflowId } = await context.params;
    const tenantId = request.headers.get('x-tenant-id') || 'tenant-default';

    const item = await workflowDefinitionService.getWorkflow(workflowId, tenantId);
    if (!item) {
      return NextResponse.json({ error: 'Workflow not found' }, { status: 404 });
    }

    return NextResponse.json({ workflow: item });
  } catch (error) {
    return NextResponse.json({ error: (error as Error).message }, { status: 500 });
  }
}

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ workflowId: string }> }
): Promise<NextResponse> {
  try {
    const { workflowId } = await context.params;
    const tenantId = request.headers.get('x-tenant-id') || 'tenant-default';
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
    return NextResponse.json({ error: (error as Error).message }, { status: 400 });
  }
}
