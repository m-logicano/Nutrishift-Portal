'use client';

import React, { useState, useTransition } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { XCircle, AlertTriangle, Loader2, X, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { receptionCancelAppointmentAction } from '@/actions/admin';
import { APPOINTMENTS_COPY } from '@/copy/appointments';
import type { AdminUiLocale } from '@/config/locale';
import type { TodayAppointmentItem } from '@/modules/admin/appointment-desk';
import { hasAppointmentFinancialTrail } from '@/modules/appointments/domain/appointment-lifecycle-policy';

type CancelPresetKey = 'mistake' | 'patientRequest' | 'conflict' | 'other';

export interface CancelAppointmentDialogProps {
  readonly appointment: TodayAppointmentItem | null;
  readonly onClose: () => void;
  readonly onCancelled: (appointmentId: string) => void;
  readonly locale?: AdminUiLocale;
}

/**
 * Confirmation dialog for operational appointment cancellation.
 * Warns reception loudly when a financial trail (invoice/payment/insurance) exists.
 */
export function CancelAppointmentDialog({
  appointment,
  onClose,
  onCancelled,
  locale = 'ar',
}: CancelAppointmentDialogProps): React.ReactElement {
  const isAr = locale === 'ar';
  const dir = isAr ? 'rtl' : 'ltr';
  const copy = (isAr ? APPOINTMENTS_COPY.ar : APPOINTMENTS_COPY.en).lifecycleActions.cancelDialog;

  const [preset, setPreset] = useState<CancelPresetKey>('patientRequest');
  const [customReason, setCustomReason] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [prevApptId, setPrevApptId] = useState(appointment?.id);
  const [isPending, startTransition] = useTransition();

  if (appointment?.id !== prevApptId) {
    setPrevApptId(appointment?.id);
    setPreset('patientRequest');
    setCustomReason('');
    setErrorMessage(null);
  }

  const hasFinancialWarning = appointment
    ? hasAppointmentFinancialTrail({
        status: appointment.status,
        paymentStatus: appointment.paymentStatus,
        paidAmount: appointment.paidAmount,
        refSalesInvoice: appointment.refSalesInvoice,
      })
    : false;

  const handleConfirm = () => {
    if (!appointment) return;
    setErrorMessage(null);
    const resolvedReason =
      preset === 'other'
        ? customReason.trim() || copy.presets.other
        : copy.presets[preset];

    startTransition(async () => {
      const res = await receptionCancelAppointmentAction(appointment.id, resolvedReason);
      if (res.success) {
        onCancelled(appointment.id);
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
          className="fixed left-1/2 top-1/2 z-50 w-[95vw] max-w-lg -translate-x-1/2 -translate-y-1/2 bg-white rounded-[24px] shadow-2xl ring-1 ring-[#C59B48]/25 overflow-hidden focus:outline-none animate-in fade-in zoom-in-95"
        >
          {/* Header */}
          <div className="bg-white px-6 py-4 border-b border-[#E6EAE7] flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-800 border border-amber-200 flex items-center justify-center shrink-0">
                <XCircle className="w-4.5 h-4.5" />
              </div>
              <div>
                <Dialog.Title className="text-base font-bold text-[#1C3B2B] leading-snug">
                  {appointment ? copy.title(appointment.id) : ''}
                </Dialog.Title>
                <Dialog.Description className="text-xs text-slate-500 mt-0.5">
                  {appointment ? copy.subtitle(appointment.patientName) : ''}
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
                <div className="p-3 rounded-xl bg-[#F9F8F6] border border-[#E6EAE7] text-xs text-slate-700 leading-relaxed">
                  {copy.infoNotice}
                </div>

                {hasFinancialWarning && (
                  <div
                    role="alert"
                    className="p-3.5 rounded-xl bg-amber-50 border border-amber-300 text-xs text-amber-950 flex items-start gap-2.5"
                  >
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <div className="space-y-0.5">
                      <div className="font-bold">{copy.financialWarningTitle}</div>
                      <p className="text-amber-900/90 leading-relaxed">
                        {copy.financialWarningDesc}
                      </p>
                    </div>
                  </div>
                )}

                <div className="space-y-2">
                  <label className="text-xs font-bold text-[#1C3B2B] block">
                    {copy.reasonLabel}
                  </label>
                  <div className="space-y-1.5">
                    {(['patientRequest', 'mistake', 'conflict', 'other'] as const).map((key) => (
                      <label
                        key={key}
                        className="flex items-center gap-2.5 p-2.5 rounded-xl border border-slate-200 hover:border-[#C59B48]/60 hover:bg-[#F9F8F6] cursor-pointer text-xs font-medium text-slate-800 transition-colors"
                      >
                        <input
                          type="radio"
                          name="appointmentCancelReason"
                          checked={preset === key}
                          onChange={() => setPreset(key)}
                          className="accent-[#1C3B2B] w-3.5 h-3.5"
                        />
                        <span>{copy.presets[key]}</span>
                      </label>
                    ))}
                  </div>

                  {preset === 'other' && (
                    <textarea
                      value={customReason}
                      onChange={(e) => setCustomReason(e.target.value)}
                      placeholder={copy.customReasonPlaceholder}
                      rows={2}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-[#F9F8F6] focus:bg-white text-xs text-slate-900 focus:outline-none focus:border-[#1C3B2B] focus:ring-2 focus:ring-[#1C3B2B]/15 resize-none"
                    />
                  )}
                </div>

                {errorMessage && (
                  <div
                    role="alert"
                    className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-800 flex items-center gap-2"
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
                  className="h-9 px-5 rounded-xl text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white gap-2 cursor-pointer"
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
