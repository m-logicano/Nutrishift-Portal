'use client';

import { AssessmentLinkActions } from '@/components/assessments/AssessmentLinkActions';

import React, { useState, useEffect } from 'react';
import type { Appointment, Encounter, Slot } from '@/modules/appointments/types';
import {
  cancelAppointmentAction,
  rescheduleAppointmentAction,
  getAvailableSlotsAction,
  acquireSlotLeaseAction,
  releaseSlotLeaseAction,
} from '@/actions/appointments';
import {
  Calendar,
  Clock,
  Video,
  UserCheck,
  AlertCircle,
  Plus,
  CheckCircle2,
  RotateCcw,
  X,
  Loader2,
} from 'lucide-react';
import * as Dialog from '@radix-ui/react-dialog';
import { formatTime12h } from '@/lib/formatters/time';
import { DateInput } from '@/components/ui/date-input';
import { SequentialTurnCard } from '@/components/appointments/SequentialTurnCard';

interface AppointmentsWidgetProps {
  appointments: Appointment[];
  encounters: Encounter[];
  onBookNew?: () => void;
}

function getTomorrowIsoDate(): string {
  return new Date(Date.now() + 86400000).toISOString().split('T')[0];
}

export function AppointmentsWidget({
  appointments: initialAppointments,
  encounters,
  onBookNew,
}: AppointmentsWidgetProps) {
  const [appointments, setAppointments] = useState<Appointment[]>(initialAppointments);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  // Reschedule Dialog State
  const [reschedulingApt, setReschedulingApt] = useState<Appointment | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState<string>(() => getTomorrowIsoDate());
  const [availableSlots, setAvailableSlots] = useState<Slot[]>([]);
  const [selectedSlot, setSelectedSlot] = useState<Slot | null>(null);
  const [leasedSlotTime, setLeasedSlotTime] = useState<string | null>(null);
  const [rescheduleReason, setRescheduleReason] = useState('');
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [submittingReschedule, setSubmittingReschedule] = useState(false);
  const [dialogError, setDialogError] = useState<string | null>(null);

  // Active / Upcoming appointments
  const upcoming = appointments.filter(
    (a) => a.status === 'Scheduled' || a.status === 'Checked In'
  );

  // Past, Cancelled, No-Show, or Rescheduled appointments
  const pastOrCancelled = appointments.filter(
    (a) => a.status !== 'Scheduled' && a.status !== 'Checked In'
  );

  const handleCancel = async (id: string) => {
    if (!confirm('هل أنت متأكد من رغبتك في إلغاء هذا الموعد؟')) return;

    setCancellingId(id);
    setActionError(null);
    setActionSuccess(null);

    const res = await cancelAppointmentAction(id);
    setCancellingId(null);

    if (res.success) {
      setAppointments((prev) =>
        prev.map((a) => (a.id === id ? { ...a, status: 'Cancelled' as const } : a))
      );
      setActionSuccess('تم إلغاء الموعد بنجاح.');
    } else {
      setActionError(res.error || 'تعذر إلغاء الموعد');
    }
  };

  const handleOpenReschedule = (apt: Appointment) => {
    setReschedulingApt(apt);
    setRescheduleReason('');
    setSelectedSlot(null);
    setLeasedSlotTime(null);
    setDialogError(null);
    setSlotsLoading(true);
    // Default to tomorrow or current date + 1 day
    setRescheduleDate(getTomorrowIsoDate());
  };

  const handleCloseReschedule = async () => {
    if (reschedulingApt && leasedSlotTime) {
      await releaseSlotLeaseAction(
        reschedulingApt.practitionerId,
        rescheduleDate,
        leasedSlotTime
      );
    }
    setReschedulingApt(null);
    setSelectedSlot(null);
    setLeasedSlotTime(null);
    setDialogError(null);
  };

  // Fetch slots whenever dialog is open and date changes
  useEffect(() => {
    if (!reschedulingApt || !rescheduleDate) return;
    let cancelled = false;

    queueMicrotask(() => {
      if (!cancelled) {
        setSlotsLoading(true);
        setDialogError(null);
      }
    });

    getAvailableSlotsAction(
      reschedulingApt.practitionerId,
      rescheduleDate,
      reschedulingApt.durationMinutes || 30
    )
      .then((res) => {
        if (cancelled) return;
        if (res.success) {
          setAvailableSlots(res.slots);
        } else {
          setDialogError(res.error);
        }
      })
      .finally(() => {
        if (!cancelled) setSlotsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [reschedulingApt, rescheduleDate]);

  const handleSelectSlot = async (slot: Slot) => {
    if (!slot.isAvailable || !reschedulingApt) return;

    const timeStr = slot.startTime.split('T')[1].slice(0, 5);

    if (leasedSlotTime && leasedSlotTime !== timeStr) {
      await releaseSlotLeaseAction(
        reschedulingApt.practitionerId,
        rescheduleDate,
        leasedSlotTime
      );
    }

    const res = await acquireSlotLeaseAction(
      reschedulingApt.practitionerId,
      rescheduleDate,
      timeStr,
      reschedulingApt.durationMinutes || 30,
      slot.bookingMode ?? 'time_slotted'
    );
    if (res.success && res.leased) {
      setSelectedSlot(slot);
      setLeasedSlotTime(timeStr);
      setDialogError(null);
    } else {
      setDialogError('هذا الموعد تم حجزه أو حجزه مؤقتاً بواسطة مراجع آخر.');
    }
  };

  const handleConfirmReschedule = async () => {
    if (!reschedulingApt || !selectedSlot) return;

    setSubmittingReschedule(true);
    setDialogError(null);

    const timeStr = selectedSlot.startTime.split('T')[1].slice(0, 5);

    const res = await rescheduleAppointmentAction({
      appointmentId: reschedulingApt.id,
      newDate: rescheduleDate,
      newSlotStartTime: timeStr,
      periodIndex: selectedSlot.periodIndex,
      reason: rescheduleReason.trim() || undefined,
    });

    setSubmittingReschedule(false);

    if (res.success) {
      // Add newly scheduled appointment to upcoming, mark previous as Rescheduled
      setAppointments((prev) => [
        {
          ...reschedulingApt,
          id: res.newAppointmentId,
          appointmentDate: res.newDate,
          appointmentTime: res.newSlotStartTime,
          queueToken: res.bookingSequenceNumber,
          status: 'Scheduled' as const,
        },
        ...prev.map((a) =>
          a.id === reschedulingApt.id
            ? { ...a, status: 'Rescheduled' as const }
            : a
        ),
      ]);
      setActionSuccess(
        `تمت إعادة جدولة الموعد بنجاح إلى تاريخ ${res.newDate} في تمام ${formatTime12h(res.newSlotStartTime, { locale: 'ar' })}`
      );
      setReschedulingApt(null);
    } else {
      setDialogError(res.error || 'فشل إعادة جدولة الموعد');
    }
  };

  return (
    <div className="space-y-6 text-right" dir="rtl">
      {/* Action feedback banners */}
      {actionError && (
        <div className="p-3 bg-red-500/10 border border-red-500/20 text-red-400 rounded-xl text-sm flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{actionError}</span>
        </div>
      )}

      {actionSuccess && (
        <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 rounded-xl text-sm flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{actionSuccess}</span>
        </div>
      )}

      {/* Header with CTA */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-bold text-slate-100 flex items-center gap-2">
            <Calendar className="w-5 h-5 text-[#C59B48]" />
            المواعيد والاستشارات الطبية
          </h3>
          <p className="text-xs text-slate-400 mt-1">
            إدارة جلسات المتابعة التغذوية والاستشارات الإكلينيكية المباشرة
          </p>
        </div>

        {onBookNew && (
          <button
            onClick={onBookNew}
            className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-[#14532d] to-[#166534] hover:from-[#166534] hover:to-[#15803d] text-emerald-100 text-xs font-semibold rounded-xl border border-emerald-500/30 shadow-lg shadow-emerald-950/40 transition-all hover:scale-[1.02]"
          >
            <Plus className="w-4 h-4" />
            حجز موعد جديد
          </button>
        )}
      </div>

      {/* Upcoming Section */}
      <div className="space-y-3">
        <h4 className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
          المواعيد القادمة
        </h4>

        {upcoming.length === 0 ? (
          <div className="p-6 rounded-2xl bg-slate-900/40 border border-slate-800/80 text-center">
            <p className="text-sm text-slate-400">لا توجد مواعيد قادمة مجدولة حالياً.</p>
            {onBookNew && (
              <button
                onClick={onBookNew}
                className="mt-3 text-xs text-[#C59B48] hover:underline font-medium inline-block"
              >
                احجز استشارتك القادمة الآن ←
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {upcoming.map((apt) => (
              <div
                key={apt.id}
                className="p-5 rounded-2xl bg-gradient-to-b from-slate-800/60 to-slate-900/80 border border-slate-700/60 shadow-lg flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <span className={`px-2.5 py-1 text-[11px] font-bold rounded-full ${apt.status === 'Checked In' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 'bg-amber-500/10 text-amber-400 border border-amber-500/20'}`}>
                      {apt.status === 'Checked In' ? 'تم تسجيل الحضور' : 'في الانتظار'}
                    </span>
                    {apt.queueToken && (
                      <span className="px-2 py-0.5 text-[10px] font-mono rounded bg-[#C59B48]/10 text-[#C59B48] border border-[#C59B48]/20">
                        رقم الانتظار: #{apt.queueToken}
                      </span>
                    )}
                  </div>

                  <h5 className="font-bold text-slate-100 text-base mb-1">
                    {apt.serviceName || 'جلسة استشارة تغذية'}
                  </h5>
                  <p className="text-xs text-slate-400 mb-3">
                    الاستشاري: {apt.practitionerName || 'فريق التغذية العلاجية'}
                  </p>

                  <div className="space-y-1.5 text-xs text-slate-300">
                    <div className="flex items-center gap-2">
                      <Calendar className="w-3.5 h-3.5 text-slate-400" />
                      <span>{apt.appointmentDate}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                      <span>
                        {formatTime12h(apt.appointmentTime, { locale: 'ar' })} ({apt.durationMinutes} دقيقة)
                      </span>
                    </div>
                  </div>
                </div>

                {(apt.status === 'Scheduled' || apt.status === 'Checked In' || apt.status === 'Open') && (
                  <div className="mt-3">
                    <AssessmentLinkActions
                      variant="patient-cta"
                      theme="dark"
                      allowWhatsAppDispatch={false}
                      appointmentId={apt.id}
                      patientId={apt.patientId}
                      patientName={apt.patientName}
                      assessmentUrl={apt.assessmentUrl}
                      dispatchStatus={apt.assessmentDispatchStatus}
                    />
                  </div>
                )}

                <div className="mt-4 pt-3 border-t border-slate-700/50 flex flex-wrap items-center justify-between gap-2">
                  {apt.googleMeetLink ? (
                    <a
                      href={apt.googleMeetLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600/20 text-blue-400 hover:bg-blue-600/30 rounded-lg text-xs font-medium border border-blue-500/30 transition-colors"
                    >
                      <Video className="w-3.5 h-3.5" />
                      رابط الجلسة
                    </a>
                  ) : (
                    <span className="text-[11px] text-slate-500">
                      سيظهر رابط الجلسة قبل الموعد
                    </span>
                  )}

                  <div className="flex items-center gap-3">
                    {apt.status === 'Scheduled' && (
                      <button
                        onClick={() => handleOpenReschedule(apt)}
                        className="text-xs text-[#C59B48] hover:text-[#dfb25d] transition-colors flex items-center gap-1 font-medium"
                      >
                        <RotateCcw className="w-3 h-3" />
                        إعادة جدولة
                      </button>
                    )}
                    <button
                      onClick={() => handleCancel(apt.id)}
                      disabled={cancellingId === apt.id}
                      className="text-xs text-red-400 hover:text-red-300 transition-colors disabled:opacity-50"
                    >
                      {cancellingId === apt.id ? 'جاري الإلغاء...' : 'إلغاء الموعد'}
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Past & Archived Appointments Section */}
      {pastOrCancelled.length > 0 && (
        <div className="space-y-3 pt-2">
          <h4 className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
            المواعيد السابقة والملغاة
          </h4>
          <div className="space-y-2">
            {pastOrCancelled.map((apt) => (
              <div
                key={apt.id}
                className="p-4 rounded-xl bg-slate-900/40 border border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:border-slate-700 transition-colors"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-sm text-slate-200">
                      {apt.serviceName || 'جلسة استشارة تغذية'}
                    </span>
                    <span className="text-xs text-slate-500">• {apt.practitionerName}</span>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-slate-400">
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-slate-500" />
                      {apt.appointmentDate}
                    </span>
                    <span>•</span>
                    <span className="flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-slate-500" />
                      {formatTime12h(apt.appointmentTime, { locale: 'ar' })}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  {apt.status === 'No-Show' && (
                    <>
                      <span className="px-2.5 py-0.5 text-[11px] font-bold rounded-full bg-rose-500/10 text-rose-400 border border-rose-500/20">
                        فاتك الموعد
                      </span>
                      <button
                        onClick={() => handleOpenReschedule(apt)}
                        className="px-3 py-1 bg-[#C59B48]/10 hover:bg-[#C59B48]/20 text-[#C59B48] border border-[#C59B48]/30 rounded-lg text-xs font-medium transition-colors flex items-center gap-1"
                      >
                        <RotateCcw className="w-3 h-3" />
                        إعادة جدولة الآن
                      </button>
                    </>
                  )}
                  {apt.status === 'Cancelled' && (
                    <span className="px-2.5 py-0.5 text-[11px] font-bold rounded-full bg-red-500/10 text-red-400 border border-red-500/20">
                      ملغي
                    </span>
                  )}
                  {apt.status === 'Rescheduled' && (
                    <span className="px-2.5 py-0.5 text-[11px] font-bold rounded-full bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                      تمت إعادة الجدولة
                    </span>
                  )}
                  {apt.status === 'Closed' && (
                    <span className="px-2.5 py-0.5 text-[11px] font-bold rounded-full bg-slate-500/10 text-slate-400 border border-slate-500/20">
                      مكتمل
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Encounters History */}
      <div className="space-y-3 pt-2">
        <h4 className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
          سجل الاستشارات السابقة (الزيارات الإكلينيكية)
        </h4>

        {encounters.length === 0 ? (
          <p className="text-xs text-slate-500">لا توجد استشارات سابقة مسجلة في ملفك الطبي بعد.</p>
        ) : (
          <div className="space-y-2">
            {encounters.map((enc) => (
              <div
                key={enc.id}
                className="p-4 rounded-xl bg-slate-900/40 border border-slate-800/80 flex items-center justify-between hover:border-slate-700 transition-colors"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <UserCheck className="w-4 h-4 text-emerald-400" />
                    <span className="font-semibold text-sm text-slate-200">
                      استشارة مع {enc.practitionerName}
                    </span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-800 text-slate-400">
                      {enc.encounterDate}
                    </span>
                  </div>
                  {enc.clinicalNotes && (
                    <p className="text-xs text-slate-400 line-clamp-1 pr-6">
                      {enc.clinicalNotes}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-400 flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                    مكتملة
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Reschedule Modal Dialog */}
      <Dialog.Root open={!!reschedulingApt} onOpenChange={(open) => !open && handleCloseReschedule()}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 animate-fade-in" />
          <Dialog.Content className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[calc(100%-1.5rem)] sm:w-full max-w-lg max-h-[90dvh] overflow-y-auto bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl z-50 text-right animate-scale-up" dir="rtl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-4 mb-4">
              <Dialog.Title className="text-base font-bold text-slate-100 flex items-center gap-2">
                <RotateCcw className="w-4 h-4 text-[#C59B48]" />
                إعادة جدولة الموعد
              </Dialog.Title>
              <Dialog.Close asChild>
                <button
                  onClick={handleCloseReschedule}
                  className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
                >
                  <X className="w-5 h-5" />
                </button>
              </Dialog.Close>
            </div>

            {reschedulingApt && (
              <div className="space-y-4">
                <div className="p-3 bg-slate-800/60 rounded-xl border border-slate-700/50 text-xs text-slate-300">
                  <span className="text-slate-400">الموعد الحالي: </span>
                  <span className="font-semibold text-[#C59B48]">
                    {reschedulingApt.appointmentDate} في تمام {formatTime12h(reschedulingApt.appointmentTime, { locale: 'ar' })}
                  </span>
                  <div className="text-slate-400 mt-1">الخدمة: {reschedulingApt.serviceName}</div>
                </div>

                {dialogError && (
                  <div className="p-3 bg-red-500/10 border border-red-500/20 text-red-400 rounded-xl text-xs flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{dialogError}</span>
                  </div>
                )}

                {/* Date selection */}
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    اختر التاريخ الجديد:
                  </label>
                  <DateInput
                    min={new Date().toISOString().split('T')[0]}
                    value={rescheduleDate}
                    onChange={(e) => {
                      setRescheduleDate(e.target.value);
                      setSelectedSlot(null);
                    }}
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-sm text-slate-100 focus:outline-none focus:border-[#C59B48]"
                  />
                </div>

                {/* Slot selection */}
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    اختر الوقت المناسب:
                  </label>

                  {slotsLoading ? (
                    <div className="py-8 flex flex-col items-center justify-center gap-2 text-slate-400 text-xs">
                      <Loader2 className="w-5 h-5 animate-spin text-[#C59B48]" />
                      <span>جاري فحص المواعيد المتاحة...</span>
                    </div>
                  ) : availableSlots.length === 0 ? (
                    <p className="text-xs text-slate-500 py-4 text-center">
                      لا توجد أوقات متاحة في هذا اليوم. يرجى اختيار تاريخ آخر.
                    </p>
                  ) : (
                    <div className="space-y-3 max-h-56 overflow-y-auto p-1">
                      {availableSlots.some((s) => s.bookingMode === 'sequential') && (
                        <div className="grid grid-cols-1 gap-2">
                          {availableSlots
                            .filter((s) => s.bookingMode === 'sequential')
                            .map((slot) => (
                              <SequentialTurnCard
                                key={`seq-res-${slot.periodIndex ?? slot.startTime}`}
                                slot={slot}
                                isSelected={
                                  selectedSlot?.bookingMode === 'sequential' &&
                                  selectedSlot?.periodIndex === slot.periodIndex
                                }
                                onSelect={handleSelectSlot}
                                locale="ar"
                                variant="dark"
                                isPublic={true}
                              />
                            ))}
                        </div>
                      )}
                      {availableSlots.some((s) => s.bookingMode !== 'sequential') && (
                        <div className="grid grid-cols-4 gap-2">
                          {availableSlots
                            .filter((s) => s.bookingMode !== 'sequential')
                            .map((slot) => {
                              const isSelected = selectedSlot?.startTime === slot.startTime;
                              return (
                                <button
                                  key={slot.startTime}
                                  type="button"
                                  disabled={!slot.isAvailable}
                                  onClick={() => handleSelectSlot(slot)}
                                  className={`py-2 px-1 text-center text-xs rounded-xl font-medium transition-all ${
                                    isSelected
                                      ? 'bg-[#C59B48] text-slate-950 font-bold shadow-md shadow-[#C59B48]/20'
                                      : slot.isAvailable
                                      ? 'bg-slate-800/80 hover:bg-slate-700 text-slate-200 border border-slate-700'
                                      : 'bg-slate-900/40 text-slate-600 border border-slate-800/40 cursor-not-allowed'
                                  }`}
                                >
                                  {formatTime12h(slot.startTime, { locale: 'ar' })}
                                </button>
                              );
                            })}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Reason */}
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    سبب إعادة الجدولة (اختياري):
                  </label>
                  <input
                    type="text"
                    value={rescheduleReason}
                    onChange={(e) => setRescheduleReason(e.target.value)}
                    placeholder="مثال: تغيير في مواعيد العمل أو ظرف طارئ"
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[#C59B48]"
                  />
                </div>

                {/* Submit action */}
                <div className="pt-2 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={handleCloseReschedule}
                    disabled={submittingReschedule}
                    className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold rounded-xl transition-colors"
                  >
                    إلغاء
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmReschedule}
                    disabled={!selectedSlot || submittingReschedule}
                    className="px-5 py-2 bg-gradient-to-r from-[#C59B48] to-[#9A7B38] hover:brightness-110 text-slate-950 text-xs font-bold rounded-xl shadow-lg transition-all disabled:opacity-50 flex items-center gap-1.5"
                  >
                    {submittingReschedule && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>تأكيد الموعد الجديد</span>
                  </button>
                </div>
              </div>
            )}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
