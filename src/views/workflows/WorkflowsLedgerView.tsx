'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { WorkflowDefinitionEntity } from '@/modules/workflows/domain/types';
import { WORKFLOWS_COPY_EN } from '@/copy/workflows.en';
import { GitFork, Plus, Edit, Activity, Sparkles, CheckCircle2, XCircle } from 'lucide-react';
import { JsonAstModal } from '@/components/workflows/JsonAstModal';
import { WorkflowAst } from '@/modules/workflows/domain/contracts/workflow-ast.contract';

interface WorkflowsLedgerViewProps {
  workflows: WorkflowDefinitionEntity[];
}

export function WorkflowsLedgerView({ workflows: initialWorkflows }: WorkflowsLedgerViewProps) {
  const router = useRouter();
  const [workflows, setWorkflows] = useState<WorkflowDefinitionEntity[]>(initialWorkflows);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);

  const defaultAst: WorkflowAst = {
    nodes: [
      {
        id: 'node_trigger',
        type: 'trigger',
        position: { x: 100, y: 100 },
        data: { event: 'auth.user_registered' },
      },
    ],
    edges: [],
  };

  const handleCreateNew = async () => {
    try {
      const res = await fetch('/api/workflows', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: `New Workflow ${workflows.length + 1}`,
          triggerEvent: 'auth.user_registered',
          astDefinition: defaultAst,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      router.push(`/admin/workflows/${data.workflow.id}`);
    } catch (err) {
      alert((err as Error).message);
    }
  };

  const handleImportSubmit = async (ast: WorkflowAst) => {
    try {
      const triggerNode = ast.nodes.find((n) => n.type === 'trigger');
      const triggerEvent = (triggerNode?.data as { event?: string })?.event || 'custom.event';

      const res = await fetch('/api/workflows', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: ast.metadata?.description || `Imported Workflow ${workflows.length + 1}`,
          triggerEvent,
          astDefinition: ast,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      setWorkflows((prev) => [data.workflow, ...prev]);
    } catch (err) {
      alert((err as Error).message);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            {WORKFLOWS_COPY_EN.header.title}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {WORKFLOWS_COPY_EN.header.subtitle}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => setIsImportModalOpen(true)}
            className="flex items-center gap-2 rounded-lg border bg-background px-3.5 py-2 text-xs font-semibold shadow-sm hover:bg-muted"
          >
            <Sparkles className="h-4 w-4 text-purple-500" />
            {WORKFLOWS_COPY_EN.header.importJsonButton}
          </button>
          <button
            onClick={handleCreateNew}
            className="flex items-center gap-2 rounded-lg bg-primary px-3.5 py-2 text-xs font-semibold text-primary-foreground shadow hover:bg-primary/90"
          >
            <Plus className="h-4 w-4" />
            {WORKFLOWS_COPY_EN.header.createButton}
          </button>
        </div>
      </div>

      {/* Workflows List Table */}
      <div className="mt-8 overflow-hidden rounded-xl border bg-card shadow-sm">
        {workflows.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-12 text-center">
            <div className="rounded-full bg-muted p-3">
              <GitFork className="h-6 w-6 text-muted-foreground" />
            </div>
            <h3 className="mt-4 text-sm font-semibold text-foreground">
              {WORKFLOWS_COPY_EN.ledger.emptyTitle}
            </h3>
            <p className="mt-1 text-sm text-muted-foreground">
              {WORKFLOWS_COPY_EN.ledger.emptySubtitle}
            </p>
          </div>
        ) : (
          <table className="min-w-full divide-y divide-border">
            <thead className="bg-muted/50">
              <tr>
                <th className="px-6 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {WORKFLOWS_COPY_EN.ledger.columns.name}
                </th>
                <th className="px-6 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {WORKFLOWS_COPY_EN.ledger.columns.trigger}
                </th>
                <th className="px-6 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {WORKFLOWS_COPY_EN.ledger.columns.version}
                </th>
                <th className="px-6 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {WORKFLOWS_COPY_EN.ledger.columns.status}
                </th>
                <th className="px-6 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {WORKFLOWS_COPY_EN.ledger.columns.updatedAt}
                </th>
                <th className="px-6 py-3.5 text-right text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {WORKFLOWS_COPY_EN.ledger.columns.actions}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border bg-card">
              {workflows.map((wf) => (
                <tr key={wf.id} className="transition-colors hover:bg-muted/40">
                  <td className="whitespace-nowrap px-6 py-4">
                    <div className="font-medium text-foreground">{wf.name}</div>
                    {wf.description && (
                      <div className="text-xs text-muted-foreground">{wf.description}</div>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-6 py-4 font-mono text-xs text-foreground">
                    {wf.trigger_event}
                  </td>
                  <td className="whitespace-nowrap px-6 py-4 text-xs text-muted-foreground">
                    v{wf.version}
                  </td>
                  <td className="whitespace-nowrap px-6 py-4">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${
                        wf.is_active
                          ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                          : 'bg-muted text-muted-foreground'
                      }`}
                    >
                      {wf.is_active ? (
                        <>
                          <CheckCircle2 className="h-3 w-3" />
                          {WORKFLOWS_COPY_EN.ledger.active}
                        </>
                      ) : (
                        <>
                          <XCircle className="h-3 w-3" />
                          {WORKFLOWS_COPY_EN.ledger.inactive}
                        </>
                      )}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-6 py-4 text-xs text-muted-foreground">
                    {wf.updated_at}
                  </td>
                  <td className="whitespace-nowrap px-6 py-4 text-right text-xs font-medium">
                    <div className="flex items-center justify-end gap-3">
                      <Link
                        href={`/admin/workflows/${wf.id}`}
                        className="flex items-center gap-1 text-primary hover:underline"
                      >
                        <Edit className="h-3.5 w-3.5" />
                        {WORKFLOWS_COPY_EN.ledger.edit}
                      </Link>
                      <Link
                        href={`/admin/workflows/executions?workflowId=${wf.id}`}
                        className="flex items-center gap-1 text-muted-foreground hover:underline"
                      >
                        <Activity className="h-3.5 w-3.5" />
                        {WORKFLOWS_COPY_EN.ledger.viewExecutions}
                      </Link>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <JsonAstModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        currentAst={defaultAst}
        onImport={handleImportSubmit}
      />
    </div>
  );
}
