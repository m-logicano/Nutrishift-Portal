'use client';

import React, { useState, useTransition } from 'react';
import { Pin, PinOff, Loader2 } from 'lucide-react';
import type { AdminUiLocale } from '@/config/locale';
import { getSymptomsCopy } from '@/copy/symptoms';
import {
  pinPatientSymptomsAction,
  unpinPatientSymptomsAction,
} from '@/modules/assessments/application/pin-patient-symptoms.action';

export interface PatientSymptomsPinActionProps {
  readonly patientId: string;
  readonly assessmentId: string;
  readonly version?: number;
  readonly status: string;
  readonly isPinned?: boolean;
  readonly locale?: AdminUiLocale;
  readonly onSuccess?: () => void;
}

export function PatientSymptomsPinAction({
  patientId,
  assessmentId,
  version,
  status,
  isPinned = false,
  locale = 'ar',
  onSuccess,
}: PatientSymptomsPinActionProps): React.ReactElement {
  const copy = getSymptomsCopy(locale);
  const [isPending, startTransition] = useTransition();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [showConfirm, setShowConfirm] = useState(false);

  const isApproved = status === 'Approved';

  const handleTogglePin = () => {
    if (!isApproved && !isPinned) return;
    setErrorMessage(null);

    startTransition(async () => {
      try {
        if (isPinned) {
          const res = await unpinPatientSymptomsAction({ patientId });
          if (!res.success) throw new Error(res.messageEn);
        } else {
          const res = await pinPatientSymptomsAction({
            patientId,
            assessmentId,
            expectedVersion: version,
          });
          if (!res.success) throw new Error(res.messageEn);
        }
        setShowConfirm(false);
        onSuccess?.();
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : isPinned ? copy.messages.unpinError : copy.messages.pinError;
        setErrorMessage(msg);
      }
    });
  };

  if (!isApproved && !isPinned) {
    return (
      <button
        type="button"
        disabled
        title={locale === 'ar' ? 'يجب اعتماد الاستمارة أولاً لتثبيتها في الملف' : 'Assessment must be approved before pinning'}
        className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-300 bg-slate-100 rounded-lg cursor-not-allowed opacity-60"
      >
        <Pin className="w-3.5 h-3.5" />
        <span>{copy.table.pinAction}</span>
      </button>
    );
  }

  return (
    <div className="relative inline-block">
      <button
        type="button"
        disabled={isPending}
        onClick={() => {
          if (isPinned) {
            setShowConfirm(true);
          } else {
            handleTogglePin();
          }
        }}
        title={isPinned ? copy.table.unpinAction : copy.table.pinAction}
        className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-lg transition-colors cursor-pointer border ${
          isPinned
            ? 'bg-amber-50 text-amber-900 border-amber-200 hover:bg-amber-100'
            : 'bg-white text-emerald-800 border-emerald-200 hover:bg-emerald-50'
        } ${isPending ? 'opacity-50 cursor-wait' : ''}`}
      >
        {isPending ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
        ) : isPinned ? (
          <PinOff className="w-3.5 h-3.5 text-amber-700" />
        ) : (
          <Pin className="w-3.5 h-3.5 text-emerald-700" />
        )}
        <span>{isPinned ? copy.table.unpinAction : copy.table.pinAction}</span>
      </button>

      {/* Confirmation Popover for Unpin */}
      {showConfirm && (
        <div className="absolute end-0 top-full mt-1.5 z-50 w-64 p-3 bg-white rounded-xl border border-slate-200 shadow-lg text-start space-y-2">
          <p className="text-xs font-bold text-slate-800">{copy.pinnedCard.unpinConfirmTitle}</p>
          <p className="text-[11px] text-slate-500">{copy.pinnedCard.unpinConfirmDesc}</p>
          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setShowConfirm(false)}
              className="px-2 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-100 rounded-md transition"
            >
              {copy.pinnedCard.cancel}
            </button>
            <button
              type="button"
              disabled={isPending}
              onClick={handleTogglePin}
              className="px-2.5 py-1 text-[11px] font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 rounded-md transition"
            >
              {isPending ? <Loader2 className="w-3 h-3 animate-spin" /> : copy.pinnedCard.confirmUnpin}
            </button>
          </div>
        </div>
      )}

      {errorMessage && (
        <div className="absolute end-0 top-full mt-1 z-50 p-2 text-[11px] font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-lg shadow-sm whitespace-nowrap">
          {errorMessage}
        </div>
      )}
    </div>
  );
}
