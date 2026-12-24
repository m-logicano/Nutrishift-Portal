'use client';

import React, { useEffect, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Loader2,
  ShieldAlert,
  UserCheck,
  UserX,
  Users,
  X,
} from 'lucide-react';
import type { AdminUiLocale } from '@/config/locale';
import { PATIENT_PROFILE_CONFIG } from '@/config/patient-profile';
import { getPatientProfileCopy } from '@/copy/patient-profile';
import type {
  LifecycleTargetResults,
  PatientLifecyclePreflight,
  TargetStepStatus,
} from '@/modules/patients/domain/account-lifecycle.types';
import {
  deactivatePatientAccountAction,
  reactivatePatientAccountAction,
} from '@/modules/patients/application/patient-lifecycle.actions';
import { Button } from '@/components/ui/button';

export interface DeactivatePatientDialogProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly patientId: string;
  readonly patientName: string;
  readonly currentStatus: string;
  readonly expectedModified?: string | null;
  readonly locale: AdminUiLocale;
  readonly onCompleted?: () => void;
}

function stepBadgeClass(status: TargetStepStatus): string {
  if (status === 'succeeded') return 'bg-emerald-50 text-emerald-800 border-emerald-200';
  if (status === 'failed') return 'bg-rose-50 text-rose-800 border-rose-200';
  return 'bg-slate-100 text-slate-600 border-slate-200';
}

function TargetResultsList({
  results,
  locale,
}: {
  readonly results: LifecycleTargetResults;
  readonly locale: AdminUiLocale;
}): React.ReactElement {
  const copy = getPatientProfileCopy(locale).lifecycle.deactivateDialog;
  const rows: ReadonlyArray<[keyof LifecycleTargetResults, string]> = [
    ['sessionRevocation', copy.targets.sessionRevocation],
    ['portalUser', copy.targets.portalUser],
    ['patient', copy.targets.patient],
    ['customer', copy.targets.customer],
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
      {rows.map(([key, label]) => {
        const step = results[key];
        return (
          <div
            key={key}
            className="flex items-center justify-between rounded-xl border border-slate-200/80 bg-[#F9F8F6] px-3 py-2 text-xs"
          >
            <span className="font-semibold text-slate-700">{label}</span>
            <span
              className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${stepBadgeClass(step.status)}`}
            >
              {copy.statuses[step.status]}
            </span>
          </div>
        );
      })}
    </div>
  );
}

/**
 * Light clinical dialog for deactivating or reactivating a patient account across
 * Redis sessions, Frappe Website User, ERPNext Patient, and family-safe Customer.
 */
export function DeactivatePatientDialog({
  open,
  onOpenChange,
  patientId,
  patientName,
  currentStatus,
  expectedModified,
  locale,
  onCompleted,
}: DeactivatePatientDialogProps): React.ReactElement {
  const copy = getPatientProfileCopy(locale).lifecycle.deactivateDialog;
  const dir = locale === 'en' ? 'ltr' : 'rtl';
  const isDisabled = currentStatus.trim().toLowerCase() === 'disabled';

  const [preflight, setPreflight] = useState<PatientLifecyclePreflight | null>(null);
  const [loadingPreflight, setLoadingPreflight] = useState(false);
  const [preflightError, setPreflightError] = useState<string | null>(null);

  const [reason, setReason] = useState('');
  const [togglePortalLogin, setTogglePortalLogin] = useState(true);
  const [toggleCustomer, setToggleCustomer] = useState(true);

  const [submitting, setSubmitting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [targetResults, setTargetResults] = useState<LifecycleTargetResults | null>(null);
  const [partialFailure, setPartialFailure] = useState(false);

  useEffect(() => {
    if (!open || !patientId) return;
    const controller = new AbortController();

    async function loadPreflight(): Promise<void> {
      setLoadingPreflight(true);
      setPreflightError(null);
      setActionError(null);
      setTargetResults(null);
      setPartialFailure(false);
      try {
        const res = await fetch(PATIENT_PROFILE_CONFIG.api.lifecyclePreflight(patientId), {
          signal: controller.signal,
        });
        if (!res.ok) {
          throw new Error(copy.preflightError);
        }
        const data = (await res.json()) as PatientLifecyclePreflight;
        setPreflight(data);
      } catch (err) {
        if (controller.signal.aborted) return;
        setPreflightError(err instanceof Error ? err.message : copy.preflightError);
      } finally {
        if (!controller.signal.aborted) {
          setLoadingPreflight(false);
        }
      }
    }

    queueMicrotask(() => {
      if (!controller.signal.aborted) {
        void loadPreflight();
      }
    });
    return () => controller.abort();
  }, [open, patientId, copy.preflightError]);

  const handleSubmit = async (): Promise<void> => {
    setSubmitting(true);
    setActionError(null);
    try {
      const mod = preflight?.modified ?? expectedModified ?? undefined;
      const result = isDisabled
        ? await reactivatePatientAccountAction(
            {
              patientId,
              expectedModified: mod,
              reason: reason.trim() || undefined,
              reactivatePortalLogin: togglePortalLogin,
              reactivateCustomer: toggleCustomer,
            },
            locale
          )
        : await deactivatePatientAccountAction(
            {
              patientId,
              expectedModified: mod,
              reason: reason.trim() || undefined,
              disablePortalLogin: togglePortalLogin,
              disableCustomerIfLastActive: toggleCustomer,
            },
            locale
          );

      if (!result.success) {
        setActionError(result.error);
        if (result.targetResults) setTargetResults(result.targetResults);
        return;
      }

      setTargetResults(result.targetResults);
      setPartialFailure(result.partialFailure);
      onCompleted?.();
      if (!result.partialFailure) {
        onOpenChange(false);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-xs" />
        <Dialog.Content
          dir={dir}
          className="fixed left-1/2 top-1/2 z-50 w-[94vw] max-w-lg -translate-x-1/2 -translate-y-1/2 rounded-[24px] bg-white shadow-2xl ring-1 ring-[#C59B48]/25 overflow-hidden focus:outline-none"
        >
          <div className="bg-gradient-to-l from-[#163022] via-[#1C3B2B] to-[#27503B] px-5 py-4 text-white flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-white/15 border border-white/20 flex items-center justify-center text-[#E7C67A] shrink-0">
                {isDisabled ? <UserCheck className="w-4 h-4" /> : <UserX className="w-4 h-4" />}
              </div>
              <div>
                <Dialog.Title className="text-base font-extrabold">
                  {isDisabled ? copy.reactivateTitle : copy.deactivateTitle}
                </Dialog.Title>
                <Dialog.Description className="text-xs text-emerald-100/90 mt-0.5 leading-relaxed">
                  {isDisabled ? copy.reactivateSubtitle : copy.deactivateSubtitle}
                </Dialog.Description>
              </div>
            </div>
            <Dialog.Close asChild>
              <button
                type="button"
                className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </Dialog.Close>
          </div>
          <div className="h-[2px] w-full bg-gradient-to-l from-[#C59B48] via-[#E7C67A]/60 to-transparent" />

          <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto text-xs">
            <div className="rounded-xl bg-[#F9F8F6] border border-slate-200/80 px-3.5 py-2.5 flex items-center justify-between gap-2">
              <span className="font-bold text-[#1C3B2B] truncate">{patientName}</span>
              <span className="font-mono text-[11px] font-semibold px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-700 shrink-0">
                {patientId}
              </span>
            </div>

            {loadingPreflight && (
              <div className="flex items-center justify-center gap-2 py-6 text-slate-600">
                <Loader2 className="w-4 h-4 animate-spin text-[#1C3B2B]" />
                <span>{copy.loadingPreflight}</span>
              </div>
            )}

            {preflightError && (
              <div role="alert" className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 flex items-start gap-2 text-rose-800">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{preflightError}</span>
              </div>
            )}

            {preflight && !loadingPreflight && (
              <div className="space-y-2.5">
                {!isDisabled && preflight.activeSiblingCount > 0 && (
                  <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 flex items-start gap-2 text-emerald-900">
                    <Users className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                    <span>{copy.familyNotice(preflight.activeSiblingCount)}</span>
                  </div>
                )}
                {!isDisabled && preflight.isPortalEmailSharedWithActiveSibling && (
                  <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 flex items-start gap-2 text-amber-900">
                    <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                    <span>{copy.sharedEmailNotice}</span>
                  </div>
                )}
                {preflight.isStaffPortalConflict && (
                  <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 flex items-start gap-2 text-amber-900">
                    <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                    <span>{copy.staffConflictNotice}</span>
                  </div>
                )}
                {!isDisabled && preflight.activeSubscription && (
                  <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 flex items-start gap-2 text-amber-900">
                    <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                    <span>
                      {copy.subscriptionWarning(
                        preflight.activeSubscription.tier,
                        preflight.activeSubscription.expiresAt
                      )}
                    </span>
                  </div>
                )}
                {!isDisabled && preflight.upcomingOpenAppointmentsCount > 0 && (
                  <div className="rounded-xl bg-sky-50 border border-sky-200 px-3.5 py-2.5 flex items-start gap-2 text-sky-900">
                    <CalendarClock className="w-4 h-4 text-sky-700 shrink-0 mt-0.5" />
                    <span>{copy.upcomingAppointmentsWarning(preflight.upcomingOpenAppointmentsCount)}</span>
                  </div>
                )}
              </div>
            )}

            <div className="space-y-2">
              <label className="flex items-center gap-2.5 cursor-pointer text-slate-800 font-medium">
                <input
                  type="checkbox"
                  checked={togglePortalLogin}
                  onChange={(e) => setTogglePortalLogin(e.target.checked)}
                  className="rounded border-slate-300 text-[#1C3B2B] focus:ring-[#1C3B2B]"
                />
                <span>{isDisabled ? copy.reactivatePortalLoginLabel : copy.disablePortalLoginLabel}</span>
              </label>

              <label className="flex items-center gap-2.5 cursor-pointer text-slate-800 font-medium">
                <input
                  type="checkbox"
                  checked={toggleCustomer}
                  onChange={(e) => setToggleCustomer(e.target.checked)}
                  className="rounded border-slate-300 text-[#1C3B2B] focus:ring-[#1C3B2B]"
                />
                <span>{isDisabled ? copy.reactivateCustomerLabel : copy.disableCustomerLabel}</span>
              </label>
            </div>

            <div className="space-y-1.5">
              <label className="block font-bold text-[#1C3B2B]">{copy.reasonLabel}</label>
              <textarea
                rows={2}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder={copy.reasonPlaceholder}
                className="w-full rounded-xl border border-slate-200/90 bg-[#F9F8F6] px-3 py-2 text-xs text-slate-900 focus:bg-white focus:border-[#1C3B2B] focus:ring-2 focus:ring-[#1C3B2B]/15 focus:outline-none"
              />
            </div>

            {partialFailure && (
              <div role="alert" className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-amber-900 font-semibold flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{copy.partialFailureBanner}</span>
              </div>
            )}

            {targetResults && <TargetResultsList results={targetResults} locale={locale} />}

            {actionError && (
              <div role="alert" className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-rose-800 font-semibold flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{actionError}</span>
              </div>
            )}
          </div>

          <div className="px-5 py-3.5 bg-[#F9F8F6] border-t border-slate-200/80 flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onOpenChange(false)}
              disabled={submitting}
              className="text-xs font-bold cursor-pointer"
            >
              {copy.cancelButton}
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => void handleSubmit()}
              disabled={submitting || loadingPreflight}
              className={
                isDisabled
                  ? 'bg-[#1C3B2B] hover:bg-[#12251B] text-white text-xs font-bold gap-1.5 cursor-pointer'
                  : 'bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold gap-1.5 cursor-pointer'
              }
            >
              {submitting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>{copy.submittingButton}</span>
                </>
              ) : partialFailure ? (
                <span>{copy.retryButton}</span>
              ) : (
                <>
                  {isDisabled ? <CheckCircle2 className="w-3.5 h-3.5" /> : <UserX className="w-3.5 h-3.5" />}
                  <span>{isDisabled ? copy.reactivateButton : copy.deactivateButton}</span>
                </>
              )}
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
