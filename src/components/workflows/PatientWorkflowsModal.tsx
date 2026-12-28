'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import Link from 'next/link';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  ExternalLink,
  GitBranch,
  Loader2,
  RefreshCw,
  RotateCcw,
  X,
  XCircle,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import type { AdminUiLocale } from '@/config/locale';
import { WORKFLOW_API_ROUTES, type WorkflowStatus } from '@/config/workflows';
import { APPOINTMENTS_COPY } from '@/copy/appointments';
import { retryPatientWorkflowAction } from '@/actions/workflows';
import { AppointmentPatientTrigger } from '@/components/admin/appointments/AppointmentPatientTrigger';
import type {
  PatientWorkflowInstanceDTO,
  WorkflowStepTraceDTO,
} from '@/lib/workflows/patient-workflows.service';

export interface PatientWorkflowsModalTarget {
  readonly appointmentId: string;
  readonly patientId: string;
  readonly patientName: string;
}

export interface PatientWorkflowsModalProps {
  readonly target: PatientWorkflowsModalTarget;
  readonly isOpen: boolean;
  readonly onClose: () => void;
  readonly locale?: AdminUiLocale;
  readonly canOpenStudio?: boolean;
  readonly onRetried?: () => void;
}

const STATUS_BADGE_CLASSES: Readonly<Record<WorkflowStatus, string>> = {
  COMPLETED: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  FAILED: 'bg-rose-50 text-rose-800 border-rose-200',
  RUNNING: 'bg-sky-50 text-sky-800 border-sky-200',
  PENDING: 'bg-amber-50 text-amber-800 border-amber-200',
  SUSPENDED: 'bg-violet-50 text-violet-800 border-violet-200',
  CANCELLED: 'bg-slate-100 text-slate-600 border-slate-200',
};

function StatusIcon({ status }: { readonly status: WorkflowStatus }) {
  if (status === 'COMPLETED') return <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />;
  if (status === 'FAILED') return <XCircle className="w-3.5 h-3.5 text-rose-600" />;
  if (status === 'RUNNING') return <Loader2 className="w-3.5 h-3.5 text-sky-600 animate-spin" />;
  return <Clock className="w-3.5 h-3.5 text-amber-600" />;
}

/**
 * Light-clinical modal displaying tenant-scoped workflow runs for a patient/appointment.
 * Uses HTTP GET route handlers (Rule 15) for reads and a Server Action strictly for retry mutations.
 */
export function PatientWorkflowsModal({
  target,
  isOpen,
  onClose,
  locale = 'ar',
  canOpenStudio = false,
  onRetried,
}: PatientWorkflowsModalProps) {
  const isAr = locale === 'ar';
  const dir = isAr ? 'rtl' : 'ltr';
  const copy = (isAr ? APPOINTMENTS_COPY.ar : APPOINTMENTS_COPY.en).patientWorkflowsModal;

  const [scope, setScope] = useState<'appointment' | 'patient'>('appointment');
  const [instances, setInstances] = useState<PatientWorkflowInstanceDTO[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [stepsById, setStepsById] = useState<Record<string, WorkflowStepTraceDTO[]>>({});
  const [stepsLoadingId, setStepsLoadingId] = useState<string | null>(null);
  const [stepsErrorId, setStepsErrorId] = useState<string | null>(null);

  const [retryingId, setRetryingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const controller = new AbortController();

    async function load() {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(WORKFLOW_API_ROUTES.instances({ patientId: target.patientId }), {
          signal: controller.signal,
        });
        if (!res.ok) {
          throw new Error(copy.loadError);
        }
        const data = (await res.json()) as { instances?: PatientWorkflowInstanceDTO[] };
        setInstances(Array.isArray(data.instances) ? data.instances : []);
      } catch (err) {
        if (controller.signal.aborted) return;
        setError(err instanceof Error ? err.message : copy.loadError);
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    void load();
    return () => controller.abort();
  }, [isOpen, target.patientId, reloadKey, copy.loadError]);

  const filteredInstances = useMemo(() => {
    if (scope === 'patient') return instances;
    return instances.filter((inst) => inst.appointmentId === target.appointmentId);
  }, [instances, scope, target.appointmentId]);

  const toggleSteps = useCallback(
    async (instanceId: string) => {
      if (expandedId === instanceId) {
        setExpandedId(null);
        return;
      }
      setExpandedId(instanceId);
      if (stepsById[instanceId]) return;

      setStepsLoadingId(instanceId);
      setStepsErrorId(null);
      try {
        const res = await fetch(WORKFLOW_API_ROUTES.instanceSteps(instanceId));
        if (!res.ok) throw new Error(copy.stepsError);
        const data = (await res.json()) as { steps?: WorkflowStepTraceDTO[] };
        setStepsById((prev) => ({
          ...prev,
          [instanceId]: Array.isArray(data.steps) ? data.steps : [],
        }));
      } catch {
        setStepsErrorId(instanceId);
      } finally {
        setStepsLoadingId(null);
      }
    },
    [expandedId, stepsById, copy.stepsError]
  );

  const handleRetry = useCallback(
    async (instanceId: string) => {
      setRetryingId(instanceId);
      setNotice(null);
      const res = await retryPatientWorkflowAction(instanceId);
      setRetryingId(null);
      if (res.success) {
        setNotice({ kind: 'ok', text: copy.retrySuccess });
        setReloadKey((k) => k + 1);
        onRetried?.();
      } else {
        setNotice({ kind: 'err', text: res.error || copy.retryError });
      }
    },
    [copy.retrySuccess, copy.retryError, onRetried]
  );

  return (
    <Dialog.Root open={isOpen} onOpenChange={(open) => (!open ? onClose() : undefined)}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[2px]" />
        <Dialog.Content
          dir={dir}
          className="fixed left-1/2 top-1/2 z-50 w-[95vw] max-w-2xl max-h-[85vh] -translate-x-1/2 -translate-y-1/2 flex flex-col overflow-hidden rounded-[24px] bg-white shadow-2xl ring-1 ring-[#C59B48]/25 focus:outline-none"
        >
          {/* Header */}
          <div className="bg-gradient-to-l from-[#163022] via-[#1C3B2B] to-[#27503B] px-6 py-4 text-white border-b-2 border-[#C59B48]/60 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-[#C59B48]/20 border border-[#C59B48]/40 flex items-center justify-center shrink-0">
                <GitBranch className="w-5 h-5 text-[#E7C67A]" />
              </div>
              <div className="min-w-0">
                <Dialog.Title className="text-base font-extrabold truncate">
                  {copy.title}
                </Dialog.Title>
                <Dialog.Description className="text-xs text-emerald-100/90 truncate flex items-center gap-1.5">
                  <AppointmentPatientTrigger
                    patientId={target.patientId}
                    patientName={target.patientName}
                    locale={locale}
                    className="text-emerald-100 hover:text-[#E7C67A] font-semibold"
                  />
                  <span>·</span>
                  <span className="font-mono">{target.appointmentId}</span>
                </Dialog.Description>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={copy.close}
              className="rounded-lg p-1.5 text-emerald-100 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Controls Bar */}
          <div className="px-6 py-3 bg-[#F9F8F6] border-b border-slate-200/80 flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex rounded-xl bg-white p-1 border border-slate-200/90 shadow-2xs">
              <button
                type="button"
                onClick={() => setScope('appointment')}
                className={cn(
                  'px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer',
                  scope === 'appointment'
                    ? 'bg-[#1C3B2B] text-white'
                    : 'text-slate-600 hover:text-[#1C3B2B]'
                )}
              >
                {copy.thisAppointment}
              </button>
              <button
                type="button"
                onClick={() => setScope('patient')}
                className={cn(
                  'px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer',
                  scope === 'patient'
                    ? 'bg-[#1C3B2B] text-white'
                    : 'text-slate-600 hover:text-[#1C3B2B]'
                )}
              >
                {copy.allPatientRuns}
              </button>
            </div>

            <button
              type="button"
              onClick={() => setReloadKey((k) => k + 1)}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-[#1C3B2B] hover:bg-emerald-50/50 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={cn('w-3.5 h-3.5', loading && 'animate-spin')} />
              <span>{copy.refresh}</span>
            </button>
          </div>

          {/* Body */}
          <div className="flex-1 overflow-y-auto px-6 py-4 space-y-3">
            {notice && (
              <div
                className={cn(
                  'rounded-xl border px-3.5 py-2.5 text-xs font-semibold flex items-center gap-2',
                  notice.kind === 'ok'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : 'bg-rose-50 border-rose-200 text-rose-800'
                )}
              >
                {notice.kind === 'ok' ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0" />
                )}
                <span>{notice.text}</span>
              </div>
            )}

            {loading ? (
              <div className="py-12 flex flex-col items-center justify-center gap-2 text-slate-500 text-xs font-medium">
                <Loader2 className="w-5 h-5 animate-spin text-[#1C3B2B]" />
                <span>{copy.loading}</span>
              </div>
            ) : error ? (
              <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            ) : filteredInstances.length === 0 ? (
              <div className="py-12 text-center space-y-2">
                <GitBranch className="w-8 h-8 text-slate-300 mx-auto" />
                <p className="text-sm font-semibold text-slate-600">
                  {scope === 'appointment' ? copy.emptyAppointment : copy.emptyPatient}
                </p>
              </div>
            ) : (
              filteredInstances.map((inst) => {
                const isExpanded = expandedId === inst.id;
                const steps = stepsById[inst.id];
                return (
                  <div
                    key={inst.id}
                    className="rounded-2xl border border-slate-200 bg-[#F9F8F6]/60 overflow-hidden"
                  >
                    <div className="p-4 flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1 min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold text-[#1C3B2B] truncate">
                            {inst.workflowName}
                          </span>
                          <span
                            className={cn(
                              'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-bold',
                              STATUS_BADGE_CLASSES[inst.status]
                            )}
                          >
                            <StatusIcon status={inst.status} />
                            <span>{copy.statuses[inst.status]}</span>
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 font-mono">
                          <span>{inst.triggerEvent}</span>
                          <span>{inst.startedAt}</span>
                          {inst.durationMs !== null && (
                            <span>{copy.durationMs(inst.durationMs)}</span>
                          )}
                        </div>
                        {inst.errorMessage && (
                          <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-2.5 py-1.5 mt-1.5">
                            {inst.errorMessage}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {inst.status === 'FAILED' && (
                          <button
                            type="button"
                            disabled={retryingId === inst.id}
                            onClick={() => handleRetry(inst.id)}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#C59B48] hover:bg-[#b58b3a] text-[#12251B] px-2.5 py-1.5 text-[11px] font-bold cursor-pointer disabled:opacity-50"
                          >
                            <RotateCcw
                              className={cn('w-3 h-3', retryingId === inst.id && 'animate-spin')}
                            />
                            <span>{retryingId === inst.id ? copy.retrying : copy.retry}</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => toggleSteps(inst.id)}
                          className="inline-flex items-center gap-1 rounded-lg bg-white border border-slate-200 px-2.5 py-1.5 text-[11px] font-semibold text-[#1C3B2B] hover:bg-slate-50 cursor-pointer"
                        >
                          <span>{isExpanded ? copy.hideSteps : copy.viewSteps}</span>
                          {isExpanded ? (
                            <ChevronUp className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5" />
                          )}
                        </button>
                        {canOpenStudio && (
                          <Link
                            href={`/admin/workflows/executions/${inst.id}`}
                            className="inline-flex items-center gap-1 rounded-lg bg-white border border-slate-200 p-1.5 text-slate-500 hover:text-[#1C3B2B]"
                            title={copy.openInStudio}
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </Link>
                        )}
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="border-t border-slate-200/80 bg-white px-4 py-3 space-y-2">
                        {stepsLoadingId === inst.id ? (
                          <div className="text-xs text-slate-500 flex items-center gap-2 py-2">
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            <span>{copy.loadingSteps}</span>
                          </div>
                        ) : stepsErrorId === inst.id ? (
                          <p className="text-xs text-rose-600">{copy.stepsError}</p>
                        ) : !steps || steps.length === 0 ? (
                          <p className="text-xs text-slate-500">{copy.noSteps}</p>
                        ) : (
                          steps.map((step) => (
                            <div
                              key={step.id}
                              className="rounded-xl border border-slate-200/80 bg-[#F9F8F6]/50 p-2.5 text-[11px] space-y-1.5"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-bold text-[#1C3B2B] font-mono">
                                  [{step.nodeType}] {step.actionId || step.nodeId}
                                </span>
                                <span className="text-slate-500 font-mono">
                                  {step.status} · {copy.durationMs(step.durationMs)}
                                </span>
                              </div>
                              {step.errorDetails && (
                                <p className="text-rose-700 font-medium">
                                  {copy.errorLabel}: {step.errorDetails}
                                </p>
                              )}
                              {step.outputData && (
                                <pre
                                  dir="ltr"
                                  className="rounded-lg bg-slate-900/5 p-2 text-[10px] font-mono text-slate-700 overflow-x-auto"
                                >
                                  {JSON.stringify(step.outputData, null, 2)}
                                </pre>
                              )}
                            </div>
                          ))
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
