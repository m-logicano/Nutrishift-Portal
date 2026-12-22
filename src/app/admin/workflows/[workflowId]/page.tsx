import React from 'react';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { buildWorkflowCatalogForTenant } from '@/lib/workflows/workflow-catalog';
import { requirePermission } from '@/modules/auth/application/permission-engine';
import { resolveAuthorizedTenantId } from '@/modules/tenants/application/resolve-authorized-tenant';
import { workflowDefinitionService } from '@/modules/workflows/application/workflow-definition.service';
import { WorkflowCanvasEditorView } from '@/views/workflows/WorkflowCanvasEditorView';

interface WorkflowEditorPageProps {
  params: Promise<{ workflowId: string }>;
}

export default async function WorkflowEditorPage({ params }: WorkflowEditorPageProps) {
  await requirePermission('admin:settings:general');
  const { tenantId } = await resolveAuthorizedTenantId(await headers());
  const { workflowId } = await params;

  const [workflow, catalog] = await Promise.all([
    workflowDefinitionService.getWorkflow(workflowId, tenantId),
    buildWorkflowCatalogForTenant(tenantId),
  ]);

  if (!workflow) {
    notFound();
  }

  return <WorkflowCanvasEditorView initialWorkflow={workflow} catalog={catalog} />;
}
