import { NextRequest, NextResponse } from 'next/server';
import { workflowDefinitionService } from '@/modules/workflows/application/workflow-definition.service';
import { WorkflowAstSchema } from '@/modules/workflows/domain/contracts/workflow-ast.contract';
import { z } from 'zod';

const CreateWorkflowRequestSchema = z.object({
  name: z.string().min(2).max(128),
  description: z.string().nullable().optional(),
  triggerEvent: z.string().min(1).max(128),
  astDefinition: WorkflowAstSchema,
  isActive: z.boolean().optional(),
  createdBy: z.string().optional(),
});

export async function GET(request: NextRequest): Promise<NextResponse> {
  try {
    const tenantId = request.headers.get('x-tenant-id') || 'tenant-default';
    const list = await workflowDefinitionService.listWorkflows(tenantId);
    return NextResponse.json({ workflows: list });
  } catch (error) {
    return NextResponse.json({ error: (error as Error).message }, { status: 500 });
  }
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const tenantId = request.headers.get('x-tenant-id') || 'tenant-default';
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
      ...parseResult.data,
    });

    return NextResponse.json({ success: true, workflow: created }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: (error as Error).message }, { status: 400 });
  }
}
