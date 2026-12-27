'use client';

import React, { useState, useTransition } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { CalendarClock, Loader2, X, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ReceptionSlotGrid } from '@/components/admin/ReceptionSlotGrid';
import { receptionRescheduleAppointmentAction } from '@/actions/admin';
import { formatTime12h } from '@/lib/formatters/time';
import { APPOINTMENTS_COPY } from '@/copy/appointments';
import type { AdminUiLocale } from '@/config/locale';
import type { TodayAppointmentItem } from '@/modules/admin/appointment-desk';
import type { Slot } from '@/modules/appointments/types';

export interface RescheduleAppointmentDialogProps {
  readonly appointment: TodayAppointmentItem | null;
  readonly onClose: () => void;
  readonly onRescheduled: (params: { appointmentId: string; newDate: string }) => void;
  readonly locale?: AdminUiLocale;
}

/**
 * Reusable light-clinical dialog for rescheduling an appointment from the directory.
 */
export function RescheduleAppointmentDialog({
  appointment,
  onClose,
  onRescheduled,
  locale = 'ar',
}: RescheduleAppointmentDialogProps): React.ReactElement {
  const isAr = locale === 'ar';
  const dir = isAr ? 'rtl' : 'ltr';
  const copy = (isAr ? APPOINTMENTS_COPY.ar : APPOINTMENTS_COPY.en).lifecycleActions.rescheduleDialog;

  const [newDate, setNewDate] = useState(appointment?.appointmentDate || '');
  const [newSlot, setNewSlot] = useState<string | null>(null);
  const [newSlotMeta, setNewSlotMeta] = useState<Slot | null>(null);
  const [reason, setReason] = useState<string>(copy.defaultReason);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [prevApptId, setPrevApptId] = useState(appointment?.id);
  const [isPending, startTransition] = useTransition();

  if (appointment?.id !== prevApptId) {
    setPrevApptId(appointment?.id);
    setNewDate(appointment?.appointmentDate || '');
    setNewSlot(null);
    setNewSlotMeta(null);
    setReason(copy.defaultReason);
    setErrorMessage(null);
  }

  const handleConfirm = () => {
    if (!appointment || !newSlot || !newDate) return;
    setErrorMessage(null);

    startTransition(async () => {
      const res = await receptionRescheduleAppointmentAction({
        appointmentId: appointment.id,
        newDate,
        newSlotStartTime: newSlot,
        periodIndex: newSlotMeta?.periodIndex,
        reason: reason.trim() || undefined,
      });

      if (res.success) {
        onRescheduled({ appointmentId: appointment.id, newDate: res.newDate });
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
          className="fixed left-1/2 top-1/2 z-50 w-[95vw] max-w-2xl -translate-x-1/2 -translate-y-1/2 bg-white rounded-[24px] shadow-2xl ring-1 ring-[#C59B48]/25 overflow-hidden max-h-[90vh] flex flex-col focus:outline-none animate-in fade-in zoom-in-95"
        >
          {/* Clinical Header */}
          <div className="bg-gradient-to-l from-[#163022] via-[#1C3B2B] to-[#27503B] px-6 py-4 border-b border-[#C59B48]/30 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-[#C59B48]/20 text-[#E7C67A] border border-[#C59B48]/40 flex items-center justify-center shrink-0">
                <CalendarClock className="w-4.5 h-4.5" />
              </div>
              <div>
                <Dialog.Title className="text-base font-bold text-white leading-snug">
                  {appointment ? copy.title(appointment.id) : ''}
                </Dialog.Title>
                <Dialog.Description className="text-xs text-emerald-100/80 mt-0.5">
                  {appointment ? copy.subtitle(appointment.patientName) : ''}
                </Dialog.Description>
              </div>
            </div>
            <Dialog.Close asChild>
              <button
                type="button"
                className="text-emerald-100/70 hover:text-white p-1.5 rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
                aria-label={copy.cancelBtn}
              >
                <X className="w-4 h-4" />
              </button>
            </Dialog.Close>
          </div>

          {appointment && (
            <>
              <div className="p-5 sm:p-6 space-y-5 overflow-y-auto flex-1">
                {/* Current Snapshot */}
                <div className="p-3.5 rounded-xl bg-[#F9F8F6] border border-[#E6EAE7] text-xs flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <span className="text-slate-500 block mb-0.5">{copy.currentSlotLabel}</span>
                    <span className="font-bold font-mono text-[#1C3B2B]">
                      {appointment.appointmentDate} ·{' '}
                      {formatTime12h(appointment.appointmentTime, { locale })}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block mb-0.5">{copy.doctorLabel}</span>
                    <span className="font-semibold text-slate-800">{appointment.practitionerName}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block mb-0.5">{copy.serviceLabel}</span>
                    <span className="font-semibold text-slate-800">
                      {appointment.serviceName || appointment.appointmentType || '—'} (
                      {copy.durationMinutes(appointment.duration ?? 30)})
                    </span>
                  </div>
                </div>

                {/* Slot Picker */}
                {appointment.practitionerId && (
                  <div className="space-y-2.5">
                    <div className="text-xs font-bold text-[#1C3B2B]">{copy.selectSlotPrompt}</div>
                    <ReceptionSlotGrid
                      practitionerId={appointment.practitionerId}
                      durationMinutes={appointment.duration ?? 30}
                      selectedDate={newDate}
                      onDateChange={setNewDate}
                      selectedSlot={newSlot}
                      onSlotSelect={setNewSlot}
                      onSlotMetaSelect={setNewSlotMeta}
                    />
                  </div>
                )}

                {/* Reason */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700 block">
                    {copy.reasonLabel}
                  </label>
                  <input
                    type="text"
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder={copy.reasonPlaceholder}
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-[#F9F8F6] focus:bg-white text-xs text-slate-900 focus:outline-none focus:border-[#1C3B2B] focus:ring-2 focus:ring-[#1C3B2B]/15 transition-colors"
                  />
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

              <div className="p-4 bg-[#F9F8F6] border-t border-[#E6EAE7] flex items-center justify-end gap-2.5 shrink-0">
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
                  disabled={isPending || !newSlot || !appointment.practitionerId}
                  onClick={handleConfirm}
                  className="h-9 px-5 rounded-xl text-xs font-bold bg-[#1C3B2B] hover:bg-[#12251B] text-white gap-2 cursor-pointer"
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
