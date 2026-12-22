import React from 'react';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { requirePermission } from '@/modules/auth/application/permission-engine';
import { resolveAuthorizedTenantId } from '@/modules/tenants/application/resolve-authorized-tenant';
import { workflowEngineService } from '@/modules/workflows/application/workflow-engine.service';
import { workflowStepLogRepo } from '@/modules/workflows/infrastructure/repos/workflow-step-log.repo';
import { WorkflowExecutionDetailView } from '@/views/workflows/WorkflowExecutionDetailView';

interface ExecutionDetailPageProps {
  params: Promise<{ instanceId: string }>;
}

export default async function ExecutionDetailPage({ params }: ExecutionDetailPageProps) {
  await requirePermission('admin:settings:general');
  const { tenantId } = await resolveAuthorizedTenantId(await headers());
  const { instanceId } = await params;
  const instance = await workflowEngineService.getInstanceExecution(instanceId);

  if (!instance || instance.tenantId !== tenantId) {
    notFound();
  }

  const stepLogs = await workflowStepLogRepo.listByInstance(instanceId);
  return <WorkflowExecutionDetailView instance={instance} stepLogs={stepLogs} />;
}
