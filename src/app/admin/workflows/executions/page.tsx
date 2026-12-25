import React from 'react';
import { headers } from 'next/headers';
import { z } from 'zod';
import { WORKFLOW_STATUS_LIST, type WorkflowStatus } from '@/config/workflows';
import { requirePermission } from '@/modules/auth/application/permission-engine';
import { resolveAuthorizedTenantId } from '@/modules/tenants/application/resolve-authorized-tenant';
import { workflowDefinitionService } from '@/modules/workflows/application/workflow-definition.service';
import { workflowInstanceRepo } from '@/modules/workflows/infrastructure/repos/workflow-instance.repo';
import { WorkflowExecutionsLedgerView } from '@/views/workflows/WorkflowExecutionsLedgerView';

interface WorkflowExecutionsPageProps {
  searchParams: Promise<{ workflowId?: string; status?: string }>;
}

const SearchParamsSchema = z.object({
  workflowId: z.string().trim().max(64).optional(),
  status: z.enum(WORKFLOW_STATUS_LIST as [WorkflowStatus, ...WorkflowStatus[]]).optional(),
});

export default async function WorkflowExecutionsPage({ searchParams }: WorkflowExecutionsPageProps) {
  await requirePermission('admin:settings:general');
  const { tenantId } = await resolveAuthorizedTenantId(await headers());
  const rawParams = await searchParams;
  const parsed = SearchParamsSchema.safeParse({
    workflowId: rawParams.workflowId || undefined,
    status: rawParams.status || undefined,
  });

  const filters = parsed.success ? parsed.data : {};

  const [instances, workflows] = await Promise.all([
    workflowInstanceRepo.listForLedger(tenantId, filters),
    workflowDefinitionService.listWorkflows(tenantId),
  ]);

  return (
    <WorkflowExecutionsLedgerView
      instances={instances}
      workflows={workflows.map((w) => ({ id: w.id, name: w.name }))}
      selectedWorkflowId={filters.workflowId ?? ''}
      selectedStatus={filters.status ?? ''}
    />
  );
}
