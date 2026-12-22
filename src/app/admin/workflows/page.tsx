import React from 'react';
import { headers } from 'next/headers';
import { ensureWorkflowActionsBootstrapped } from '@/lib/bootstrap/register-workflow-actions';
import { requirePermission } from '@/modules/auth/application/permission-engine';
import { resolveAuthorizedTenantId } from '@/modules/tenants/application/resolve-authorized-tenant';
import { workflowDefinitionService } from '@/modules/workflows/application/workflow-definition.service';
import { WorkflowsLedgerView } from '@/views/workflows/WorkflowsLedgerView';

export default async function AdminWorkflowsPage() {
  await requirePermission('admin:settings:general');
  ensureWorkflowActionsBootstrapped();
  const { tenantId } = await resolveAuthorizedTenantId(await headers());
  const workflows = await workflowDefinitionService.listWorkflows(tenantId);
  return <WorkflowsLedgerView workflows={workflows} />;
}
