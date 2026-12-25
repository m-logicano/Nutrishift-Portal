'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Activity,
  CheckCircle2,
  Edit,
  GitFork,
  Plus,
  Power,
  Sparkles,
  Trash2,
  XCircle,
} from 'lucide-react';
import { CreateWorkflowDialog } from '@/components/workflows/CreateWorkflowDialog';
import {
  DeleteWorkflowDialog,
  type DeleteWorkflowTarget,
} from '@/components/workflows/DeleteWorkflowDialog';
import { JsonAstModal } from '@/components/workflows/JsonAstModal';
import { WORKFLOW_ADMIN_ROUTES, WORKFLOW_API_ROUTES } from '@/config/workflows';
import { WORKFLOWS_COPY_AR } from '@/copy/workflows.ar';
import { WORKFLOWS_COPY_EN } from '@/copy/workflows.en';
import { useSafeLocale } from '@/lib/i18n/LocaleContext';
import type { WorkflowTriggerCatalogEntry } from '@/lib/workflows/workflow-catalog';
import type { WorkflowAst } from '@/modules/workflows/domain/contracts/workflow-ast.contract';
import type { WorkflowDefinitionEntity } from '@/modules/workflows/domain/types';

interface WorkflowsLedgerViewProps {
  workflows: WorkflowDefinitionEntity[];
  triggers?: readonly WorkflowTriggerCatalogEntry[];
}

export function WorkflowsLedgerView({
  workflows: initialWorkflows,
  triggers = [],
}: WorkflowsLedgerViewProps) {
  const router = useRouter();
  const { locale } = useSafeLocale();
  const uiLocale: 'ar' | 'en' = locale === 'en' ? 'en' : 'ar';
  const copy = uiLocale === 'en' ? WORKFLOWS_COPY_EN : WORKFLOWS_COPY_AR;
  const [workflows, setWorkflows] = useState<WorkflowDefinitionEntity[]>(initialWorkflows);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<DeleteWorkflowTarget | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const handleToggleActive = async (wf: WorkflowDefinitionEntity) => {
    setTogglingId(wf.id);
    setBanner(null);
    try {
      const nextActive = !wf.is_active;
      const res = await fetch(WORKFLOW_API_ROUTES.definitionById(wf.id), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: nextActive }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || copy.ledger.toggleError);
      setWorkflows((prev) =>
        prev.map((item) => (item.id === wf.id ? { ...item, is_active: nextActive } : item))
      );
      setBanner({ kind: 'ok', text: copy.ledger.toggleSuccess });
    } catch (err) {
      setBanner({ kind: 'err', text: (err as Error).message || copy.ledger.toggleError });
    } finally {
      setTogglingId(null);
    }
  };

  const defaultAst: WorkflowAst = {
    nodes: [
      {
        id: 'node_trigger',
        type: 'trigger',
        position: { x: 100, y: 100 },
        data: { event: triggers[0]?.event ?? 'auth.user_registered' },
      },
    ],
    edges: [],
  };

  const handleCreated = (created: WorkflowDefinitionEntity) => {
    setWorkflows((prev) => [created, ...prev]);
    router.push(WORKFLOW_ADMIN_ROUTES.editor(created.id));
  };

  const handleDeleted = (workflowId: string) => {
    setWorkflows((prev) => prev.filter((item) => item.id !== workflowId));
    setDeleteTarget(null);
    setBanner({ kind: 'ok', text: copy.deleteDialog.deleteSuccess });
  };

  const handleImportSubmit = async (ast: WorkflowAst) => {
    try {
      const triggerNode = ast.nodes.find((n) => n.type === 'trigger');
      const triggerEvent = (triggerNode?.data as { event?: string })?.event || 'custom.event';

      const res = await fetch(WORKFLOW_API_ROUTES.definitions, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: ast.metadata?.description || `Imported Workflow ${workflows.length + 1}`,
          triggerEvent,
          astDefinition: ast,
        }),
      });

      const data = (await res.json()) as { workflow?: WorkflowDefinitionEntity; error?: string };
      if (!res.ok || !data.workflow) throw new Error(data.error || copy.createDialog.createError);

      setWorkflows((prev) => [data.workflow!, ...prev]);
      setBanner({ kind: 'ok', text: copy.messages.importSuccess });
    } catch (err) {
      setBanner({ kind: 'err', text: (err as Error).message });
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            {copy.header.title}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">{copy.header.subtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href={WORKFLOW_ADMIN_ROUTES.executions()}
            className="flex items-center gap-2 rounded-lg border bg-background px-3.5 py-2 text-xs font-semibold text-foreground shadow-sm hover:bg-muted"
          >
            <Activity className="h-4 w-4 text-[#1C3B2B]" />
            {copy.header.executionsLedger}
          </Link>
          <button
            type="button"
            onClick={() => setIsImportModalOpen(true)}
            className="flex items-center gap-2 rounded-lg border bg-background px-3.5 py-2 text-xs font-semibold shadow-sm hover:bg-muted cursor-pointer"
          >
            <Sparkles className="h-4 w-4 text-purple-500" />
            {copy.header.importJsonButton}
          </button>
          <button
            type="button"
            onClick={() => setIsCreateModalOpen(true)}
            className="flex items-center gap-2 rounded-lg bg-[#1C3B2B] px-3.5 py-2 text-xs font-semibold text-white shadow hover:bg-[#12251B] cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            {copy.header.createButton}
          </button>
        </div>
      </div>

      {banner && (
        <div
          className={`mt-4 rounded-lg border px-4 py-2 text-xs font-medium ${
            banner.kind === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-rose-200 bg-rose-50 text-rose-800'
          }`}
        >
          {banner.text}
        </div>
      )}

      {/* Workflows List Table */}
      <div className="mt-8 overflow-x-auto rounded-xl border bg-card shadow-sm">
        {workflows.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-12 text-center">
            <div className="rounded-full bg-muted p-3">
              <GitFork className="h-6 w-6 text-muted-foreground" />
            </div>
            <h3 className="mt-4 text-sm font-semibold text-foreground">
              {copy.ledger.emptyTitle}
            </h3>
            <p className="mt-1 text-sm text-muted-foreground">{copy.ledger.emptySubtitle}</p>
          </div>
        ) : (
          <table className="min-w-full divide-y divide-border">
            <thead className="bg-muted/50">
              <tr>
                <th className="px-6 py-3.5 text-start text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {copy.ledger.columns.name}
                </th>
                <th className="px-6 py-3.5 text-start text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {copy.ledger.columns.trigger}
                </th>
                <th className="px-6 py-3.5 text-start text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {copy.ledger.columns.version}
                </th>
                <th className="px-6 py-3.5 text-start text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {copy.ledger.columns.status}
                </th>
                <th className="px-6 py-3.5 text-start text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {copy.ledger.columns.updatedAt}
                </th>
                <th className="px-6 py-3.5 text-end text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {copy.ledger.columns.actions}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border bg-card">
              {workflows.map((wf) => (
                <tr key={wf.id} className="transition-colors hover:bg-muted/40">
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-foreground">{wf.name}</span>
                      {wf.category_tag && (
                        <span className="rounded-md bg-[#F9F8F6] px-2 py-0.5 text-[10px] font-medium text-[#1C3B2B] border border-[#E5E2DC]">
                          {wf.category_tag}
                        </span>
                      )}
                    </div>
                    {wf.description && (
                      <div className="mt-0.5 text-xs text-muted-foreground line-clamp-1">
                        {wf.description}
                      </div>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-6 py-4 font-mono text-xs text-foreground" dir="ltr">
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
                          {copy.ledger.active}
                        </>
                      ) : (
                        <>
                          <XCircle className="h-3 w-3" />
                          {copy.ledger.inactive}
                        </>
                      )}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-6 py-4 text-xs text-muted-foreground" dir="ltr">
                    {wf.updated_at}
                  </td>
                  <td className="whitespace-nowrap px-6 py-4 text-end text-xs font-medium">
                    <div className="flex items-center justify-end gap-3">
                      <button
                        type="button"
                        disabled={togglingId === wf.id}
                        onClick={() => handleToggleActive(wf)}
                        className="flex items-center gap-1 text-slate-600 hover:text-foreground disabled:opacity-50 cursor-pointer"
                        title={copy.ledger.toggle}
                      >
                        <Power className="h-3.5 w-3.5" />
                        <span>{wf.is_active ? copy.ledger.inactive : copy.ledger.active}</span>
                      </button>
                      <Link
                        href={WORKFLOW_ADMIN_ROUTES.editor(wf.id)}
                        className="flex items-center gap-1 text-[#1C3B2B] hover:underline"
                      >
                        <Edit className="h-3.5 w-3.5" />
                        {copy.ledger.edit}
                      </Link>
                      <Link
                        href={WORKFLOW_ADMIN_ROUTES.executions({ workflowId: wf.id })}
                        className="flex items-center gap-1 text-muted-foreground hover:underline"
                      >
                        <Activity className="h-3.5 w-3.5" />
                        {copy.ledger.viewExecutions}
                      </Link>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget({ id: wf.id, name: wf.name })}
                        className="flex items-center gap-1 text-rose-600 hover:text-rose-700 hover:underline cursor-pointer"
                        title={copy.ledger.delete}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>{copy.ledger.delete}</span>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <CreateWorkflowDialog
        open={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        triggers={triggers}
        onCreated={handleCreated}
      />

      <DeleteWorkflowDialog
        workflow={deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onDeleted={handleDeleted}
      />

      <JsonAstModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        currentAst={defaultAst}
        onImport={handleImportSubmit}
      />
    </div>
  );
}
