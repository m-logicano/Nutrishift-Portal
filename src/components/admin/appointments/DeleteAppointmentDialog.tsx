'use client';

import React, { useState, useTransition } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Trash2, AlertTriangle, Loader2, X, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { receptionDeleteAppointmentAction } from '@/actions/admin';
import { formatTime12h } from '@/lib/formatters/time';
import { APPOINTMENTS_COPY } from '@/copy/appointments';
import type { AdminUiLocale } from '@/config/locale';
import type { TodayAppointmentItem } from '@/modules/admin/appointment-desk';

export interface DeleteAppointmentDialogProps {
  readonly appointment: TodayAppointmentItem | null;
  readonly onClose: () => void;
  readonly onDeleted: (appointmentId: string) => void;
  readonly locale?: AdminUiLocale;
}

/**
 * Destructive confirmation dialog for permanently deleting a clean, unlinked appointment.
 */
export function DeleteAppointmentDialog({
  appointment,
  onClose,
  onDeleted,
  locale = 'ar',
}: DeleteAppointmentDialogProps): React.ReactElement {
  const isAr = locale === 'ar';
  const dir = isAr ? 'rtl' : 'ltr';
  const copy = (isAr ? APPOINTMENTS_COPY.ar : APPOINTMENTS_COPY.en).lifecycleActions.deleteDialog;

  const [reason, setReason] = useState<string>(copy.defaultReason);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [prevApptId, setPrevApptId] = useState(appointment?.id);
  const [isPending, startTransition] = useTransition();

  if (appointment?.id !== prevApptId) {
    setPrevApptId(appointment?.id);
    setReason(copy.defaultReason);
    setErrorMessage(null);
  }

  const handleConfirm = () => {
    if (!appointment) return;
    setErrorMessage(null);

    startTransition(async () => {
      const res = await receptionDeleteAppointmentAction(
        appointment.id,
        reason.trim() || undefined
      );
      if (res.success) {
        onDeleted(appointment.id);
      } else {
        setErrorMessage(res.error || copy.errorFallback);
      }
    });
  };

  return (
    <Dialog.Root open={Boolean(appointment)} onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-slate-950/45 backdrop-blur-xs z-50 animate-in fade-in" />
        <Dialog.Content
          dir={dir}
          className="fixed left-1/2 top-1/2 z-50 w-[95vw] max-w-lg -translate-x-1/2 -translate-y-1/2 bg-white rounded-[24px] shadow-2xl ring-1 ring-rose-200 overflow-hidden focus:outline-none animate-in fade-in zoom-in-95"
        >
          {/* Header */}
          <div className="bg-white px-6 py-4 border-b border-rose-100 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-rose-100 text-rose-700 border border-rose-200 flex items-center justify-center shrink-0">
                <Trash2 className="w-4.5 h-4.5" />
              </div>
              <div>
                <Dialog.Title className="text-base font-bold text-rose-900 leading-snug">
                  {appointment ? copy.title(appointment.id) : ''}
                </Dialog.Title>
                <Dialog.Description className="text-xs text-slate-500 mt-0.5">
                  {copy.subtitle}
                </Dialog.Description>
              </div>
            </div>
            <Dialog.Close asChild>
              <button
                type="button"
                className="text-slate-400 hover:text-slate-700 p-1.5 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
                aria-label={copy.cancelBtn}
              >
                <X className="w-4 h-4" />
              </button>
            </Dialog.Close>
          </div>

          {appointment && (
            <>
              <div className="p-5 sm:p-6 space-y-4">
                <div
                  role="alert"
                  className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-950 flex items-start gap-2.5"
                >
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <div className="space-y-0.5">
                    <div className="font-bold">{copy.warningTitle}</div>
                    <p className="text-rose-900/90 leading-relaxed">{copy.warningDesc}</p>
                  </div>
                </div>

                {/* Recap Box */}
                <div className="rounded-xl bg-[#F9F8F6] border border-[#E6EAE7] p-3.5 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500">{copy.patientLabel}</span>
                    <span className="font-bold text-[#1C3B2B]">{appointment.patientName}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500">{copy.dateTimeLabel}</span>
                    <span className="font-mono font-semibold text-slate-800">
                      {appointment.appointmentDate} ·{' '}
                      {formatTime12h(appointment.appointmentTime, { locale })}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500">{copy.statusLabel}</span>
                    <span className="font-semibold text-slate-800">{appointment.status}</span>
                  </div>
                </div>

                {/* Audit Reason */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700 block">
                    {copy.reasonLabel}
                  </label>
                  <input
                    type="text"
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder={copy.reasonPlaceholder}
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-[#F9F8F6] focus:bg-white text-xs text-slate-900 focus:outline-none focus:border-rose-500 focus:ring-2 focus:ring-rose-500/15 transition-colors"
                  />
                </div>

                {errorMessage && (
                  <div
                    role="alert"
                    className="p-3 rounded-xl bg-rose-50 border border-rose-300 text-xs font-semibold text-rose-800 flex items-center gap-2"
                  >
                    <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                    <span>{errorMessage}</span>
                  </div>
                )}
              </div>

              <div className="p-4 bg-[#F9F8F6] border-t border-[#E6EAE7] flex items-center justify-end gap-2.5">
                <Button
                  type="button"
                  variant="outline"
                  disabled={isPending}
                  onClick={onClose}
                  className="h-9 px-4 rounded-xl text-xs font-semibold border-slate-200 bg-white hover:bg-slate-50 cursor-pointer"
                >
                  {copy.cancelBtn}
                </Button>
                <Button
                  type="button"
                  disabled={isPending}
                  onClick={handleConfirm}
                  className="h-9 px-5 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white gap-2 cursor-pointer"
                >
                  {isPending ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>{copy.submittingBtn}</span>
                    </>
                  ) : (
                    <span>{copy.confirmBtn}</span>
                  )}
                </Button>
              </div>
            </>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
