'use client';

import React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Activity, ArrowLeft, ExternalLink } from 'lucide-react';
import {
  WORKFLOW_ADMIN_ROUTES,
  WORKFLOW_STATUS_LIST,
  type WorkflowStatus,
} from '@/config/workflows';
import { WORKFLOWS_COPY_AR } from '@/copy/workflows.ar';
import { WORKFLOWS_COPY_EN } from '@/copy/workflows.en';
import { useSafeLocale } from '@/lib/i18n/LocaleContext';
import type { WorkflowInstanceListRow } from '@/modules/workflows/infrastructure/repos/workflow-instance.repo';

interface WorkflowExecutionsLedgerViewProps {
  readonly instances: readonly WorkflowInstanceListRow[];
  readonly workflows: readonly { readonly id: string; readonly name: string }[];
  readonly selectedWorkflowId: string;
  readonly selectedStatus: string;
}

function statusBadgeClass(status: WorkflowStatus): string {
  switch (status) {
    case 'COMPLETED':
      return 'bg-emerald-500/10 text-emerald-700';
    case 'SUSPENDED':
      return 'bg-amber-500/10 text-amber-700';
    case 'FAILED':
      return 'bg-rose-500/10 text-rose-700';
    case 'CANCELLED':
      return 'bg-slate-200 text-slate-700';
    default:
      return 'bg-[#1C3B2B]/10 text-[#1C3B2B]';
  }
}

export function WorkflowExecutionsLedgerView({
  instances,
  workflows,
  selectedWorkflowId,
  selectedStatus,
}: WorkflowExecutionsLedgerViewProps): React.ReactElement {
  const router = useRouter();
  const { locale } = useSafeLocale();
  const uiLocale: 'ar' | 'en' = locale === 'en' ? 'en' : 'ar';
  const copy = uiLocale === 'en' ? WORKFLOWS_COPY_EN : WORKFLOWS_COPY_AR;

  const applyFilters = (nextWorkflowId: string, nextStatus: string) => {
    router.push(
      WORKFLOW_ADMIN_ROUTES.executions({
        workflowId: nextWorkflowId || undefined,
        status: (nextStatus || undefined) as WorkflowStatus | undefined,
      })
    );
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-4">
        <Link
          href={WORKFLOW_ADMIN_ROUTES.ledger}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>{copy.executions.backToWorkflows}</span>
        </Link>
      </div>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            {copy.executions.title}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">{copy.executions.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={selectedWorkflowId}
            onChange={(e) => applyFilters(e.target.value, selectedStatus)}
            aria-label={copy.executions.workflowColumn}
            className="rounded-lg border bg-white px-3 py-2 text-xs font-medium text-slate-800 shadow-sm focus:border-[#1C3B2B] focus:outline-none"
          >
            <option value="">{copy.executions.allWorkflowsFilter}</option>
            {workflows.map((wf) => (
              <option key={wf.id} value={wf.id}>
                {wf.name}
              </option>
            ))}
          </select>

          <select
            value={selectedStatus}
            onChange={(e) => applyFilters(selectedWorkflowId, e.target.value)}
            aria-label={copy.executions.status}
            className="rounded-lg border bg-white px-3 py-2 text-xs font-medium text-slate-800 shadow-sm focus:border-[#1C3B2B] focus:outline-none"
          >
            <option value="">{copy.executions.allStatusesFilter}</option>
            {WORKFLOW_STATUS_LIST.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="mt-6 overflow-x-auto rounded-xl border bg-card shadow-sm">
        {instances.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-12 text-center">
            <div className="rounded-full bg-muted p-3">
              <Activity className="h-6 w-6 text-muted-foreground" />
            </div>
            <h3 className="mt-4 text-sm font-semibold text-foreground">
              {copy.executions.emptyTitle}
            </h3>
            <p className="mt-1 text-sm text-muted-foreground">
              {copy.executions.emptySubtitle}
            </p>
          </div>
        ) : (
          <table className="min-w-full divide-y divide-border">
            <thead className="bg-muted/50">
              <tr>
                <th className="px-5 py-3 text-start text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {copy.executions.runId}
                </th>
                <th className="px-5 py-3 text-start text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {copy.executions.workflowColumn}
                </th>
                <th className="px-5 py-3 text-start text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {copy.executions.trigger}
                </th>
                <th className="px-5 py-3 text-start text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {copy.executions.status}
                </th>
                <th className="px-5 py-3 text-start text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {copy.executions.startedAt}
                </th>
                <th className="px-5 py-3 text-start text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {copy.executions.completedAt}
                </th>
                <th className="px-5 py-3 text-end text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {copy.executions.actionsColumn}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border bg-card">
              {instances.map((inst) => (
                <tr key={inst.id} className="transition-colors hover:bg-muted/40">
                  <td className="whitespace-nowrap px-5 py-3.5 font-mono text-xs text-muted-foreground" dir="ltr">
                    {inst.id}
                  </td>
                  <td className="whitespace-nowrap px-5 py-3.5 text-xs font-medium text-foreground">
                    {inst.workflow_name || copy.executions.deletedWorkflowFallback}
                  </td>
                  <td className="whitespace-nowrap px-5 py-3.5 font-mono text-xs text-foreground" dir="ltr">
                    {inst.trigger_event}
                  </td>
                  <td className="whitespace-nowrap px-5 py-3.5">
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${statusBadgeClass(
                        inst.status
                      )}`}
                    >
                      {inst.status}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-5 py-3.5 text-xs text-muted-foreground" dir="ltr">
                    {inst.started_at}
                  </td>
                  <td className="whitespace-nowrap px-5 py-3.5 text-xs text-muted-foreground" dir="ltr">
                    {inst.completed_at ?? '—'}
                  </td>
                  <td className="whitespace-nowrap px-5 py-3.5 text-end text-xs font-medium">
                    <Link
                      href={WORKFLOW_ADMIN_ROUTES.executionDetail(inst.id)}
                      className="inline-flex items-center gap-1 text-[#1C3B2B] hover:underline"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      <span>{copy.executions.viewDetails}</span>
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
