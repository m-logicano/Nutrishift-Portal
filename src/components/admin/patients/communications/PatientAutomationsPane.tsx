'use client';

import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  GitFork,
  Loader2,
  Play,
} from 'lucide-react';
import { triggerPatientManualWorkflowAction } from '@/actions/patient-communications';
import { Button } from '@/components/ui/button';
import { WORKFLOW_API_ROUTES } from '@/config/workflows';
import { getResourcesCopy } from '@/copy/resources';
import type { ManualWorkflowOptionDTO } from '@/lib/communications/patient-communications.service';
import type {
  PatientWorkflowInstanceDTO,
  WorkflowStepTraceDTO,
} from '@/lib/workflows/patient-workflows.service';

export interface PatientAutomationsPaneProps {
  readonly patientId: string;
  readonly patientName: string;
  readonly manualWorkflows: readonly ManualWorkflowOptionDTO[];
  readonly workflowRuns: readonly PatientWorkflowInstanceDTO[];
  readonly canTriggerWorkflows: boolean;
  readonly highlightedInstanceId?: string | null;
  readonly onWorkflowTriggered: () => void;
  readonly locale?: 'ar' | 'en';
}

function getRunBadgeClass(status: string): string {
  switch (status) {
    case 'COMPLETED':
      return 'bg-emerald-50 text-emerald-800 border-emerald-200';
    case 'FAILED':
    case 'CANCELLED':
      return 'bg-rose-50 text-rose-800 border-rose-200';
    case 'SUSPENDED':
      return 'bg-amber-50 text-amber-800 border-amber-200';
    default:
      return 'bg-sky-50 text-sky-800 border-sky-200';
  }
}

export function PatientAutomationsPane({
  patientId,
  patientName,
  manualWorkflows,
  workflowRuns,
  canTriggerWorkflows,
  highlightedInstanceId,
  onWorkflowTriggered,
  locale = 'ar',
}: PatientAutomationsPaneProps): React.ReactElement {
  const copy = getResourcesCopy(locale);
  const [confirmWorkflow, setConfirmWorkflow] = useState<ManualWorkflowOptionDTO | null>(null);
  const [isTriggering, setIsTriggering] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [expandedInstanceId, setExpandedInstanceId] = useState<string | null>(
    highlightedInstanceId ?? null
  );
  const [tracesByInstance, setTracesByInstance] = useState<Record<string, WorkflowStepTraceDTO[]>>({});
  const [traceError, setTraceError] = useState<string | null>(null);
  const [loadingTraceId, setLoadingTraceId] = useState<string | null>(null);

  const handleToggleTrace = async (instanceId: string): Promise<void> => {
    if (expandedInstanceId === instanceId) {
      setExpandedInstanceId(null);
      return;
    }
    setExpandedInstanceId(instanceId);
    if (tracesByInstance[instanceId]) return;

    setLoadingTraceId(instanceId);
    setTraceError(null);
    try {
      const res = await fetch(WORKFLOW_API_ROUTES.instanceSteps(instanceId), { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as { steps?: WorkflowStepTraceDTO[] };
      setTracesByInstance((prev) => ({ ...prev, [instanceId]: data.steps ?? [] }));
    } catch (err) {
      setTraceError(`${copy.patientComms.automations.traceError} ${(err as Error).message}`);
    } finally {
      setLoadingTraceId(null);
    }
  };

  const handleConfirmRun = async (): Promise<void> => {
    if (!confirmWorkflow) return;
    setIsTriggering(true);
    setFeedback(null);

    const nonce =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

    const res = await triggerPatientManualWorkflowAction({
      patientId,
      workflowId: confirmWorkflow.id,
      idempotencyNonce: nonce,
      locale,
    });

    setIsTriggering(false);
    setConfirmWorkflow(null);

    if (!res.ok) {
      setFeedback({ kind: 'err', text: `${copy.patientComms.automations.runFailed} ${res.error}` });
      return;
    }

    setFeedback({ kind: 'ok', text: copy.patientComms.automations.runSuccess });
    onWorkflowTriggered();
    setTimeout(() => setFeedback(null), 3500);
  };

  return (
    <aside className="rounded-2xl border border-slate-200/90 bg-white shadow-2xs flex flex-col overflow-hidden">
      <div className="flex items-center gap-2 border-b border-slate-200 bg-[#F9F8F6] px-4 py-3">
        <GitFork className="h-4 w-4 text-purple-600" />
        <h3 className="text-xs font-extrabold text-[#1C3B2B]">
          {copy.patientComms.automations.title}
        </h3>
      </div>

      <div className="p-4 space-y-4 overflow-y-auto max-h-[640px]">
        {feedback && (
          <div
            className={`rounded-xl border px-3 py-2 text-xs font-semibold ${
              feedback.kind === 'ok'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-rose-200 bg-rose-50 text-rose-800'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {/* Manual Workflows Section */}
        <section className="space-y-2">
          <h4 className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
            {copy.patientComms.automations.manualSectionTitle}
          </h4>
          {!canTriggerWorkflows && (
            <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-2">
              {copy.patientComms.automations.noTriggerPermission}
            </p>
          )}
          {manualWorkflows.length === 0 ? (
            <p className="text-[11px] text-slate-500 rounded-xl border border-dashed border-slate-200 p-3">
              {copy.patientComms.automations.manualEmpty}
            </p>
          ) : (
            <div className="space-y-2">
              {manualWorkflows.map((wf) => (
                <div
                  key={wf.id}
                  className="rounded-xl border border-slate-200 bg-[#F9F8F6]/60 p-3 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900">{wf.name}</div>
                      {wf.description && (
                        <p className="text-[11px] text-slate-500 line-clamp-2">{wf.description}</p>
                      )}
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      disabled={!canTriggerWorkflows || isTriggering}
                      onClick={() => setConfirmWorkflow(wf)}
                      className="h-7 shrink-0 bg-[#1C3B2B] text-white hover:bg-[#12251B] text-[11px] font-bold"
                    >
                      <Play className="h-3 w-3 me-1 text-[#E7C67A]" />
                      {copy.patientComms.automations.runBtn}
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Recent Runs */}
        <section className="space-y-2 pt-2 border-t border-slate-100">
          <h4 className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
            {copy.patientComms.automations.recentRunsTitle}
          </h4>

          {workflowRuns.length === 0 ? (
            <p className="text-[11px] text-slate-500">{copy.patientComms.automations.noRuns}</p>
          ) : (
            <div className="space-y-2">
              {workflowRuns.map((run) => {
                const isExpanded = expandedInstanceId === run.id;
                const steps = tracesByInstance[run.id] ?? [];
                return (
                  <div
                    key={run.id}
                    className={`rounded-xl border bg-white overflow-hidden ${
                      highlightedInstanceId === run.id
                        ? 'border-purple-400 ring-1 ring-purple-200'
                        : 'border-slate-200'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => void handleToggleTrace(run.id)}
                      className="flex w-full items-center justify-between gap-2 p-2.5 text-start hover:bg-[#F9F8F6] cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-xs font-bold text-slate-900">
                          {run.workflowName}
                        </div>
                        <div className="text-[10px] font-mono text-slate-500">{run.startedAt}</div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${getRunBadgeClass(run.status)}`}>
                          {run.status}
                        </span>
                        {isExpanded ? (
                          <ChevronUp className="h-3.5 w-3.5 text-slate-400" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
                        )}
                      </div>
                    </button>

                    {isExpanded && (
                      <div className="border-t border-slate-100 bg-[#F9F8F6]/70 p-2.5 space-y-1.5">
                        {loadingTraceId === run.id ? (
                          <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                            <Loader2 className="h-3 w-3 animate-spin" />
                            <span>{copy.patientComms.automations.loadingTrace}</span>
                          </div>
                        ) : traceError ? (
                          <p className="text-[11px] text-rose-700">{traceError}</p>
                        ) : (
                          steps.map((step) => (
                            <div
                              key={step.id}
                              className="flex items-center justify-between gap-2 rounded-lg bg-white border border-slate-200 px-2 py-1 text-[10px]"
                            >
                              <div className="min-w-0">
                                <span className="font-bold text-slate-800">{step.nodeType}</span>
                                {step.actionId && (
                                  <span className="ms-1 font-mono text-slate-500">{step.actionId}</span>
                                )}
                              </div>
                              <span className={`rounded px-1 py-0.5 font-bold ${getRunBadgeClass(step.status)}`}>
                                {step.status}
                              </span>
                            </div>
                          ))
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {confirmWorkflow && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/35 p-4">
          <div
            dir={locale === 'en' ? 'ltr' : 'rtl'}
            className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl border border-[#C59B48]/40 space-y-3"
          >
            <h4 className="text-sm font-extrabold text-[#1C3B2B]">
              {copy.patientComms.automations.confirmTitle}
            </h4>
            <p className="text-xs text-slate-700">
              {copy.patientComms.automations.confirmDesc(confirmWorkflow.name, patientName)}
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" size="sm" onClick={() => setConfirmWorkflow(null)}>
                {copy.library.cancelBtn}
              </Button>
              <Button
                size="sm"
                disabled={isTriggering}
                onClick={() => void handleConfirmRun()}
                className="bg-[#1C3B2B] text-white hover:bg-[#12251B]"
              >
                {isTriggering && <Loader2 className="h-3.5 w-3.5 me-1.5 animate-spin" />}
                {copy.patientComms.automations.confirmRunBtn}
              </Button>
            </div>
          </div>
        </div>
      )}
    </aside>
  );
}
