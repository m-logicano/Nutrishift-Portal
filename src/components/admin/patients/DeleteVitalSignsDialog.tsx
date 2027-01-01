'use client';

import React, { useEffect, useState, useTransition } from 'react';
import { AlertCircle, AlertTriangle, Loader2, Trash2 } from 'lucide-react';
import type { AdminUiLocale } from '@/config/locale';
import { getPatientProfileCopy } from '@/copy/patient-profile';
import { CARE_COPY } from '@/copy/care';
import { formatDateDDMMYYYY } from '@/lib/timezone';
import { deleteQuickVitalsAction } from '@/actions/care';
import type { VitalSignsRecord } from '@/modules/care/domain/vitals.types';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';

export interface DeleteVitalSignsDialogProps {
  readonly record: VitalSignsRecord | null;
  readonly isOpen: boolean;
  readonly locale: AdminUiLocale;
  readonly onClose: () => void;
  readonly onDeleted: (vitalSignsId: string) => void;
}

/**
 * Light clinical confirmation dialog for permanently deleting a draft ERPNext Vital Signs record.
 * Surfaces server validation, ownership, conflict, and link-exists errors loudly inline.
 */
export function DeleteVitalSignsDialog({
  record,
  isOpen,
  locale,
  onClose,
  onDeleted,
}: DeleteVitalSignsDialogProps): React.ReactElement | null {
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    if (isOpen) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setErrorMsg(null);
    }
  }, [isOpen, record?.id]);

  if (!record) return null;

  const copy = getPatientProfileCopy(locale).subRoutes.vitals.deleteDialog;
  const fallbackError = (locale === 'en' ? CARE_COPY.en : CARE_COPY.ar).vitals.toasts
    .vitalsDeletedError;
  const dir = locale === 'en' ? 'ltr' : 'rtl';
  const isInbodySynced = Boolean(record.serviceReportId || record.source === 'inbody_scan');
  const kgUnit = locale === 'en' ? 'kg' : 'كجم';

  const handleConfirmDelete = (): void => {
    setErrorMsg(null);
    startTransition(async () => {
      const res = await deleteQuickVitalsAction({
        vitalSignsId: record.id,
        patientId: record.patientId,
        expectedModified: record.modified || undefined,
      });

      if (!res.success) {
        setErrorMsg(res.error || fallbackError);
        return;
      }

      onDeleted(record.id);
      onClose();
    });
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && !isPending && onClose()}>
      <DialogContent
        dir={dir}
        className="max-w-lg w-full p-0 bg-white border border-slate-200 rounded-[24px] ring-1 ring-[#C59B48]/25 shadow-2xl overflow-hidden"
      >
        <div className="bg-gradient-to-l from-[#163022] via-[#1C3B2B] to-[#27503B] px-6 py-5 border-b border-[#C59B48]/40 text-white">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-rose-500/20 border border-rose-300/40 flex items-center justify-center text-rose-200 shrink-0">
              <Trash2 className="w-5 h-5" />
            </div>
            <div>
              <DialogTitle className="text-base font-extrabold text-white">{copy.title}</DialogTitle>
              <DialogDescription className="text-xs text-emerald-100/90 mt-0.5">
                {copy.subtitle}
              </DialogDescription>
            </div>
          </div>
        </div>

        <div className="p-6 space-y-4">
          <div className="rounded-xl border border-rose-200 bg-rose-50/80 p-3.5 flex items-start gap-2.5 text-xs text-rose-900">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <span className="font-semibold">{copy.warningBanner}</span>
          </div>

          {isInbodySynced && (
            <div className="rounded-xl border border-amber-200 bg-amber-50/80 p-3.5 flex items-start gap-2.5 text-xs text-amber-900">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <span>{copy.inbodyWarning}</span>
            </div>
          )}

          <div className="grid grid-cols-3 gap-2.5 text-xs">
            <div className="rounded-xl border border-slate-200 bg-[#F9F8F6] p-3">
              <div className="text-[11px] text-slate-500 font-semibold">{copy.recordIdLabel}</div>
              <div className="mt-1 font-mono font-bold text-slate-900 truncate">{record.id}</div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-[#F9F8F6] p-3">
              <div className="text-[11px] text-slate-500 font-semibold">{copy.dateLabel}</div>
              <div className="mt-1 font-mono font-bold text-slate-900">
                {formatDateDDMMYYYY(record.recordedDate)}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-[#F9F8F6] p-3">
              <div className="text-[11px] text-slate-500 font-semibold">{copy.weightLabel}</div>
              <div className="mt-1 font-mono font-bold text-[#1C3B2B]">
                {record.weightKg != null ? `${record.weightKg} ${kgUnit}` : '—'}
              </div>
            </div>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-3 flex items-start gap-2 text-xs text-rose-800"
            >
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2.5 px-6 py-4 border-t border-slate-200 bg-[#F9F8F6]">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isPending}
            onClick={onClose}
            className="border-slate-300 text-slate-700 hover:bg-white text-xs font-semibold rounded-xl cursor-pointer"
          >
            {copy.cancelBtn}
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={isPending}
            onClick={handleConfirmDelete}
            className="bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl cursor-pointer flex items-center gap-1.5"
          >
            {isPending ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>{copy.deletingBtn}</span>
              </>
            ) : (
              <>
                <Trash2 className="w-3.5 h-3.5" />
                <span>{copy.confirmBtn}</span>
              </>
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
