import React from 'react';
import { notFound } from 'next/navigation';
import { workflowDefinitionService } from '@/modules/workflows/application/workflow-definition.service';
import { WorkflowCanvasEditorView } from '@/views/workflows/WorkflowCanvasEditorView';

interface WorkflowEditorPageProps {
  params: Promise<{ workflowId: string }>;
}

export default async function WorkflowEditorPage({ params }: WorkflowEditorPageProps) {
  const { workflowId } = await params;
  const workflow = await workflowDefinitionService.getWorkflow(workflowId);

  if (!workflow) {
    notFound();
  }

  return <WorkflowCanvasEditorView initialWorkflow={workflow} />;
}
