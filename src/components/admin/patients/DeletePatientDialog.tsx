'use client';

import React, { useEffect, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { AlertTriangle, Loader2, ShieldAlert, Trash2, UserX, X } from 'lucide-react';
import type { AdminUiLocale } from '@/config/locale';
import { PATIENT_PROFILE_CONFIG } from '@/config/patient-profile';
import { getPatientProfileCopy } from '@/copy/patient-profile';
import type { PatientLifecyclePreflight } from '@/modules/patients/domain/account-lifecycle.types';
import type { LocalPatientLinksSummary } from '@/modules/patients/infrastructure/patient-local-links.repo';
import { deletePatientAction } from '@/modules/patients/application/patient-lifecycle.actions';
import { Button } from '@/components/ui/button';

export interface DeletePatientDialogProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly patientId: string;
  readonly patientName: string;
  readonly expectedModified?: string | null;
  readonly canDeactivate: boolean;
  readonly locale: AdminUiLocale;
  readonly onDeleted?: () => void;
  readonly onRequestDeactivate?: () => void;
}

/**
 * Light clinical dialog for deleting strictly unlinked Patient records.
 * Detects local MariaDB or ERPNext linked records and offers a 1-click switch to Deactivation.
 */
export function DeletePatientDialog({
  open,
  onOpenChange,
  patientId,
  patientName,
  expectedModified,
  canDeactivate,
  locale,
  onDeleted,
  onRequestDeactivate,
}: DeletePatientDialogProps): React.ReactElement {
  const copy = getPatientProfileCopy(locale).lifecycle.deleteDialog;
  const dir = locale === 'en' ? 'ltr' : 'rtl';

  const [preflight, setPreflight] = useState<PatientLifecyclePreflight | null>(null);
  const [loadingPreflight, setLoadingPreflight] = useState(false);
  const [preflightError, setPreflightError] = useState<string | null>(null);

  const [confirmText, setConfirmText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [blockedLinks, setBlockedLinks] = useState<LocalPatientLinksSummary | null>(null);
  const [blockedByErp, setBlockedByErp] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !patientId) return;
    const controller = new AbortController();

    async function loadPreflight(): Promise<void> {
      setLoadingPreflight(true);
      setPreflightError(null);
      setActionError(null);
      setConfirmText('');
      setBlockedLinks(null);
      setBlockedByErp(null);
      try {
        const res = await fetch(PATIENT_PROFILE_CONFIG.api.lifecyclePreflight(patientId), {
          signal: controller.signal,
        });
        if (!res.ok) {
          throw new Error(copy.preflightError);
        }
        const data = (await res.json()) as PatientLifecyclePreflight;
        setPreflight(data);
        if (data.localLinks.total > 0) {
          setBlockedLinks(data.localLinks);
        }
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

  const isBlocked = Boolean((blockedLinks && blockedLinks.total > 0) || blockedByErp);
  const isConfirmed = confirmText.trim() === patientId.trim();

  const handleDelete = async (): Promise<void> => {
    if (!isConfirmed || isBlocked) return;
    setSubmitting(true);
    setActionError(null);
    try {
      const result = await deletePatientAction(
        {
          patientId,
          expectedModified: preflight?.modified ?? expectedModified ?? undefined,
        },
        locale
      );
      if (!result.success) {
        if (result.code === 'HAS_LINKED_RECORDS') {
          if (result.localLinks) setBlockedLinks(result.localLinks);
          if (result.erpnextDetail) setBlockedByErp(result.erpnextDetail);
        }
        setActionError(result.error);
        return;
      }

      onDeleted?.();
      onOpenChange(false);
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
          className="fixed left-1/2 top-1/2 z-50 w-[94vw] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-[24px] bg-white shadow-2xl ring-1 ring-rose-200 overflow-hidden focus:outline-none"
        >
          <div className="bg-gradient-to-l from-rose-950 via-rose-900 to-rose-800 px-5 py-4 text-white flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-white/15 border border-white/20 flex items-center justify-center text-rose-100 shrink-0">
                <Trash2 className="w-4 h-4" />
              </div>
              <div>
                <Dialog.Title className="text-base font-extrabold">{copy.title}</Dialog.Title>
                <Dialog.Description className="text-xs text-rose-100/90 mt-0.5 leading-relaxed">
                  {copy.subtitle}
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

          <div className="p-5 space-y-4 text-xs">
            <div className="rounded-xl bg-[#F9F8F6] border border-slate-200/80 px-3.5 py-2.5 flex items-center justify-between gap-2">
              <span className="font-bold text-[#1C3B2B] truncate">{patientName}</span>
              <span className="font-mono text-[11px] font-semibold px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-700 shrink-0">
                {patientId}
              </span>
            </div>

            {loadingPreflight && (
              <div className="flex items-center justify-center gap-2 py-5 text-slate-600">
                <Loader2 className="w-4 h-4 animate-spin text-rose-700" />
                <span>{copy.loadingPreflight}</span>
              </div>
            )}

            {preflightError && (
              <div role="alert" className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 flex items-start gap-2 text-rose-800">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{preflightError}</span>
              </div>
            )}

            {isBlocked && (
              <div className="rounded-xl bg-amber-50 border border-amber-200 p-3.5 space-y-2.5 text-amber-950">
                <div className="flex items-start gap-2 font-extrabold">
                  <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                  <span>{copy.linkedTitle}</span>
                </div>
                <p className="text-amber-900 leading-relaxed">{copy.linkedDescription}</p>
                {blockedLinks && blockedLinks.total > 0 && (
                  <ul className="space-y-1 text-[11px] font-semibold text-amber-950 bg-white/70 rounded-lg border border-amber-200/70 p-2.5">
                    {blockedLinks.counts.assessments > 0 && (
                      <li>{copy.breakdown.assessments(blockedLinks.counts.assessments)}</li>
                    )}
                    {blockedLinks.counts.inbodyAndReports > 0 && (
                      <li>{copy.breakdown.inbodyAndReports(blockedLinks.counts.inbodyAndReports)}</li>
                    )}
                    {blockedLinks.counts.investigations > 0 && (
                      <li>{copy.breakdown.investigations(blockedLinks.counts.investigations)}</li>
                    )}
                    {blockedLinks.counts.externalLinks > 0 && (
                      <li>{copy.breakdown.externalLinks(blockedLinks.counts.externalLinks)}</li>
                    )}
                  </ul>
                )}
                {blockedByErp && (
                  <div className="text-[11px] font-mono bg-white/70 rounded-lg border border-amber-200/70 p-2 break-words text-amber-900">
                    {blockedByErp}
                  </div>
                )}
              </div>
            )}

            {!loadingPreflight && !isBlocked && (
              <>
                <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 flex items-start gap-2 text-rose-900 font-medium">
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span>{copy.warningBanner}</span>
                </div>
                <div className="space-y-1.5">
                  <label className="block font-bold text-[#1C3B2B]">{copy.confirmLabel}</label>
                  <input
                    type="text"
                    value={confirmText}
                    onChange={(e) => setConfirmText(e.target.value)}
                    placeholder={patientId}
                    dir="ltr"
                    className="w-full h-10 rounded-xl border border-slate-200/90 bg-[#F9F8F6] px-3 font-mono text-xs text-slate-900 focus:bg-white focus:border-rose-600 focus:ring-2 focus:ring-rose-500/15 focus:outline-none"
                  />
                </div>
              </>
            )}

            {actionError && !isBlocked && (
              <div role="alert" className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-rose-800 font-semibold">
                {actionError}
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
            {isBlocked && canDeactivate && onRequestDeactivate ? (
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  onOpenChange(false);
                  onRequestDeactivate();
                }}
                className="bg-[#1C3B2B] hover:bg-[#12251B] text-white text-xs font-bold gap-1.5 cursor-pointer"
              >
                <UserX className="w-3.5 h-3.5" />
                <span>{copy.deactivateInsteadButton}</span>
              </Button>
            ) : !isBlocked ? (
              <Button
                type="button"
                size="sm"
                onClick={() => void handleDelete()}
                disabled={!isConfirmed || submitting || loadingPreflight}
                className="bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold gap-1.5 disabled:opacity-50 cursor-pointer"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>{copy.deletingButton}</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{copy.confirmButton}</span>
                  </>
                )}
              </Button>
            ) : null}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
