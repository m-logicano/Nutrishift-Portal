import React from 'react';
import { workflowDefinitionService } from '@/modules/workflows/application/workflow-definition.service';
import { WorkflowsLedgerView } from '@/views/workflows/WorkflowsLedgerView';

export default async function AdminWorkflowsPage() {
  const workflows = await workflowDefinitionService.listWorkflows('tenant-default');
  return <WorkflowsLedgerView workflows={workflows} />;
}
