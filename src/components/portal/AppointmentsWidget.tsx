'use client';

import { AssessmentLinkActions } from '@/components/assessments/AssessmentLinkActions';

import React, { useState, useEffect, useMemo } from 'react';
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
import { getClinicToday } from '@/lib/timezone';
import { DateInput } from '@/components/ui/date-input';
import { SequentialTurnCard } from '@/components/appointments/SequentialTurnCard';
import { APPOINTMENTS_COPY } from '@/copy/appointments';
import { PortalPathwayCard } from '@/components/portal/PortalPathwayCard';
import { canRescheduleAppointment } from '@/modules/appointments/domain/appointment.types';
import {
  detectPortalAppointmentPathway,
  partitionPortalAppointments,
  type PathwayPendingAssessmentInput,
  type PathwayVitalInput,
} from '@/modules/appointments/domain/portal-appointment-pathway';

interface AppointmentsWidgetProps {
  appointments: Appointment[];
  encounters: Encounter[];
  vitalSigns?: PathwayVitalInput[];
  pendingAssessment?: PathwayPendingAssessmentInput | null;
  showPathway?: boolean;
  today?: string;
  locale?: 'ar' | 'en';
  onOpenMeasurementModal?: () => void;
  onBookNew?: () => void;
  onAppointmentCancelled?: (appointmentId: string) => void;
  onAppointmentRescheduled?: (oldAppointmentId: string, newAppointment: Appointment) => void;
}

function getTomorrowIsoDate(): string {
  return getClinicToday(Date.now() + 86_400_000);
}

export function AppointmentsWidget({
  appointments: incomingAppointments,
  encounters,
  vitalSigns = [],
  pendingAssessment = null,
  showPathway = false,
  today,
  locale = 'ar',
  onOpenMeasurementModal,
  onBookNew,
  onAppointmentCancelled,
  onAppointmentRescheduled,
}: AppointmentsWidgetProps) {
  const clinicToday = today ?? getClinicToday();
  const isAr = locale !== 'en';
  const copy = APPOINTMENTS_COPY[isAr ? 'ar' : 'en'].portalWidget;

  const [statusOverrides, setStatusOverrides] = useState<Record<string, Appointment['status']>>({});
  const [localRescheduled, setLocalRescheduled] = useState<Appointment[]>([]);
  const [confirmCancelApt, setConfirmCancelApt] = useState<Appointment | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  // Merge incoming appointments with local cancel/reschedule overrides so newly booked items appear immediately
  const appointments = useMemo(() => {
    const seen = new Set<string>();
    const merged: Appointment[] = [];
    for (const apt of [...localRescheduled, ...incomingAppointments]) {
      if (seen.has(apt.id)) continue;
      seen.add(apt.id);
      const override = statusOverrides[apt.id];
      merged.push(override ? { ...apt, status: override } : apt);
    }
    return merged;
  }, [incomingAppointments, localRescheduled, statusOverrides]);

  const pathwayState = useMemo(
    () =>
      showPathway
        ? detectPortalAppointmentPathway({
            appointments,
            vitalSigns,
            pendingAssessment,
            today: clinicToday,
          })
        : null,
    [showPathway, appointments, vitalSigns, pendingAssessment, clinicToday]
  );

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

  // Partition by BOTH active status AND clinic calendar date (>= clinicToday)
  const { upcoming, pastOrCancelled } = useMemo(
    () => partitionPortalAppointments(appointments, clinicToday),
    [appointments, clinicToday]
  );

  const handleConfirmCancel = async () => {
    if (!confirmCancelApt) return;
    const id = confirmCancelApt.id;

    setCancellingId(id);
    setActionError(null);
    setActionSuccess(null);

    const res = await cancelAppointmentAction(id);
    setCancellingId(null);
    setConfirmCancelApt(null);

    if (res.success) {
      setStatusOverrides((prev) => ({ ...prev, [id]: 'Cancelled' }));
      setActionSuccess(copy.cancelSuccess);
      onAppointmentCancelled?.(id);
    } else {
      setActionError(res.error || copy.cancelFailed);
    }
  };

  const handleOpenReschedule = (apt: Appointment) => {
    setReschedulingApt(apt);
    setRescheduleReason('');
    setSelectedSlot(null);
    setLeasedSlotTime(null);
    setDialogError(null);
    setSlotsLoading(true);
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
      reschedulingApt.durationMinutes || 30,
      isAr ? 'ar' : 'en'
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
  }, [reschedulingApt, rescheduleDate, isAr]);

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
      setDialogError(copy.slotAlreadyHeld);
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
      const nextAppointment: Appointment = {
        ...reschedulingApt,
        id: res.newAppointmentId,
        appointmentDate: res.newDate,
        appointmentTime: res.newSlotStartTime,
        queueToken: res.bookingSequenceNumber,
        status: 'Scheduled' as const,
      };
      setLocalRescheduled((prev) => [
        nextAppointment,
        ...prev.filter((a) => a.id !== res.newAppointmentId),
      ]);
      setStatusOverrides((prev) => ({ ...prev, [reschedulingApt.id]: 'Rescheduled' }));
      setActionSuccess(
        copy.rescheduleSuccess(
          res.newDate,
          formatTime12h(res.newSlotStartTime, { locale: isAr ? 'ar' : 'en' })
        )
      );
      onAppointmentRescheduled?.(reschedulingApt.id, nextAppointment);
      setReschedulingApt(null);
    } else {
      setDialogError(res.error || copy.rescheduleFailed);
    }
  };

  return (
    <div className={`space-y-6 ${isAr ? 'text-right' : 'text-left'}`} dir={isAr ? 'rtl' : 'ltr'}>
      {/* Action feedback banners */}
      {actionError && (
        <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl text-sm flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{actionError}</span>
        </div>
      )}

      {actionSuccess && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-sm flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{actionSuccess}</span>
        </div>
      )}

      {pathwayState && (
        <PortalPathwayCard
          pathway={pathwayState}
          locale={isAr ? 'ar' : 'en'}
          onOpenMeasurementModal={onOpenMeasurementModal}
          onBookNew={onBookNew}
          onReschedule={handleOpenReschedule}
        />
      )}

      {/* Header with CTA */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#E6EAE7]">
        <div>
          <h3 className="text-lg font-extrabold text-[#1C3B2B] flex items-center gap-2 m-0">
            <Calendar className="w-5 h-5 text-[#C59B48] shrink-0" />
            {copy.title}
          </h3>
          <p className="text-sm text-[#56685E] mt-1 m-0">
            {copy.subtitle}
          </p>
        </div>

        {onBookNew && (
          <button
            type="button"
            data-testid="appointments-book-new-btn"
            onClick={onBookNew}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#1C3B2B] hover:bg-[#12251B] text-white text-sm font-bold rounded-xl shadow-sm transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4 shrink-0" />
            {copy.bookNewBtn}
          </button>
        )}
      </div>

      {/* Upcoming Section */}
      <div className="space-y-3">
        <h4 className="text-sm font-bold text-[#1C3B2B] m-0">
          {copy.upcomingTitle}
        </h4>

        {upcoming.length === 0 ? (
          <div className="p-6 rounded-2xl bg-[#F9F8F6] border border-dashed border-[#D3DBD5] text-center">
            <p className="text-sm font-medium text-[#56685E] m-0">{copy.emptyUpcoming}</p>
            {onBookNew && (
              <button
                type="button"
                onClick={onBookNew}
                className="mt-3 text-sm text-[#9A7B38] hover:text-[#1C3B2B] hover:underline font-bold inline-block cursor-pointer"
              >
                {copy.bookNowLink}
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {upcoming.map((apt) => (
              <div
                key={apt.id}
                className="p-5 rounded-2xl bg-white border border-[#E6EAE7] shadow-sm hover:border-[#C59B48]/50 transition-colors flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className={`px-2.5 py-1 text-[11px] font-bold rounded-full border ${
                      apt.status === 'In Examination'
                        ? 'bg-sky-50 text-sky-800 border-sky-200'
                        : apt.status === 'Checked In'
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                          : 'bg-amber-50 text-amber-800 border-amber-200'
                    }`}>
                      {apt.status === 'In Examination'
                        ? copy.statusInExamination
                        : apt.status === 'Checked In'
                          ? copy.statusCheckedIn
                          : copy.statusWaiting}
                    </span>
                    {apt.queueToken && (
                      <span className="px-2 py-0.5 text-[11px] font-mono font-bold rounded-md bg-[#C59B48]/10 text-[#9A7B38] border border-[#C59B48]/30">
                        {copy.queueTokenPrefix} #{apt.queueToken}
                      </span>
                    )}
                  </div>

                  <h5 className="font-bold text-[#1C3B2B] text-base mb-1">
                    {apt.serviceName || copy.defaultService}
                  </h5>
                  <p className="text-xs text-[#56685E] mb-3">
                    {copy.practitionerPrefix} {apt.practitionerName || copy.defaultPractitioner}
                  </p>

                  <div className="space-y-1.5 text-xs text-slate-700 font-medium">
                    <div className="flex items-center gap-2">
                      <Calendar className="w-3.5 h-3.5 text-[#56685E]" />
                      <span>{apt.appointmentDate}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Clock className="w-3.5 h-3.5 text-[#56685E]" />
                      <span>
                        {formatTime12h(apt.appointmentTime, { locale: isAr ? 'ar' : 'en' })} ({apt.durationMinutes} {copy.minutesUnit})
                      </span>
                    </div>
                  </div>
                </div>

                {(apt.status === 'Scheduled' || apt.status === 'Checked In' || apt.status === 'Open') && (
                  <div className="mt-3">
                    <AssessmentLinkActions
                      variant="patient-cta"
                      theme="light"
                      allowWhatsAppDispatch={false}
                      locale={isAr ? 'ar' : 'en'}
                      appointmentId={apt.id}
                      patientId={apt.patientId}
                      patientName={apt.patientName}
                      assessmentUrl={apt.assessmentUrl}
                      dispatchStatus={apt.assessmentDispatchStatus}
                    />
                  </div>
                )}

                <div className="mt-4 pt-3 border-t border-[#E6EAE7] flex flex-wrap items-center justify-between gap-2">
                  {apt.googleMeetLink ? (
                    <a
                      href={apt.googleMeetLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-[#1C3B2B]/5 text-[#1C3B2B] hover:bg-[#1C3B2B]/10 rounded-lg text-xs font-bold border border-[#1C3B2B]/20 transition-colors"
                    >
                      <Video className="w-3.5 h-3.5" />
                      {copy.sessionLinkBtn}
                    </a>
                  ) : (
                    <span className="text-[11px] text-[#56685E]">
                      {copy.sessionLinkPending}
                    </span>
                  )}

                  <div className="flex items-center gap-3">
                    {(apt.status === 'Scheduled' || apt.status === 'Open') && (
                      <button
                        type="button"
                        onClick={() => handleOpenReschedule(apt)}
                        className="text-xs text-[#9A7B38] hover:text-[#1C3B2B] transition-colors flex items-center gap-1 font-bold cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                        {copy.rescheduleBtn}
                      </button>
                    )}
                    {apt.status !== 'In Examination' && (
                      <button
                        type="button"
                        onClick={() => setConfirmCancelApt(apt)}
                        disabled={cancellingId === apt.id}
                        className="text-xs text-rose-600 hover:text-rose-700 font-semibold transition-colors disabled:opacity-50 cursor-pointer"
                      >
                        {cancellingId === apt.id ? copy.cancellingBtn : copy.cancelBtn}
                      </button>
                    )}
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
          <h4 className="text-sm font-bold text-[#1C3B2B] m-0">
            {copy.pastTitle}
          </h4>
          <div className="space-y-2">
            {pastOrCancelled.map((apt) => (
              <div
                key={apt.id}
                className="p-4 rounded-xl bg-[#F9F8F6] border border-[#E6EAE7] flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:border-[#C59B48]/40 transition-colors"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-sm text-[#1C3B2B]">
                      {apt.serviceName || copy.defaultService}
                    </span>
                    <span className="text-xs text-[#56685E]">• {apt.practitionerName}</span>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-[#56685E]">
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-[#56685E]" />
                      {apt.appointmentDate}
                    </span>
                    <span>•</span>
                    <span className="flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-[#56685E]" />
                      {formatTime12h(apt.appointmentTime, { locale: isAr ? 'ar' : 'en' })}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-3 flex-wrap">
                  {(apt.status === 'Scheduled' || apt.status === 'Open') && (
                    <span className="px-2.5 py-0.5 text-[11px] font-bold rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                      {copy.statusOverdueWaiting}
                    </span>
                  )}
                  {apt.status === 'Checked In' && (
                    <span className="px-2.5 py-0.5 text-[11px] font-bold rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                      {copy.statusOverdueCheckedIn}
                    </span>
                  )}
                  {apt.status === 'In Examination' && (
                    <span className="px-2.5 py-0.5 text-[11px] font-bold rounded-full bg-sky-50 text-sky-800 border border-sky-200">
                      {copy.statusOverdueInExamination}
                    </span>
                  )}
                  {apt.status === 'No-Show' && (
                    <span className="px-2.5 py-0.5 text-[11px] font-bold rounded-full bg-rose-50 text-rose-700 border border-rose-200">
                      {copy.statusNoShow}
                    </span>
                  )}
                  {canRescheduleAppointment(apt.status) && (
                    <button
                      type="button"
                      onClick={() => handleOpenReschedule(apt)}
                      className="px-3 py-1 bg-[#C59B48]/15 hover:bg-[#C59B48]/25 text-[#8A6D2F] border border-[#C59B48]/40 rounded-lg text-xs font-bold transition-colors flex items-center gap-1 cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      {copy.rescheduleNowBtn}
                    </button>
                  )}
                  {apt.status === 'Cancelled' && (
                    <span className="px-2.5 py-0.5 text-[11px] font-bold rounded-full bg-red-50 text-red-700 border border-red-200">
                      {copy.statusCancelled}
                    </span>
                  )}
                  {apt.status === 'Rescheduled' && (
                    <span className="px-2.5 py-0.5 text-[11px] font-bold rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                      {copy.statusRescheduled}
                    </span>
                  )}
                  {apt.status === 'Closed' && (
                    <span className="px-2.5 py-0.5 text-[11px] font-bold rounded-full bg-slate-100 text-slate-700 border border-slate-200">
                      {copy.statusClosed}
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
        <h4 className="text-sm font-bold text-[#1C3B2B] m-0">
          {copy.encountersTitle}
        </h4>

        {encounters.length === 0 ? (
          <div className="p-4 rounded-xl bg-[#F9F8F6] border border-[#E6EAE7] text-center">
            <p className="text-sm text-[#56685E] m-0">{copy.emptyEncounters}</p>
          </div>
        ) : (
          <div className="space-y-2">
            {encounters.map((enc) => (
              <div
                key={enc.id}
                className="p-4 rounded-xl bg-[#F9F8F6] border border-[#E6EAE7] flex items-center justify-between gap-3 hover:border-[#C59B48]/40 transition-colors"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <UserCheck className="w-4 h-4 text-emerald-700 shrink-0" />
                    <span className="font-bold text-sm text-[#1C3B2B]">
                      {copy.encounterWithPrefix} {enc.practitionerName}
                    </span>
                    <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-white border border-[#E6EAE7] text-[#56685E]">
                      {enc.encounterDate}
                    </span>
                  </div>
                  {enc.clinicalNotes && (
                    <p className="text-xs text-slate-600 line-clamp-1 ps-6 m-0">
                      {enc.clinicalNotes}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-xs font-semibold text-emerald-700 flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                    {copy.encounterCompleted}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Cancel Confirmation Dialog */}
      <Dialog.Root
        open={Boolean(confirmCancelApt)}
        onOpenChange={(open) => !open && !cancellingId && setConfirmCancelApt(null)}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 bg-[#12251B]/50 backdrop-blur-sm z-50 animate-fade-in" />
          <Dialog.Content
            className={`fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[calc(100%-1.5rem)] sm:w-full max-w-md max-h-[90dvh] overflow-y-auto bg-white border border-[#E6EAE7] ring-1 ring-[#C59B48]/25 rounded-[24px] p-6 shadow-2xl z-50 ${isAr ? 'text-right' : 'text-left'} animate-scale-up`}
            dir={isAr ? 'rtl' : 'ltr'}
          >
            <div className="flex items-center justify-between border-b border-[#E6EAE7] pb-3 mb-4">
              <Dialog.Title className="text-base font-extrabold text-[#1C3B2B] flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600" />
                {copy.cancelDialogTitle}
              </Dialog.Title>
              <Dialog.Close asChild>
                <button
                  type="button"
                  disabled={Boolean(cancellingId)}
                  onClick={() => setConfirmCancelApt(null)}
                  className="p-1.5 rounded-lg text-[#56685E] hover:text-[#1C3B2B] hover:bg-[#F9F8F6] transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </Dialog.Close>
            </div>

            <p className="text-sm text-slate-600 leading-relaxed mb-4">
              {copy.cancelDialogDesc}
            </p>

            {confirmCancelApt && (
              <div className="p-3 bg-[#F9F8F6] rounded-xl border border-[#E6EAE7] text-xs text-slate-700 mb-5 space-y-1">
                <div className="font-bold text-[#1C3B2B]">
                  {confirmCancelApt.serviceName || copy.defaultService}
                </div>
                <div className="text-[#56685E]">
                  {confirmCancelApt.appointmentDate} •{' '}
                  {formatTime12h(confirmCancelApt.appointmentTime, { locale: isAr ? 'ar' : 'en' })}
                </div>
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E6EAE7]">
              <button
                type="button"
                disabled={Boolean(cancellingId)}
                onClick={() => setConfirmCancelApt(null)}
                className="px-4 py-2 bg-[#F9F8F6] hover:bg-[#E6EAE7] text-[#334155] border border-[#D3DBD5] text-xs font-bold rounded-xl transition-colors cursor-pointer"
              >
                {copy.cancelDialogKeepBtn}
              </button>
              <button
                type="button"
                disabled={Boolean(cancellingId)}
                onClick={handleConfirmCancel}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl shadow-sm transition-colors disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
              >
                {cancellingId && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{copy.cancelDialogConfirmBtn}</span>
              </button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      {/* Reschedule Modal Dialog */}
      <Dialog.Root open={!!reschedulingApt} onOpenChange={(open) => !open && handleCloseReschedule()}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 bg-[#12251B]/50 backdrop-blur-sm z-50 animate-fade-in" />
          <Dialog.Content
            className={`fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[calc(100%-1.5rem)] sm:w-full max-w-lg max-h-[90dvh] overflow-y-auto bg-white border border-[#E6EAE7] ring-1 ring-[#C59B48]/25 rounded-[24px] p-6 shadow-2xl z-50 ${isAr ? 'text-right' : 'text-left'} animate-scale-up`}
            dir={isAr ? 'rtl' : 'ltr'}
          >
            <div className="flex items-center justify-between border-b border-[#E6EAE7] pb-4 mb-4">
              <Dialog.Title className="text-base font-extrabold text-[#1C3B2B] flex items-center gap-2">
                <RotateCcw className="w-4 h-4 text-[#C59B48]" />
                {copy.rescheduleDialogTitle}
              </Dialog.Title>
              <Dialog.Close asChild>
                <button
                  type="button"
                  onClick={handleCloseReschedule}
                  className="p-1.5 rounded-lg text-[#56685E] hover:text-[#1C3B2B] hover:bg-[#F9F8F6] transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </Dialog.Close>
            </div>

            {reschedulingApt && (
              <div className="space-y-4">
                <div className="p-3 bg-[#F9F8F6] rounded-xl border border-[#E6EAE7] text-xs text-slate-700">
                  <span className="text-[#56685E]">{copy.currentAppointmentLabel} </span>
                  <span className="font-bold text-[#9A7B38]">
                    {reschedulingApt.appointmentDate} {copy.atTimeConnector}{' '}
                    {formatTime12h(reschedulingApt.appointmentTime, { locale: isAr ? 'ar' : 'en' })}
                  </span>
                  <div className="text-[#56685E] mt-1">
                    {copy.serviceSummaryLabel} {reschedulingApt.serviceName}
                  </div>
                </div>

                {dialogError && (
                  <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl text-xs flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{dialogError}</span>
                  </div>
                )}

                {/* Date selection */}
                <div>
                  <label className="block text-xs font-bold text-[#1C3B2B] mb-1.5">
                    {copy.chooseNewDateLabel}
                  </label>
                  <DateInput
                    min={new Date().toISOString().split('T')[0]}
                    value={rescheduleDate}
                    onChange={(e) => {
                      setRescheduleDate(e.target.value);
                      setSelectedSlot(null);
                    }}
                    className="w-full px-3 py-2 bg-[#F9F8F6] focus:bg-white border border-[#D3DBD5] rounded-xl text-sm text-[#1C3B2B] focus:outline-none focus:border-[#1C3B2B] focus:ring-2 focus:ring-[#1C3B2B]/15"
                  />
                </div>

                {/* Slot selection */}
                <div>
                  <label className="block text-xs font-bold text-[#1C3B2B] mb-1.5">
                    {copy.chooseNewTimeLabel}
                  </label>

                  {slotsLoading ? (
                    <div className="py-8 flex flex-col items-center justify-center gap-2 text-[#56685E] text-xs">
                      <Loader2 className="w-5 h-5 animate-spin text-[#C59B48]" />
                      <span>{copy.checkingSlots}</span>
                    </div>
                  ) : availableSlots.length === 0 ? (
                    <p className="text-xs text-[#56685E] py-4 text-center bg-[#F9F8F6] rounded-xl border border-[#E6EAE7]">
                      {copy.noSlotsAvailable}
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
                                locale={isAr ? 'ar' : 'en'}
                                variant="light"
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
                                  className={`py-2 px-1 text-center text-xs rounded-xl font-semibold transition-all ${
                                    isSelected
                                      ? 'bg-[#1C3B2B] text-white font-bold shadow-sm'
                                      : slot.isAvailable
                                      ? 'bg-[#F9F8F6] hover:bg-[#C59B48]/15 text-[#1C3B2B] border border-[#D3DBD5] hover:border-[#C59B48] cursor-pointer'
                                      : 'bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed'
                                  }`}
                                >
                                  {formatTime12h(slot.startTime, { locale: isAr ? 'ar' : 'en' })}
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
                  <label className="block text-xs font-bold text-[#1C3B2B] mb-1.5">
                    {copy.rescheduleReasonLabel}
                  </label>
                  <input
                    type="text"
                    value={rescheduleReason}
                    onChange={(e) => setRescheduleReason(e.target.value)}
                    placeholder={copy.rescheduleReasonPlaceholder}
                    className="w-full px-3 py-2 bg-[#F9F8F6] focus:bg-white border border-[#D3DBD5] rounded-xl text-xs text-[#1C3B2B] placeholder:text-[#78887F] focus:outline-none focus:border-[#1C3B2B] focus:ring-2 focus:ring-[#1C3B2B]/15"
                  />
                </div>

                {/* Submit action */}
                <div className="pt-2 flex items-center justify-end gap-2 border-t border-[#E6EAE7]">
                  <button
                    type="button"
                    onClick={handleCloseReschedule}
                    disabled={submittingReschedule}
                    className="px-4 py-2 bg-[#F9F8F6] hover:bg-[#E6EAE7] text-[#334155] border border-[#D3DBD5] text-xs font-bold rounded-xl transition-colors cursor-pointer"
                  >
                    {copy.rescheduleCancelBtn}
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmReschedule}
                    disabled={!selectedSlot || submittingReschedule}
                    className="px-5 py-2 bg-[#1C3B2B] hover:bg-[#12251B] text-white text-xs font-bold rounded-xl shadow-sm transition-all disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
                  >
                    {submittingReschedule && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>{copy.rescheduleConfirmBtn}</span>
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
