import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { AI_CONFIG } from '@/config/ai';
import { buildWorkflowCatalogForTenant } from '@/lib/workflows/workflow-catalog';
import { aiGatewayService } from '@/modules/ai/application/ai-gateway.service';
import { requirePermission, UnauthorizedError } from '@/modules/auth/application/permission-engine';
import { resolveAuthorizedTenantId } from '@/modules/tenants/application/resolve-authorized-tenant';
import { workflowRegistry } from '@/modules/workflows/application/workflow-registry.service';
import { validateWorkflowAst } from '@/modules/workflows/domain/ast-validator';
import { WorkflowAstSchema } from '@/modules/workflows/domain/contracts/workflow-ast.contract';

const GenerateAstRequestSchema = z.object({
  prompt: z
    .string()
    .trim()
    .min(AI_CONFIG.execution.workflowAstPromptMinLength)
    .max(AI_CONFIG.execution.workflowAstPromptMaxLength),
});

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const permCtx = await requirePermission('admin:settings:general');
    const { tenantId } = await resolveAuthorizedTenantId(request.headers);
    const body = await request.json();

    const parsed = GenerateAstRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: `Please provide a workflow prompt between ${AI_CONFIG.execution.workflowAstPromptMinLength} and ${AI_CONFIG.execution.workflowAstPromptMaxLength} characters.`,
        },
        { status: 400 }
      );
    }

    const catalog = await buildWorkflowCatalogForTenant(tenantId);
    const catalogSummary = JSON.stringify({
      triggers: catalog.triggers.map((t) => ({ event: t.event, description: t.description })),
      actions: catalog.actions.map((a) => ({
        id: a.id,
        description: a.description,
        inputSchema: a.inputJsonSchema,
      })),
      routingProfiles: catalog.routingProfiles.map((p) => p.profileKey),
    });

    const result = await aiGatewayService.executeStructured({
      tenantId,
      userId: permCtx.userId,
      profileKey: AI_CONFIG.profileKeys.workflowAstGenerator,
      requiredCapabilities: ['structured_json'],
      messages: [
        {
          role: 'user',
          content: `Available Catalog:\n${catalogSummary}\n\nOperator Workflow Goal:\n${parsed.data.prompt}`,
        },
      ],
      outputSpec: { kind: 'zod', schema: WorkflowAstSchema },
    });

    const validation = validateWorkflowAst(result.data);
    if (!validation.isValid) {
      return NextResponse.json(
        { error: 'Generated workflow AST failed DAG validation.', details: validation.errors },
        { status: 422 }
      );
    }

    const unknownActions = result.data.nodes
      .filter((n) => n.type === 'action')
      .map((n) => String((n.data as { actionId?: unknown }).actionId ?? ''))
      .filter((actionId) => !workflowRegistry.getAction(actionId));

    if (unknownActions.length > 0) {
      return NextResponse.json(
        {
          error: 'Generated AST referenced unregistered action IDs.',
          details: unknownActions,
        },
        { status: 422 }
      );
    }

    return NextResponse.json({
      ast: result.data,
      modelName: result.modelName,
      providerKey: result.providerKey,
    });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    return NextResponse.json({ error: (error as Error).message }, { status: 500 });
  }
}
