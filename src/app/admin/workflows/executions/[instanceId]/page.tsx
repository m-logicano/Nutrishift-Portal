import React from 'react';
import { notFound } from 'next/navigation';
import { workflowEngineService } from '@/modules/workflows/application/workflow-engine.service';
import { workflowStepLogRepo } from '@/modules/workflows/infrastructure/repos/workflow-step-log.repo';
import { WorkflowExecutionDetailView } from '@/views/workflows/WorkflowExecutionDetailView';

interface ExecutionDetailPageProps {
  params: Promise<{ instanceId: string }>;
}

export default async function ExecutionDetailPage({ params }: ExecutionDetailPageProps) {
  const { instanceId } = await params;
  const instance = await workflowEngineService.getInstanceExecution(instanceId);

  if (!instance) {
    notFound();
  }

  const stepLogs = await workflowStepLogRepo.listByInstance(instanceId);

  return <WorkflowExecutionDetailView instance={instance} stepLogs={stepLogs} />;
}
