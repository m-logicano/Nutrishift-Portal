'use client';

import React, { useEffect, useState, useTransition } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import {
  AlertTriangle,
  ArrowRightLeft,
  CheckCircle2,
  GitMerge,
  Loader2,
  Mail,
  Phone,
  Search,
  ShieldAlert,
  UserCheck,
  X,
} from 'lucide-react';
import type { AdminUiLocale } from '@/config/locale';
import { PATIENT_PROFILE_CONFIG } from '@/config/patient-profile';
import { getPatientMergeCopy } from '@/copy/patient-merge';
import { Button } from '@/components/ui/button';
import {
  PatientSearchCombobox,
  type SelectedPatient,
} from '@/components/admin/PatientSearchCombobox';
import type {
  AccountMergeExecutionResult,
  AccountMergeMode,
  AccountMergePreflight,
  MergeEntitySnapshot,
  MergeFieldChoice,
} from '@/modules/patients/domain/patient-merge.types';
import { executeAccountMergeAction } from '@/modules/patients/application/merge-patients.actions';
import type { OrphanLeadSearchItem } from '@/app/api/admin/patients/leads-search/route';

export interface MergePatientAccountDialogProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  /** Pre-selected surviving Primary Patient (e.g., opened from Patient Profile Header) */
  readonly initialTargetPatient?: SelectedPatient | null;
  /** Initial merge scenario */
  readonly initialMode?: AccountMergeMode;
  /** Pre-selected source orphan Lead customer (e.g., opened from Portal Users Directory or Email Conflict) */
  readonly initialSourceLead?: OrphanLeadSearchItem | null;
  /** Pre-selected source duplicate Patient (e.g., opened from Email Conflict) */
  readonly initialSourcePatient?: SelectedPatient | null;
  readonly locale?: AdminUiLocale;
  readonly onMerged?: (result: AccountMergeExecutionResult) => void;
}

function SnapshotCard({
  snapshot,
  title,
  tone,
  copy,
}: {
  readonly snapshot: MergeEntitySnapshot;
  readonly title: string;
  readonly tone: 'primary' | 'source';
  readonly copy: ReturnType<typeof getPatientMergeCopy>;
}) {
  const borderClass =
    tone === 'primary'
      ? 'border-emerald-300 bg-emerald-50/40'
      : 'border-amber-300 bg-amber-50/40';
  const headerClass =
    tone === 'primary' ? 'text-[#1C3B2B]' : 'text-amber-900';

  return (
    <div className={`rounded-2xl border p-3.5 space-y-2.5 text-xs ${borderClass}`}>
      <div className="flex items-center justify-between gap-2">
        <span className={`font-extrabold ${headerClass}`}>{title}</span>
        <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-700">
          {snapshot.id}
        </span>
      </div>
      <div className="font-bold text-sm text-slate-900">{snapshot.displayName}</div>
      <div className="space-y-1 text-[11px] text-slate-700">
        <div className="flex items-center gap-1.5 flex-wrap">
          <Mail className="w-3.5 h-3.5 text-slate-500 shrink-0" />
          <span className="font-mono break-all" dir="ltr">
            {snapshot.email || copy.notRecorded}
          </span>
          {snapshot.isSyntheticEmail && (
            <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 text-[10px] font-bold">
              {copy.syntheticBadge}
            </span>
          )}
          {snapshot.hasPortalUser && (
            <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-900 text-[10px] font-bold">
              {copy.hasPortalLoginBadge}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          <Phone className="w-3.5 h-3.5 text-slate-500 shrink-0" />
          <span className="font-mono" dir="ltr">
            {snapshot.mobile || copy.notRecorded}
          </span>
        </div>
      </div>
      <div className="pt-2 border-t border-slate-200/70 flex flex-wrap gap-1.5 text-[11px]">
        <span className="px-2 py-0.5 rounded bg-white border border-slate-200 font-semibold">
          {copy.appointmentsCount(snapshot.erpnextCounts.appointments)}
        </span>
        <span className="px-2 py-0.5 rounded bg-white border border-slate-200 font-semibold">
          {copy.vitalsCount(snapshot.erpnextCounts.vitals)}
        </span>
        <span className="px-2 py-0.5 rounded bg-white border border-slate-200 font-semibold">
          {copy.invoicesCount(snapshot.erpnextCounts.invoices)}
        </span>
        <span className="px-2 py-0.5 rounded bg-white border border-slate-200 font-semibold">
          {copy.subscriptionsCount(snapshot.erpnextCounts.subscriptions)}
        </span>
        <span className="px-2 py-0.5 rounded bg-white border border-slate-200 font-semibold">
          {copy.filesCount(snapshot.erpnextCounts.files)}
        </span>
        <span className="px-2 py-0.5 rounded bg-white border border-slate-200 font-semibold">
          {copy.localRecordsCount(snapshot.localLinks.total)}
        </span>
      </div>
    </div>
  );
}

/**
 * Light-clinical-theme dialog allowing `admin` and `clinic_manager` to:
 * 1) Absorb an unlinked Google/Portal Lead Customer into an existing Patient chart, OR
 * 2) Merge a duplicate Patient chart into a Primary Patient with preflight counts & audit trail.
 */
export function MergePatientAccountDialog({
  open,
  onOpenChange,
  initialTargetPatient = null,
  initialMode = 'absorb_lead',
  initialSourceLead = null,
  initialSourcePatient = null,
  locale = 'ar',
  onMerged,
}: MergePatientAccountDialogProps): React.ReactElement | null {
  const copy = getPatientMergeCopy(locale);
  const dir = locale === 'en' ? 'ltr' : 'rtl';
  const [isPending, startTransition] = useTransition();

  const [mode, setMode] = useState<AccountMergeMode>(initialMode);
  const [targetPatient, setTargetPatient] = useState<SelectedPatient | null>(initialTargetPatient);
  const [sourcePatient, setSourcePatient] = useState<SelectedPatient | null>(initialSourcePatient);
  const [sourceLead, setSourceLead] = useState<OrphanLeadSearchItem | null>(initialSourceLead);

  const [leadQuery, setLeadQuery] = useState('');
  const [leadOptions, setLeadOptions] = useState<OrphanLeadSearchItem[]>([]);
  const [loadingLeads, setLoadingLeads] = useState(false);

  const [preflight, setPreflight] = useState<AccountMergePreflight | null>(null);
  const [loadingPreflight, setLoadingPreflight] = useState(false);
  const [preflightError, setPreflightError] = useState<string | null>(null);

  const [keepEmailChoice, setKeepEmailChoice] = useState<MergeFieldChoice>('source');
  const [keepPhoneChoice, setKeepPhoneChoice] = useState<MergeFieldChoice>('target');
  const [reason, setReason] = useState('');
  const [confirmText, setConfirmText] = useState('');
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [result, setResult] = useState<AccountMergeExecutionResult | null>(null);

  const resetKey = `${open ? '1' : '0'}:${initialMode}:${initialTargetPatient?.patientId || ''}:${initialSourceLead?.customerId || ''}:${initialSourcePatient?.patientId || ''}`;
  const [prevResetKey, setPrevResetKey] = useState(resetKey);
  if (prevResetKey !== resetKey) {
    setPrevResetKey(resetKey);
    if (open) {
      setMode(initialMode);
      setTargetPatient(initialTargetPatient);
      setSourcePatient(initialSourcePatient);
      setSourceLead(initialSourceLead);
      setLeadQuery(initialSourceLead?.email || '');
      setPreflight(null);
      setPreflightError(null);
      setReason('');
      setConfirmText('');
      setSubmitError(null);
      setResult(null);
    }
  }

  // Fetch unlinked portal leads via HTTP GET when in absorb_lead mode (Rule 15)
  useEffect(() => {
    if (!open || mode !== 'absorb_lead' || sourceLead) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoadingLeads(true);
      try {
        const url = `${PATIENT_PROFILE_CONFIG.api.orphanLeadsSearch}?q=${encodeURIComponent(leadQuery.trim())}`;
        const res = await fetch(url, { cache: 'no-store', signal: controller.signal });
        if (res.ok) {
          const data = (await res.json()) as { leads?: OrphanLeadSearchItem[] };
          setLeadOptions(data.leads || []);
        }
      } catch {
        // Abort or transient error handled silently until user retries
      } finally {
        if (!controller.signal.aborted) setLoadingLeads(false);
      }
    }, 200);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [open, mode, leadQuery, sourceLead]);

  // Load merge preflight via HTTP GET whenever both target and source are selected (Rule 15)
  const targetId = targetPatient?.patientId || '';
  const sourceId =
    mode === 'absorb_lead' ? sourceLead?.customerId || '' : sourcePatient?.patientId || '';
  const hasMergePair = open && Boolean(targetId) && Boolean(sourceId);

  useEffect(() => {
    if (!hasMergePair) return;

    const controller = new AbortController();
    async function loadPreflight() {
      setLoadingPreflight(true);
      setPreflightError(null);
      try {
        const params = new URLSearchParams({
          mode,
          targetPatientId: targetId,
          ...(mode === 'absorb_lead' ? { sourceCustomerId: sourceId } : { sourcePatientId: sourceId }),
        });
        const res = await fetch(
          `${PATIENT_PROFILE_CONFIG.api.mergePreflight}?${params.toString()}`,
          { cache: 'no-store', signal: controller.signal }
        );
        const data = (await res.json()) as AccountMergePreflight & { error?: string };
        if (!res.ok) {
          setPreflight(null);
          setPreflightError(data.error || copy.preflightErrorFallback);
          return;
        }
        setPreflight(data);
        setKeepEmailChoice(data.defaultEmailChoice);
        setKeepPhoneChoice(data.defaultPhoneChoice);
      } catch (err) {
        if (!controller.signal.aborted) {
          setPreflightError(err instanceof Error ? err.message : copy.preflightErrorFallback);
        }
      } finally {
        if (!controller.signal.aborted) setLoadingPreflight(false);
      }
    }

    void loadPreflight();
    return () => controller.abort();
  }, [hasMergePair, mode, targetId, sourceId, copy.preflightErrorFallback]);

  const activePreflight = hasMergePair ? preflight : null;
  const activePreflightError = hasMergePair ? preflightError : null;
  const isFetchingPreflight = hasMergePair && loadingPreflight;

  const canSubmit =
    Boolean(activePreflight) &&
    activePreflight!.blockers.length === 0 &&
    confirmText.trim().toUpperCase() === copy.confirmKeyword &&
    !isPending;

  const handleExecute = () => {
    if (!activePreflight || !canSubmit) return;
    setSubmitError(null);
    startTransition(async () => {
      const payload =
        mode === 'absorb_lead'
          ? {
              mode: 'absorb_lead' as const,
              targetPatientId: activePreflight.target.id,
              sourceCustomerId: activePreflight.source.id,
              keepEmailChoice,
              expectedTargetModified: activePreflight.target.modified ?? undefined,
              reason: reason.trim() || undefined,
            }
          : {
              mode: 'merge_patients' as const,
              targetPatientId: activePreflight.target.id,
              sourcePatientId: activePreflight.source.id,
              keepEmailChoice,
              keepPhoneChoice,
              expectedTargetModified: activePreflight.target.modified ?? undefined,
              expectedSourceModified: activePreflight.source.modified ?? undefined,
              reason: reason.trim() || undefined,
            };

      const res = await executeAccountMergeAction(payload);
      if (!res.success) {
        setSubmitError(res.error);
        return;
      }
      setResult(res.data);
      onMerged?.(res.data);
    });
  };

  if (!open) return null;

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 animate-in fade-in" />
        <Dialog.Content
          dir={dir}
          className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[96vw] max-w-2xl max-h-[92vh] overflow-y-auto bg-white rounded-[24px] shadow-2xl z-50 border border-slate-200 ring-1 ring-[#C59B48]/30"
        >
          {/* Header */}
          <div className="bg-gradient-to-l from-[#163022] via-[#1C3B2B] to-[#27503B] px-6 py-4 text-white flex items-center justify-between">
            <div>
              <Dialog.Title className="text-base font-extrabold flex items-center gap-2">
                <GitMerge className="w-5 h-5 text-[#E7C67A]" />
                <span>{copy.title}</span>
              </Dialog.Title>
              <Dialog.Description className="text-xs text-emerald-100/85 mt-0.5">
                {copy.subtitle}
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label={copy.cancelBtn}
                className="p-1.5 rounded-lg text-emerald-100 hover:bg-white/15 hover:text-white transition"
              >
                <X className="w-4 h-4" />
              </button>
            </Dialog.Close>
          </div>
          <div className="h-[2px] w-full bg-gradient-to-l from-[#C59B48] via-[#E7C67A]/60 to-transparent" />

          <div className="p-6 space-y-5">
            {result ? (
              <div className="space-y-4 text-center py-2">
                <div className="w-14 h-14 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-7 h-7" />
                </div>
                <h3 className="text-lg font-extrabold text-[#1C3B2B]">{copy.successTitle}</h3>
                <p className="text-xs text-slate-600 max-w-md mx-auto">
                  {copy.successSummary(result.targetPatientId, result.winningEmail)}
                </p>
                <div className="rounded-xl border border-slate-200 bg-[#F9F8F6] p-3.5 text-start text-xs space-y-1.5">
                  {result.patientDisposition !== 'skipped' && (
                    <div>
                      <span className="font-bold text-slate-800">Patient: </span>
                      <span className="text-slate-600">
                        {copy.dispositionLabels[result.patientDisposition]}
                      </span>
                    </div>
                  )}
                  {result.customerDisposition !== 'skipped' && (
                    <div>
                      <span className="font-bold text-slate-800">Customer: </span>
                      <span className="text-slate-600">
                        {copy.dispositionLabels[result.customerDisposition]}
                      </span>
                    </div>
                  )}
                  <div>
                    <span className="font-bold text-slate-800">Local SQL: </span>
                    <span className="text-slate-600">
                      {result.localTransfer.totalUpdated} moved / {result.localTransfer.totalDeduped}{' '}
                      deduped
                    </span>
                  </div>
                </div>
                <Button
                  type="button"
                  onClick={() => onOpenChange(false)}
                  className="w-full bg-[#1C3B2B] hover:bg-[#12251B] text-white text-xs font-bold"
                >
                  {copy.doneBtn}
                </Button>
              </div>
            ) : (
              <>
                {/* Mode Toggle */}
                {!initialSourceLead && !initialSourcePatient && (
                  <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#F9F8F6] border border-slate-200">
                    <button
                      type="button"
                      onClick={() => {
                        setMode('absorb_lead');
                        setSourcePatient(null);
                        setPreflight(null);
                      }}
                      className={`py-2 px-3 rounded-lg text-xs font-bold transition cursor-pointer ${
                        mode === 'absorb_lead'
                          ? 'bg-[#1C3B2B] text-white shadow-2xs'
                          : 'text-slate-600 hover:text-[#1C3B2B]'
                      }`}
                    >
                      {copy.modeAbsorbLead}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMode('merge_patients');
                        setSourceLead(null);
                        setPreflight(null);
                      }}
                      className={`py-2 px-3 rounded-lg text-xs font-bold transition cursor-pointer ${
                        mode === 'merge_patients'
                          ? 'bg-[#1C3B2B] text-white shadow-2xs'
                          : 'text-slate-600 hover:text-[#1C3B2B]'
                      }`}
                    >
                      {copy.modeMergePatients}
                    </button>
                  </div>
                )}

                {/* Target Primary Patient */}
                <div className="space-y-2">
                  {initialTargetPatient ? (
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-xs font-bold text-[#1C3B2B] flex items-center justify-between gap-2">
                      <span className="flex items-center gap-2">
                        <UserCheck className="w-4 h-4 text-emerald-700 shrink-0" />
                        <span>
                          {initialTargetPatient.patientName} ({initialTargetPatient.patientId})
                        </span>
                      </span>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#1C3B2B] text-[#E7C67A]">
                        {copy.targetPatientBadge}
                      </span>
                    </div>
                  ) : (
                    <PatientSearchCombobox
                      selectedPatient={targetPatient}
                      onSelect={setTargetPatient}
                      label={copy.targetPatientLabel}
                      required
                      allowCreate={false}
                      size="sm"
                    />
                  )}
                </div>

                {/* Source Selector */}
                {mode === 'absorb_lead' ? (
                  <div className="space-y-2">
                    <label className="block text-xs font-bold text-[#1C3B2B]">
                      {copy.sourceLeadLabel} <span className="text-rose-500">*</span>
                    </label>
                    {sourceLead ? (
                      <div className="rounded-xl border border-amber-300 bg-amber-50/70 px-3.5 py-2.5 text-xs flex items-center justify-between gap-2">
                        <div>
                          <div className="font-bold text-amber-950">
                            {sourceLead.customerName} ({sourceLead.customerId})
                          </div>
                          {sourceLead.email && (
                            <div className="font-mono text-[11px] text-amber-900" dir="ltr">
                              {sourceLead.email}
                            </div>
                          )}
                        </div>
                        {!initialSourceLead && (
                          <button
                            type="button"
                            onClick={() => {
                              setSourceLead(null);
                              setPreflight(null);
                            }}
                            className="p-1 rounded hover:bg-amber-200/60 text-amber-900 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <div className="relative">
                          <Search className="w-4 h-4 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            type="search"
                            value={leadQuery}
                            onChange={(e) => setLeadQuery(e.target.value)}
                            placeholder={copy.sourceLeadPlaceholder}
                            className="w-full ps-9 pe-3 py-2.5 text-xs rounded-xl border border-slate-200 bg-[#F9F8F6] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1C3B2B]/20 focus:border-[#1C3B2B]"
                          />
                        </div>
                        <div className="max-h-40 overflow-y-auto rounded-xl border border-slate-200 divide-y divide-slate-100 bg-white">
                          {loadingLeads ? (
                            <div className="p-3 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              <span>{copy.loadingLeads}</span>
                            </div>
                          ) : leadOptions.length === 0 ? (
                            <div className="p-3 text-center text-xs text-slate-500">
                              {copy.noLeadsFound}
                            </div>
                          ) : (
                            leadOptions.map((lead) => (
                              <button
                                key={lead.customerId}
                                type="button"
                                onClick={() => setSourceLead(lead)}
                                className="w-full px-3 py-2 text-start hover:bg-emerald-50/60 transition flex items-center justify-between gap-2 text-xs cursor-pointer"
                              >
                                <div className="min-w-0">
                                  <div className="font-bold text-slate-900 truncate">
                                    {lead.customerName}
                                  </div>
                                  <div className="font-mono text-[11px] text-slate-500 truncate" dir="ltr">
                                    {lead.email || lead.mobile || lead.customerId}
                                  </div>
                                </div>
                                <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 shrink-0">
                                  {lead.customerId}
                                </span>
                              </button>
                            ))
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <PatientSearchCombobox
                    selectedPatient={sourcePatient}
                    onSelect={setSourcePatient}
                    label={copy.sourcePatientLabel}
                    required
                    allowCreate={false}
                    size="sm"
                  />
                )}

                {/* Preflight Loading / Error */}
                {isFetchingPreflight && (
                  <div className="rounded-xl border border-slate-200 bg-[#F9F8F6] p-4 flex items-center justify-center gap-2 text-xs text-slate-600">
                    <Loader2 className="w-4 h-4 animate-spin text-[#1C3B2B]" />
                    <span>{copy.loadingPreflight}</span>
                  </div>
                )}

                {activePreflightError && (
                  <div
                    role="alert"
                    className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-800 flex items-start gap-2"
                  >
                    <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                    <span>{activePreflightError}</span>
                  </div>
                )}

                {/* Side-by-Side Preflight Comparison */}
                {activePreflight && (
                  <div className="space-y-4">
                    {activePreflight.blockers.length > 0 && (
                      <div
                        role="alert"
                        className="rounded-xl border border-rose-300 bg-rose-50 p-3.5 text-xs text-rose-900 space-y-1"
                      >
                        {activePreflight.blockers.map((blocker, idx) => (
                          <div key={idx} className="flex items-start gap-2 font-bold">
                            <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                            <span>{blocker}</span>
                          </div>
                        ))}
                      </div>
                    )}

                    {activePreflight.warnings.length > 0 && (
                      <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 space-y-1">
                        {activePreflight.warnings.map((w, idx) => (
                          <div key={idx} className="flex items-start gap-2 font-semibold">
                            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                            <span>{w}</span>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <SnapshotCard
                        snapshot={activePreflight.target}
                        title={copy.survivorColumnTitle}
                        tone="primary"
                        copy={copy}
                      />
                      <SnapshotCard
                        snapshot={activePreflight.source}
                        title={copy.sourceColumnTitle}
                        tone="source"
                        copy={copy}
                      />
                    </div>

                    {/* Canonical Email Selection */}
                    <div className="rounded-xl border border-slate-200 bg-[#F9F8F6] p-3.5 space-y-2.5 text-xs">
                      <div className="font-bold text-[#1C3B2B] flex items-center gap-1.5">
                        <ArrowRightLeft className="w-3.5 h-3.5 text-[#C59B48]" />
                        <span>{copy.keepEmailLabel}</span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <label className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 cursor-pointer">
                          <input
                            type="radio"
                            name="keepEmailChoice"
                            checked={keepEmailChoice === 'target'}
                            onChange={() => setKeepEmailChoice('target')}
                            className="text-[#1C3B2B]"
                          />
                          <span className="truncate font-mono text-[11px]">
                            {copy.useTargetValue(activePreflight.target.email || copy.notRecorded)}
                          </span>
                        </label>
                        <label className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 cursor-pointer">
                          <input
                            type="radio"
                            name="keepEmailChoice"
                            checked={keepEmailChoice === 'source'}
                            onChange={() => setKeepEmailChoice('source')}
                            className="text-[#1C3B2B]"
                          />
                          <span className="truncate font-mono text-[11px]">
                            {copy.useSourceValue(activePreflight.source.email || copy.notRecorded)}
                          </span>
                        </label>
                      </div>

                      {mode === 'merge_patients' && (
                        <div className="pt-2 border-t border-slate-200/80 space-y-2">
                          <div className="font-bold text-[#1C3B2B]">{copy.keepPhoneLabel}</div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <label className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 cursor-pointer">
                              <input
                                type="radio"
                                name="keepPhoneChoice"
                                checked={keepPhoneChoice === 'target'}
                                onChange={() => setKeepPhoneChoice('target')}
                                className="text-[#1C3B2B]"
                              />
                              <span className="truncate font-mono text-[11px]">
                                {copy.useTargetValue(activePreflight.target.mobile || copy.notRecorded)}
                              </span>
                            </label>
                            <label className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 cursor-pointer">
                              <input
                                type="radio"
                                name="keepPhoneChoice"
                                checked={keepPhoneChoice === 'source'}
                                onChange={() => setKeepPhoneChoice('source')}
                                className="text-[#1C3B2B]"
                              />
                              <span className="truncate font-mono text-[11px]">
                                {copy.useSourceValue(activePreflight.source.mobile || copy.notRecorded)}
                              </span>
                            </label>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Audit Reason + Typed Confirmation */}
                    <div className="space-y-3">
                      <div className="space-y-1">
                        <label className="block text-xs font-bold text-[#1C3B2B]">
                          {copy.reasonLabel}
                        </label>
                        <input
                          type="text"
                          value={reason}
                          onChange={(e) => setReason(e.target.value)}
                          placeholder={copy.reasonPlaceholder}
                          className="w-full text-xs rounded-xl border border-slate-200 bg-[#F9F8F6] focus:bg-white px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#1C3B2B]/20 focus:border-[#1C3B2B]"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="block text-xs font-bold text-rose-800">
                          {copy.confirmHint(copy.confirmKeyword)}
                        </label>
                        <input
                          type="text"
                          dir="ltr"
                          value={confirmText}
                          onChange={(e) => setConfirmText(e.target.value)}
                          placeholder={copy.confirmKeyword}
                          className="w-full text-xs font-mono font-bold rounded-xl border border-rose-200 bg-rose-50/40 focus:bg-white px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {submitError && (
                  <div
                    role="alert"
                    className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-800 flex items-start gap-2"
                  >
                    <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                    <span>{submitError}</span>
                  </div>
                )}

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => onOpenChange(false)}
                    disabled={isPending}
                    className="text-xs"
                  >
                    {copy.cancelBtn}
                  </Button>
                  <Button
                    type="button"
                    onClick={handleExecute}
                    disabled={!canSubmit}
                    className="bg-[#1C3B2B] hover:bg-[#12251B] text-white text-xs font-bold gap-1.5 cursor-pointer"
                  >
                    {isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <GitMerge className="w-3.5 h-3.5 text-[#E7C67A]" />
                    <span>{isPending ? copy.submittingBtn : copy.submitBtn}</span>
                  </Button>
                </div>
              </>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
