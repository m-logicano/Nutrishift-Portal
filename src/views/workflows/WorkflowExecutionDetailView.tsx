'use client';

import React from 'react';
import Link from 'next/link';
import { WORKFLOW_ADMIN_ROUTES } from '@/config/workflows';
import { WorkflowStepLogEntity } from '@/modules/workflows/domain/types';
import { WorkflowInstanceSummary } from '@/modules/workflows/domain/contracts/workflow-engine.contract';
import { WORKFLOWS_COPY_AR } from '@/copy/workflows.ar';
import { WORKFLOWS_COPY_EN } from '@/copy/workflows.en';
import { useSafeLocale } from '@/lib/i18n/LocaleContext';
import {
  CheckCircle2,
  XCircle,
  Clock,
  ArrowLeft,
  Layers,
} from 'lucide-react';

interface WorkflowExecutionDetailViewProps {
  instance: WorkflowInstanceSummary;
  stepLogs: WorkflowStepLogEntity[];
}

export function WorkflowExecutionDetailView({
  instance,
  stepLogs,
}: WorkflowExecutionDetailViewProps) {
  const { locale } = useSafeLocale();
  const copy = locale === 'en' ? WORKFLOWS_COPY_EN : WORKFLOWS_COPY_AR;

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Back button */}
      <div className="mb-6 flex flex-wrap items-center gap-4">
        <Link
          href={WORKFLOW_ADMIN_ROUTES.executions({ workflowId: instance.workflowId })}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          {copy.executions.title}
        </Link>
        <Link
          href={WORKFLOW_ADMIN_ROUTES.ledger}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
        >
          {copy.executions.backToWorkflows}
        </Link>
      </div>

      {/* Instance Summary Header Card */}
      <div className="overflow-hidden rounded-xl border bg-card p-6 shadow-sm">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs text-muted-foreground">{instance.id}</span>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                  instance.status === 'COMPLETED'
                    ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                    : instance.status === 'SUSPENDED'
                      ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400'
                      : instance.status === 'FAILED'
                        ? 'bg-destructive/10 text-destructive'
                        : 'bg-primary/10 text-primary'
                }`}
              >
                {instance.status}
              </span>
            </div>
            <h1 className="mt-2 text-xl font-bold text-foreground">
              Trigger: <span className="font-mono text-primary">{instance.triggerEvent}</span>
            </h1>
          </div>

          <div className="text-right text-xs text-muted-foreground">
            <div>Started: {instance.startedAt}</div>
            {instance.completedAt && <div>Completed: {instance.completedAt}</div>}
          </div>
        </div>

        {instance.errorMessage && (
          <div className="mt-4 rounded-lg border border-destructive/20 bg-destructive/10 p-3 text-xs text-destructive">
            <span className="font-bold">Execution Error: </span>
            {instance.errorMessage}
          </div>
        )}
      </div>

      {/* Step Trace Timeline */}
      <div className="mt-8">
        <h2 className="flex items-center gap-2 text-base font-semibold text-foreground">
          <Layers className="h-4 w-4 text-primary" />
          {copy.executions.stepTraceTitle} ({stepLogs.length})
        </h2>

        {stepLogs.length === 0 ? (
          <div className="mt-4 rounded-xl border bg-card p-8 text-center text-xs text-muted-foreground">
            {copy.executions.noSteps}
          </div>
        ) : (
          <div className="mt-4 space-y-4">
            {stepLogs.map((step, idx) => (
              <div
                key={step.id}
                className="overflow-hidden rounded-xl border bg-card p-5 shadow-sm transition-all"
              >
                <div className="flex items-center justify-between border-b pb-3">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-muted font-mono text-[10px] font-bold text-muted-foreground">
                      {idx + 1}
                    </span>
                    <span className="font-mono text-sm font-semibold text-foreground">
                      {step.node_id}
                    </span>
                    <span className="rounded bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground uppercase">
                      {step.node_type}
                    </span>
                    {step.action_id && (
                      <span className="font-mono text-xs text-primary">({step.action_id})</span>
                    )}
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="flex items-center gap-1 text-xs text-muted-foreground">
                      <Clock className="h-3 w-3" />
                      {step.duration_ms}ms
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                        step.status === 'COMPLETED'
                          ? 'bg-emerald-500/10 text-emerald-600'
                          : step.status === 'FAILED'
                            ? 'bg-destructive/10 text-destructive'
                            : 'bg-amber-500/10 text-amber-600'
                      }`}
                    >
                      {step.status === 'COMPLETED' ? (
                        <CheckCircle2 className="h-3 w-3" />
                      ) : (
                        <XCircle className="h-3 w-3" />
                      )}
                      {step.status}
                    </span>
                  </div>
                </div>

                {/* Payloads Grid */}
                <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {step.input_data && (
                    <div>
                      <div className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                        {copy.executions.inputData}
                      </div>
                      <pre className="mt-1 max-h-40 overflow-auto rounded bg-muted/50 p-2.5 font-mono text-[11px] text-foreground">
                        {JSON.stringify(step.input_data, null, 2)}
                      </pre>
                    </div>
                  )}

                  {step.output_data && (
                    <div>
                      <div className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                        {copy.executions.outputData}
                      </div>
                      <pre className="mt-1 max-h-40 overflow-auto rounded bg-muted/50 p-2.5 font-mono text-[11px] text-foreground">
                        {JSON.stringify(step.output_data, null, 2)}
                      </pre>
                    </div>
                  )}
                </div>

                {step.error_details && (
                  <div className="mt-3 rounded border border-destructive/20 bg-destructive/10 p-2.5 text-xs text-destructive">
                    <span className="font-bold">Error: </span>
                    {step.error_details}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
