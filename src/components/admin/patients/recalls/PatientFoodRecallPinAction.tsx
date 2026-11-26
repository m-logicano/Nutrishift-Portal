'use client';

import React, { useState, useTransition } from 'react';
import { Pin, PinOff, Loader2 } from 'lucide-react';
import type { AdminUiLocale } from '@/config/locale';
import { getFoodRecallCopy } from '@/copy/food-recall';
import {
  pinPatientFoodRecallAction,
  unpinPatientFoodRecallAction,
} from '@/modules/assessments/application/pin-patient-food-recall.action';

export interface PatientFoodRecallPinActionProps {
  readonly patientId: string;
  readonly assessmentId: string;
  readonly version?: number;
  readonly status: string;
  readonly isPinned?: boolean;
  readonly locale?: AdminUiLocale;
  readonly onSuccess?: () => void;
}

export function PatientFoodRecallPinAction({
  patientId,
  assessmentId,
  version,
  status,
  isPinned = false,
  locale = 'ar',
  onSuccess,
}: PatientFoodRecallPinActionProps): React.ReactElement {
  const copy = getFoodRecallCopy(locale);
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
          const res = await unpinPatientFoodRecallAction({ patientId });
          if (!res.success) throw new Error(res.messageEn);
        } else {
          const res = await pinPatientFoodRecallAction({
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
        title={copy.messages.approvedOnlyError}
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

      {errorMessage && (
        <span className="absolute bottom-full left-0 mb-1 z-30 px-2 py-1 text-[11px] font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded whitespace-nowrap shadow-xs">
          {errorMessage}
        </span>
      )}

      {showConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl border border-slate-100 space-y-4">
            <h4 className="text-sm font-bold text-slate-900">
              {copy.pinnedCard.unpinConfirmTitle}
            </h4>
            <p className="text-xs text-slate-500 leading-relaxed">
              {copy.pinnedCard.unpinConfirmDesc}
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={isPending}
                onClick={() => setShowConfirm(false)}
                className="px-3 py-1.5 text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
              >
                {copy.pinnedCard.cancel}
              </button>
              <button
                type="button"
                disabled={isPending}
                onClick={handleTogglePin}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-lg transition-colors"
              >
                {isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{copy.pinnedCard.confirm}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
