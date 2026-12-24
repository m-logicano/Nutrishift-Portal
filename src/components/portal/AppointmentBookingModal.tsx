'use client';

import React, { useState, useEffect, useTransition, useMemo, useRef, useCallback } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import {
  X,
  Calendar,
  Clock,
  Check,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
  Loader2,
  Stethoscope,
  RefreshCw,
} from 'lucide-react';
import { z } from 'zod';
import type { CatalogItem } from '@/modules/catalog/types';
import type { AppliedDiscountSummary } from '@/modules/catalog/domain/discount.types';
import {
  EffectiveCatalogItemSchema,
  type EffectiveCatalogItem,
} from '@/modules/catalog/domain/contracts/booking-customization.contract';
import type { Slot, Appointment } from '@/modules/appointments/types';
import type { PractitionerConfig } from '@/modules/admin/clinic-settings.types';
import { APPOINTMENTS_COPY } from '@/copy/appointments';
import { CATALOG_CONFIG } from '@/config/catalog';
import {
  getAvailableSlotsAction,
  acquireSlotLeaseAction,
  releaseSlotLeaseAction,
  bookAppointmentAction,
} from '@/actions/appointments';
import { getClinicToday, formatDateDDMMYYYY } from '@/lib/timezone';
import { formatTime12h, isArabicLocale } from '@/lib/formatters/time';
import { useSafeLocale } from '@/lib/i18n/LocaleContext';
import { DateInput } from '@/components/ui/date-input';
import { SlotConflictPopover } from '@/components/admin/SlotConflictPopover';
import { SequentialTurnCard } from '@/components/appointments/SequentialTurnCard';
import { AssessmentLinkActions } from '@/components/assessments/AssessmentLinkActions';
import { PrimaryGoalSelectorField } from '@/components/forms';
import type { PatientPrimaryGoal } from '@/config/clinical-profile';

const EffectivePricesResponseSchema = z.object({
  success: z.boolean().optional(),
  services: z.array(EffectiveCatalogItemSchema),
});

interface ModalCatalogService extends CatalogItem {
  original_rate_egp?: number;
  applied_discount?: AppliedDiscountSummary;
}

export interface ActiveSlotLease {
  practitionerId: string;
  date: string;
  time: string;
}

export function shouldReleaseLease(
  previousLease: ActiveSlotLease | null,
  nextTarget: ActiveSlotLease
): boolean {
  if (!previousLease) return false;
  return (
    previousLease.practitionerId !== nextTarget.practitionerId ||
    previousLease.date !== nextTarget.date ||
    previousLease.time !== nextTarget.time
  );
}

export interface AppointmentBookingModalProps {
  isOpen: boolean;
  onClose: () => void;
  onBooked?: (appointment: Appointment) => void;
  practitioners?: PractitionerConfig[];
  defaultPractitionerId?: string;
}

function getDefaultBookingDate(): string {
  return getClinicToday(new Date(Date.now() + 86_400_000));
}

export function resolveInitialPractitionerId(
  activePractitioners: readonly PractitionerConfig[],
  defaultPractitionerId?: string
): string | null {
  if (
    defaultPractitionerId &&
    activePractitioners.some((doc) => doc.id === defaultPractitionerId)
  ) {
    return defaultPractitionerId;
  }
  if (activePractitioners.length === 1) {
    return activePractitioners[0].id;
  }
  return null;
}

export function mapEffectiveItemToService(item: EffectiveCatalogItem): ModalCatalogService {
  return {
    id: item.id,
    item_code: item.item_code,
    item_name: item.item_name,
    item_group: item.item_group,
    description: item.description,
    service_type: item.service_type,
    duration_minutes: item.effective_duration_minutes,
    standard_rate_egp: item.effective_rate_egp,
    standard_rate_usd: item.effective_rate_usd,
    is_active: item.is_active,
    is_subscription_package:
      item.service_type === 'package_session' ||
      item.service_type === 'online_nutrition_program',
    original_rate_egp: item.original_rate_egp,
    applied_discount: item.applied_discount,
  };
}

function extractSlotHHmm(startTime: string): string {
  return startTime.includes('T')
    ? startTime.split('T')[1]?.slice(0, 5) || ''
    : startTime.slice(0, 5);
}

export function AppointmentBookingModal({
  isOpen,
  onClose,
  onBooked,
  practitioners = [],
  defaultPractitionerId,
}: AppointmentBookingModalProps) {
  const { locale } = useSafeLocale();
  const isAr = isArabicLocale(locale);
  const activeLocale = isAr ? 'ar' : 'en';
  const modalCopy = APPOINTMENTS_COPY[activeLocale].bookingModal;
  const slotsCopy = APPOINTMENTS_COPY[activeLocale].slots;

  const activePractitioners = useMemo(
    () => practitioners.filter((p) => p.active),
    [practitioners]
  );

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [chosenPractitionerId, setChosenPractitionerId] = useState<string | null>(null);
  const selectedPractitionerId = useMemo(() => {
    if (
      chosenPractitionerId &&
      activePractitioners.some((doc) => doc.id === chosenPractitionerId)
    ) {
      return chosenPractitionerId;
    }
    return resolveInitialPractitionerId(activePractitioners, defaultPractitionerId);
  }, [chosenPractitionerId, activePractitioners, defaultPractitionerId]);

  // Per-doctor effective catalog items
  const [services, setServices] = useState<ModalCatalogService[]>([]);
  const [servicesLoading, setServicesLoading] = useState(false);
  const [servicesError, setServicesError] = useState<string | null>(null);
  const [servicesReloadToken, setServicesReloadToken] = useState(0);
  const [selectedService, setSelectedService] = useState<ModalCatalogService | null>(null);

  // Slot selection & lease state
  const [selectedDate, setSelectedDate] = useState<string>(getDefaultBookingDate);
  const [slots, setSlots] = useState<Slot[]>([]);
  const [selectedSlot, setSelectedSlot] = useState<Slot | null>(null);
  const [activeLease, setActiveLease] = useState<ActiveSlotLease | null>(null);
  const activeLeaseRef = useRef<ActiveSlotLease | null>(null);
  const slotsRequestIdRef = useRef(0);
  const [scheduleSummary, setScheduleSummary] = useState<string | null>(null);
  const [isDayOff, setIsDayOff] = useState<boolean>(false);
  const [effectiveDuration, setEffectiveDuration] = useState<number | null>(null);

  // Notes & submission UI state
  const [notes, setNotes] = useState('');
  const [primaryGoal, setPrimaryGoal] = useState<PatientPrimaryGoal | undefined>(undefined);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSlotsPending, startSlotsTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [bookingSuccess, setBookingSuccess] = useState<Appointment | null>(null);

  const selectedDoctor = useMemo(
    () => activePractitioners.find((doc) => doc.id === selectedPractitionerId) ?? null,
    [activePractitioners, selectedPractitionerId]
  );

  const releaseActiveLease = useCallback(() => {
    const lease = activeLeaseRef.current;
    if (!lease) return;
    activeLeaseRef.current = null;
    setActiveLease(null);
    void releaseSlotLeaseAction(lease.practitionerId, lease.date, lease.time);
  }, []);

  const resetSlotSelection = useCallback(() => {
    releaseActiveLease();
    setSelectedSlot(null);
    setSlots([]);
    setScheduleSummary(null);
    setIsDayOff(false);
    setEffectiveDuration(null);
    setError(null);
  }, [releaseActiveLease]);

  // Load effective services for chosen doctor via HTTP GET Route Handler (Rule 15)
  useEffect(() => {
    if (!isOpen || !selectedPractitionerId) {
      return;
    }

    const controller = new AbortController();
    async function loadEffectiveServices(practitionerId: string): Promise<void> {
      setServicesLoading(true);
      setServicesError(null);
      try {
        const url = CATALOG_CONFIG.api.effectivePrices({
          date: selectedDate,
          practitionerId,
          channel: 'patient_portal',
          currency: 'EGP',
        });
        const response = await fetch(url, { signal: controller.signal });
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }
        const rawJson: unknown = await response.json();
        const parsed = EffectivePricesResponseSchema.parse(rawJson);
        if (controller.signal.aborted) return;

        const mapped = parsed.services.map(mapEffectiveItemToService);
        setServices(mapped);
        setSelectedService((prev) =>
          prev ? mapped.find((item) => item.id === prev.id) ?? null : null
        );
      } catch (err) {
        if (controller.signal.aborted) return;
        console.error(
          `[AppointmentBookingModal] Failed to load effective services for practitionerId=${practitionerId}:`,
          err
        );
        setServices([]);
        setSelectedService(null);
        setServicesError(modalCopy.servicesLoadFailed);
      } finally {
        if (!controller.signal.aborted) {
          setServicesLoading(false);
        }
      }
    }

    void loadEffectiveServices(selectedPractitionerId);
    return () => {
      controller.abort();
    };
  }, [
    isOpen,
    selectedPractitionerId,
    selectedDate,
    servicesReloadToken,
    modalCopy.servicesLoadFailed,
  ]);

  // Load slots for selected doctor, service, and date in Step 2 (with stale-response guard)
  useEffect(() => {
    if (!isOpen || step !== 2 || !selectedPractitionerId || !selectedService) {
      return;
    }

    const requestId = ++slotsRequestIdRef.current;
    let cancelled = false;

    startSlotsTransition(async () => {
      const res = await getAvailableSlotsAction(
        selectedPractitionerId,
        selectedDate,
        selectedService.duration_minutes,
        activeLocale,
        selectedService.id
      );
      if (cancelled || requestId !== slotsRequestIdRef.current) return;

      if (res.success) {
        setError(null);
        setSlots(res.slots);
        setScheduleSummary(res.scheduleSummary ?? null);
        setIsDayOff(res.isDayOff ?? res.workingWindows?.length === 0);
        setEffectiveDuration(res.durationMinutes ?? selectedService.duration_minutes);
      } else {
        setError(res.error);
        setSlots([]);
        setScheduleSummary(null);
        setIsDayOff(false);
        setEffectiveDuration(null);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [isOpen, step, selectedPractitionerId, selectedDate, selectedService, activeLocale]);

  const handleSelectDoctor = (practitionerId: string) => {
    if (practitionerId === selectedPractitionerId) return;
    resetSlotSelection();
    setServices([]);
    setServicesError(null);
    setChosenPractitionerId(practitionerId);
  };

  const handleSelectService = (svc: ModalCatalogService) => {
    if (svc.id === selectedService?.id) return;
    resetSlotSelection();
    setSelectedService(svc);
  };

  const handleDateChange = (nextDate: string) => {
    if (nextDate === selectedDate) return;
    resetSlotSelection();
    setSelectedDate(nextDate);
  };

  const handleSelectSlot = async (slot: Slot) => {
    if (!slot.isAvailable || !selectedPractitionerId) return;

    const timeStr = extractSlotHHmm(slot.startTime);
    if (
      shouldReleaseLease(activeLeaseRef.current, {
        practitionerId: selectedPractitionerId,
        date: selectedDate,
        time: timeStr,
      })
    ) {
      releaseActiveLease();
    }

    const duration = effectiveDuration || selectedService?.duration_minutes || 30;
    const res = await acquireSlotLeaseAction(
      selectedPractitionerId,
      selectedDate,
      timeStr,
      duration,
      slot.bookingMode ?? 'time_slotted'
    );
    if (res.success && res.leased) {
      const nextLease: ActiveSlotLease = {
        practitionerId: selectedPractitionerId,
        date: selectedDate,
        time: timeStr,
      };
      activeLeaseRef.current = nextLease;
      setActiveLease(nextLease);
      setSelectedSlot(slot);
      setError(null);
    } else {
      setError(modalCopy.slotAlreadyHeldError);
    }
  };

  const handleConfirmBooking = async () => {
    if (!selectedPractitionerId || !selectedService || !selectedSlot) return;

    setIsSubmitting(true);
    setError(null);

    const timeStr = extractSlotHHmm(selectedSlot.startTime);
    const res = await bookAppointmentAction({
      practitionerId: selectedPractitionerId,
      itemId: selectedService.id,
      date: selectedDate,
      startTime: timeStr,
      periodIndex: selectedSlot.periodIndex,
      currency: 'EGP',
      notes: notes.trim() || undefined,
      primaryGoal,
    });

    setIsSubmitting(false);

    if (res.success) {
      activeLeaseRef.current = null;
      setActiveLease(null);
      const enrichedAppointment: Appointment = {
        ...res.appointment,
        practitionerName: selectedDoctor?.name || res.appointment.practitionerName,
      };
      setBookingSuccess(enrichedAppointment);
      onBooked?.(enrichedAppointment);
    } else {
      setError(res.error || modalCopy.bookingFailedFallback);
    }
  };

  const handleClose = () => {
    if (!bookingSuccess) {
      releaseActiveLease();
    } else {
      activeLeaseRef.current = null;
      setActiveLease(null);
    }
    setStep(1);
    setChosenPractitionerId(null);
    setServices([]);
    setServicesLoading(false);
    setSelectedService(null);
    setSelectedSlot(null);
    setSlots([]);
    setScheduleSummary(null);
    setIsDayOff(false);
    setEffectiveDuration(null);
    setSelectedDate(getDefaultBookingDate());
    setNotes('');
    setPrimaryGoal(undefined);
    setError(null);
    setServicesError(null);
    setBookingSuccess(null);
    onClose();
  };

  const canProceedStep1 = Boolean(selectedPractitionerId && selectedService);
  const StepForwardIcon = isAr ? ChevronLeft : ChevronRight;
  const stepLabels = [modalCopy.step1Title, modalCopy.step2Title, modalCopy.step3Title];

  return (
    <Dialog.Root open={isOpen} onOpenChange={(open) => !open && handleClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-[#0F2017]/60 backdrop-blur-sm data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
        <Dialog.Content
          className={`fixed left-1/2 top-1/2 z-50 w-[calc(100%-1.5rem)] sm:w-full max-w-3xl max-h-[90dvh] overflow-y-auto -translate-x-1/2 -translate-y-1/2 rounded-[24px] bg-white border border-[#E6EAE7] ring-1 ring-[#C59B48]/25 p-0 shadow-[0_32px_70px_-14px_rgba(9,21,14,0.45)] ${isAr ? 'text-right' : 'text-left'} text-[#1C3B2B] font-cairo outline-none`}
          dir={isAr ? 'rtl' : 'ltr'}
        >
          {/* Nutrishift Clinical Forest & Ochre Header */}
          <div
            className="relative overflow-hidden px-6 sm:px-8 pt-6 pb-5 text-white"
            style={{
              background: 'linear-gradient(135deg, #163022 0%, #1C3B2B 55%, #27503B 100%)',
            }}
          >
            <div
              className="pointer-events-none absolute -top-12 -end-12 h-40 w-40 rounded-full opacity-25 blur-2xl"
              style={{ background: 'radial-gradient(circle, #C59B48 0%, transparent 70%)' }}
              aria-hidden="true"
            />
            <div className="relative flex items-start justify-between gap-4">
              <div className="space-y-1.5">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/10 ring-1 ring-[#C59B48]/40 text-[#E7C67A] text-[11px] font-bold w-fit">
                  <Calendar className="w-3 h-3" aria-hidden="true" />
                  <span>{step}/3</span>
                </div>
                <Dialog.Title className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">
                  {bookingSuccess
                    ? modalCopy.successTitle
                    : stepLabels[step - 1]}
                </Dialog.Title>
              </div>
              <Dialog.Close
                aria-label="Close"
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white/85 hover:text-white transition-colors cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </Dialog.Close>
            </div>

            {!bookingSuccess && (
              <div className="relative mt-4 flex items-center gap-2" aria-label="Booking progress">
                {[1, 2, 3].map((stepNum) => {
                  const isCompleted = step > stepNum;
                  const isActive = step === stepNum;
                  return (
                    <React.Fragment key={stepNum}>
                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          className={`w-6 h-6 rounded-full text-[11px] font-bold flex items-center justify-center transition-colors ${
                            isCompleted
                              ? 'bg-[#C59B48] text-[#12251B]'
                              : isActive
                              ? 'bg-white text-[#1C3B2B] ring-2 ring-[#C59B48]/70'
                              : 'bg-white/15 text-white/70'
                          }`}
                        >
                          {isCompleted ? <Check className="w-3.5 h-3.5" /> : stepNum}
                        </span>
                        <span
                          className={`hidden sm:inline text-xs font-semibold ${
                            isActive ? 'text-white' : isCompleted ? 'text-[#E7C67A]' : 'text-white/60'
                          }`}
                        >
                          {stepLabels[stepNum - 1]}
                        </span>
                      </div>
                      {stepNum < 3 && (
                        <div className="flex-1 h-0.5 rounded-full bg-white/15 overflow-hidden">
                          <div
                            className={`h-full transition-all duration-300 ${
                              step > stepNum ? 'w-full bg-[#C59B48]' : 'w-0'
                            }`}
                          />
                        </div>
                      )}
                    </React.Fragment>
                  );
                })}
              </div>
            )}

            <div
              className="absolute inset-x-0 bottom-0 h-[2px]"
              style={{
                background:
                  'linear-gradient(90deg, transparent 0%, #C59B48 35%, #E7C67A 50%, #C59B48 65%, transparent 100%)',
              }}
              aria-hidden="true"
            />
          </div>

          <div className="p-6 sm:p-8 bg-white">
          {/* Error Message */}
          {error && (
            <div
              role="alert"
              className="mb-5 p-3.5 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl text-xs font-semibold flex items-center gap-2.5"
            >
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
              <span>{error}</span>
            </div>
          )}

          {/* Success Screen */}
          {bookingSuccess ? (
            <div className="py-4 sm:py-6 text-center space-y-5">
              <div className="w-16 h-16 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 mx-auto flex items-center justify-center shadow-xs">
                <Check className="w-8 h-8" />
              </div>
              <div className="space-y-2">
                <h4 className="text-xl sm:text-2xl font-extrabold text-[#1C3B2B]">
                  {modalCopy.successTitle}
                </h4>
                <p className="text-sm text-[#56685E] max-w-md mx-auto leading-relaxed">
                  {modalCopy.successDesc(bookingSuccess.queueToken ?? 0)}
                </p>
              </div>
              <div
                className={`p-5 bg-[#F9F8F6] rounded-2xl border border-[#C59B48]/35 inline-block min-w-[280px] sm:min-w-[340px] ${isAr ? 'text-right' : 'text-left'} text-sm space-y-2 text-[#1C3B2B] shadow-2xs`}
              >
                <p className="flex justify-between gap-4 border-b border-[#E6EAE7] pb-2">
                  <strong className="text-[#56685E] font-semibold">{modalCopy.doctorSummaryLabel}</strong>
                  <span className="font-bold">{selectedDoctor?.name || bookingSuccess.practitionerName}</span>
                </p>
                <p className="flex justify-between gap-4 border-b border-[#E6EAE7] pb-2">
                  <strong className="text-[#56685E] font-semibold">{modalCopy.summaryServiceLabel}</strong>
                  <span className="font-bold">{bookingSuccess.serviceName}</span>
                </p>
                <p className="flex justify-between gap-4 border-b border-[#E6EAE7] pb-2">
                  <strong className="text-[#56685E] font-semibold">{modalCopy.summaryDateLabel}</strong>
                  <span className="font-mono font-semibold">{formatDateDDMMYYYY(bookingSuccess.appointmentDate)}</span>
                </p>
                <p className="flex justify-between gap-4">
                  <strong className="text-[#56685E] font-semibold">{modalCopy.summaryTimeLabel}</strong>
                  <span className="font-mono font-semibold">
                    {formatTime12h(bookingSuccess.appointmentTime, { locale: activeLocale })}
                  </span>
                </p>
              </div>
              <div className="pt-1 max-w-md mx-auto">
                <AssessmentLinkActions
                  variant="patient-cta"
                  theme="light"
                  allowWhatsAppDispatch={false}
                  appointmentId={bookingSuccess.id}
                  patientId={bookingSuccess.patientId}
                  patientName={bookingSuccess.patientName}
                  assessmentUrl={bookingSuccess.assessmentUrl}
                  dispatchStatus={bookingSuccess.assessmentDispatchStatus}
                  locale={activeLocale}
                />
              </div>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={handleClose}
                  className="px-8 py-3 bg-[#1C3B2B] hover:bg-[#12251B] text-white text-sm font-bold rounded-xl shadow-md transition-colors cursor-pointer"
                >
                  {modalCopy.backToPortalBtn}
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* STEP 1: Select Doctor & Service */}
              {step === 1 && (
                <div className="space-y-6">
                  {/* Doctor Selector */}
                  <div className="space-y-3">
                    <label className="text-sm font-bold text-[#1C3B2B] flex items-center gap-2">
                      <Stethoscope className="w-4 h-4 text-[#C59B48]" />
                      <span>{modalCopy.doctorSectionTitle}</span>
                    </label>

                    {activePractitioners.length === 0 ? (
                      <div
                        role="alert"
                        data-testid="booking-modal-no-doctors"
                        className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-800 text-sm font-medium flex items-center gap-2.5"
                      >
                        <AlertCircle className="w-4 h-4 shrink-0 text-amber-600" />
                        <span>{modalCopy.noActiveDoctors}</span>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {activePractitioners.map((doc) => {
                          const isSelected = selectedPractitionerId === doc.id;
                          return (
                            <button
                              key={doc.id}
                              type="button"
                              data-testid={`booking-doctor-option-${doc.id}`}
                              aria-pressed={isSelected}
                              onClick={() => handleSelectDoctor(doc.id)}
                              className={`p-4 rounded-2xl border transition-all flex items-start gap-3.5 cursor-pointer ${isAr ? 'text-right' : 'text-left'} ${
                                isSelected
                                  ? 'border-[#1C3B2B] bg-[#F4F7F5] ring-2 ring-[#C59B48]/40 shadow-sm'
                                  : 'border-[#E6EAE7] bg-[#F9F8F6] hover:bg-white hover:border-[#C59B48]/50'
                              }`}
                            >
                              <div
                                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                                  isSelected
                                    ? 'bg-[#1C3B2B] text-[#E7C67A]'
                                    : 'bg-white border border-[#E6EAE7] text-[#1C3B2B]'
                                }`}
                              >
                                <Stethoscope className="w-5 h-5" />
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-bold text-sm text-[#1C3B2B] truncate">
                                    {doc.name}
                                  </span>
                                  {isSelected && (
                                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#C59B48]/20 text-[#8A6D2F] border border-[#C59B48]/35 shrink-0">
                                      {modalCopy.selectedDoctorBadge}
                                    </span>
                                  )}
                                </div>
                                {doc.specialty && (
                                  <p className="text-xs text-[#56685E] mt-1 line-clamp-2">
                                    {doc.specialty}
                                  </p>
                                )}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Service Selector */}
                  {activePractitioners.length > 0 && (
                    <div className="space-y-3">
                      <label className="text-sm font-bold text-[#1C3B2B] block">
                        {modalCopy.serviceSectionTitle}
                      </label>

                      {!selectedPractitionerId ? (
                        <div className="p-6 rounded-2xl bg-[#F9F8F6] border border-dashed border-[#D3DBD5] text-sm text-[#56685E] text-center">
                          {modalCopy.doctorRequiredHint}
                        </div>
                      ) : servicesLoading ? (
                        <div className="py-12 flex justify-center items-center text-[#56685E] gap-2.5">
                          <Loader2 className="w-5 h-5 animate-spin text-[#C59B48]" />
                          <span className="text-sm font-medium">{modalCopy.loadingServices}</span>
                        </div>
                      ) : servicesError ? (
                        <div
                          role="alert"
                          className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex flex-col sm:flex-row items-center justify-between gap-3"
                        >
                          <div className="flex items-center gap-2">
                            <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                            <span>{servicesError}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setServicesReloadToken((n) => n + 1)}
                            className="px-3.5 py-2 rounded-xl bg-white border border-rose-200 hover:bg-rose-100 text-rose-800 font-bold text-xs flex items-center gap-1.5 shrink-0 cursor-pointer"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                            <span>{modalCopy.retryLoadServices}</span>
                          </button>
                        </div>
                      ) : services.length === 0 ? (
                        <p className="text-sm text-[#56685E] py-8 text-center bg-[#F9F8F6] rounded-2xl border border-[#E6EAE7]">
                          {modalCopy.noServicesForDoctor}
                        </p>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {services.map((svc) => {
                            const isSelected = selectedService?.id === svc.id;
                            const hasDiscount =
                              svc.original_rate_egp !== undefined &&
                              svc.original_rate_egp > svc.standard_rate_egp;
                            return (
                              <button
                                key={svc.id}
                                type="button"
                                data-testid={`booking-service-option-${svc.id}`}
                                aria-pressed={isSelected}
                                onClick={() => handleSelectService(svc)}
                                className={`w-full p-4 rounded-2xl border cursor-pointer transition-all flex flex-col justify-between gap-3 ${isAr ? 'text-right' : 'text-left'} ${
                                  isSelected
                                    ? 'border-[#1C3B2B] bg-[#F4F7F5] ring-2 ring-[#C59B48]/40 shadow-sm'
                                    : 'border-[#E6EAE7] bg-[#F9F8F6] hover:bg-white hover:border-[#C59B48]/50'
                                }`}
                              >
                                <div className="flex justify-between items-start gap-3">
                                  <div className="min-w-0">
                                    <h5 className="font-bold text-sm text-[#1C3B2B]">
                                      {svc.item_name}
                                    </h5>
                                    {svc.description && (
                                      <p className="text-xs text-[#56685E] mt-1 leading-relaxed line-clamp-2">
                                        {svc.description}
                                      </p>
                                    )}
                                  </div>
                                  <div
                                    className={`${isAr ? 'text-left' : 'text-right'} font-extrabold text-sm text-[#9A7B38] shrink-0`}
                                  >
                                    {hasDiscount && (
                                      <span className="block text-[11px] line-through text-slate-400 font-normal">
                                        {svc.original_rate_egp} {modalCopy.currencyLabel}
                                      </span>
                                    )}
                                    <span>
                                      {svc.standard_rate_egp} {modalCopy.currencyLabel}
                                    </span>
                                  </div>
                                </div>
                                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#56685E]">
                                  <Clock className="w-3.5 h-3.5 text-[#C59B48]" />
                                  {modalCopy.estimatedDuration(svc.duration_minutes)}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}

                  <div className="pt-5 border-t border-[#E6EAE7] flex justify-end">
                    <button
                      type="button"
                      disabled={!canProceedStep1}
                      onClick={() => setStep(2)}
                      className="px-6 py-3 bg-[#1C3B2B] hover:bg-[#12251B] disabled:opacity-45 disabled:cursor-not-allowed text-white font-bold text-sm rounded-xl flex items-center gap-2 shadow-md shadow-[#1C3B2B]/15 transition-colors cursor-pointer"
                    >
                      <span>{modalCopy.nextToSlot}</span>
                      <StepForwardIcon className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}

              {/* STEP 2: Select Date & Slot */}
              {step === 2 && (
                <div className="space-y-5">
                  {selectedDoctor && (
                    <div className="px-4 py-3 rounded-2xl bg-[#F9F8F6] border border-[#E6EAE7] text-sm flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[#56685E] flex items-center gap-2 font-medium">
                        <Stethoscope className="w-4 h-4 text-[#C59B48]" />
                        <span>{modalCopy.doctorSummaryLabel}</span>
                        <span className="font-bold text-[#1C3B2B]">{selectedDoctor.name}</span>
                      </span>
                      {selectedService && (
                        <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-white border border-[#C59B48]/35 text-[#8A6D2F]">
                          {selectedService.item_name}
                        </span>
                      )}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="text-xs font-bold text-[#1C3B2B] mb-1.5 flex items-center gap-1.5">
                        <Calendar className="w-4 h-4 text-[#C59B48]" />
                        <span>{modalCopy.selectDateLabel}</span>
                      </label>
                      <DateInput
                        min={getClinicToday()}
                        value={selectedDate}
                        onChange={(e) => handleDateChange(e.target.value)}
                        className="w-full h-11 px-3.5 bg-[#F9F8F6] focus:bg-white border border-[#D3DBD5] rounded-xl text-sm text-[#1C3B2B] focus:outline-none focus:border-[#1C3B2B] focus:ring-2 focus:ring-[#1C3B2B]/15 font-mono"
                      />
                    </div>

                    <div>
                      <label className="text-xs font-bold text-[#1C3B2B] mb-1.5 flex items-center gap-1.5">
                        <Clock className="w-4 h-4 text-[#C59B48]" />
                        <span>{modalCopy.clinicHoursLabel}</span>
                      </label>
                      <div className="h-11 px-3.5 bg-[#F9F8F6] border border-[#E6EAE7] rounded-xl text-sm text-[#1C3B2B] flex items-center">
                        {isSlotsPending ? (
                          <span className="text-[#56685E] text-xs flex items-center gap-2">
                            <Loader2 className="w-3.5 h-3.5 animate-spin text-[#C59B48]" />
                            {modalCopy.checkingSchedule}
                          </span>
                        ) : !isDayOff && scheduleSummary ? (
                          <span className="text-emerald-700 font-mono text-xs font-bold flex items-center gap-2">
                            <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block shrink-0" />
                            {scheduleSummary}
                          </span>
                        ) : (
                          <span className="text-amber-700 text-xs font-semibold">
                            {slotsCopy.schedule.offDuty}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
                      <div className="flex items-center gap-2">
                        <label className="text-sm font-bold text-[#1C3B2B] block">
                          {modalCopy.availableTimesLabel(
                            effectiveDuration || selectedService?.duration_minutes || 30
                          )}
                        </label>
                        {slots.length > 0 && (
                          <span className="text-[11px] font-mono font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
                            {slotsCopy.capacity.pill(
                              slots.filter((s) => s.isAvailable).length,
                              slots.length
                            )}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-3 text-[11px] text-[#56685E] flex-wrap font-medium">
                        <span className="flex items-center gap-1.5">
                          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                          {modalCopy.slotAvailableLabel}
                        </span>
                        <span className="flex items-center gap-1.5">
                          <span className="w-2.5 h-2.5 rounded-full bg-[#fdd663]" />
                          {modalCopy.slotPending}
                        </span>
                        <span className="flex items-center gap-1.5">
                          <span className="w-2.5 h-2.5 rounded-full bg-[#f6c2be]" />
                          {modalCopy.slotReserved}
                        </span>
                        <span className="flex items-center gap-1.5">
                          <span
                            className="w-3 h-2.5 rounded inline-block border border-amber-400"
                            style={{
                              background: 'linear-gradient(to right, #fce8e6 50%, #d1fae5 50%)',
                            }}
                          />
                          {modalCopy.slotPartialLabel}
                        </span>
                        <span className="flex items-center gap-1.5">
                          <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
                          {modalCopy.slotHeld}
                        </span>
                      </div>
                    </div>
                    {isSlotsPending ? (
                      <div className="py-10 flex justify-center items-center text-[#56685E] gap-2.5">
                        <Loader2 className="w-5 h-5 animate-spin text-[#C59B48]" />
                        <span className="text-sm font-medium">{modalCopy.loadingSlots}</span>
                      </div>
                    ) : slots.length === 0 ? (
                      <p className="text-sm text-[#56685E] py-8 text-center bg-[#F9F8F6] rounded-2xl border border-dashed border-[#D3DBD5]">
                        {isDayOff ? slotsCopy.schedule.offDuty : modalCopy.noSlotsForDay}
                      </p>
                    ) : (
                      <div className="space-y-4 max-h-[380px] overflow-y-auto p-1 pr-1.5">
                        {(() => {
                          const sequentialSlots = slots.filter(
                            (s) => s.bookingMode === 'sequential'
                          );
                          const timedSlots = slots.filter((s) => s.bookingMode !== 'sequential');
                          const morningSlots = timedSlots.filter(
                            (s) => extractSlotHHmm(s.startTime) < '13:00'
                          );
                          const eveningSlots = timedSlots.filter(
                            (s) => extractSlotHHmm(s.startTime) >= '13:00'
                          );

                          const renderSlot = (s: Slot) => {
                            const timeHHmm = extractSlotHHmm(s.startTime);
                            const timeLabel = formatTime12h(timeHHmm, { locale: activeLocale });
                            const isSelected = selectedSlot?.startTime === s.startTime;
                            const isHeldByOther =
                              !s.isAvailable && s.holdExpiresAt && s.holdExpiresAt > Date.now();
                            const isPending = s.status === 'pending';
                            const isReserved = s.status === 'reserved';
                            const isDisabled = s.status === 'disabled';
                            const isPartial = s.status === 'partially_reserved';
                            const isClickable = s.isAvailable || (isPartial && s.canAccommodate);

                            const isConfirmedConflict =
                              s.hasConfirmedConflict || s.conflicts?.some((c) => c.isConfirmed);
                            const reservedColor = isConfirmedConflict ? '#fce8e6' : '#fef7e0';
                            const freeColor = '#d1fae5';
                            const effectiveServiceDuration =
                              effectiveDuration || selectedService?.duration_minutes || 30;
                            const pct =
                              s.reservedPercentage && s.reservedPercentage > 0
                                ? s.reservedPercentage
                                : s.reservedMinutes
                                ? Math.min(
                                    Math.round(
                                      (s.reservedMinutes / effectiveServiceDuration) * 100
                                    ),
                                    100
                                  )
                                : 50;

                            const gradientStyle =
                              isPartial && s.canAccommodate
                                ? {
                                    background: `linear-gradient(to right, ${reservedColor} ${pct}%, ${freeColor} ${pct}%)`,
                                  }
                                : undefined;

                            let btnClasses = '';
                            let subText: React.ReactNode = null;

                            if (isSelected) {
                              btnClasses =
                                'bg-[#1C3B2B] text-white border-[#1C3B2B] font-bold shadow-md ring-2 ring-[#C59B48]/60';
                              subText = (
                                <span className="text-[10px] block text-[#E7C67A] font-bold">
                                  {modalCopy.slotSelectedBadge}
                                </span>
                              );
                            } else if (isClickable && !isPartial) {
                              btnClasses =
                                'bg-[#F9F8F6] hover:bg-emerald-50 text-[#1C3B2B] border-[#D3DBD5] hover:border-emerald-500 hover:text-emerald-900 cursor-pointer';
                              subText = (
                                <span className="text-[10px] block text-[#56685E]">
                                  {modalCopy.slotMinutesShort(effectiveServiceDuration)}
                                </span>
                              );
                            } else if (isClickable && isPartial) {
                              btnClasses =
                                'text-[#1C3B2B] border-amber-400 hover:border-emerald-600 cursor-pointer font-bold shadow-2xs';
                              subText = (
                                <span className="text-[10px] block text-slate-800 font-bold">
                                  {s.reservedMinutes}m
                                </span>
                              );
                            } else if (isDisabled || (isPartial && !s.canAccommodate)) {
                              btnClasses =
                                'bg-slate-100 text-slate-400 border-rose-200 cursor-not-allowed opacity-85';
                              subText = (
                                <span className="text-[10px] block text-slate-500 font-semibold">
                                  {modalCopy.slotUnavailable}
                                </span>
                              );
                            } else if (isHeldByOther) {
                              btnClasses =
                                'bg-amber-50 text-amber-800 border-amber-300 cursor-not-allowed opacity-90';
                              subText = (
                                <span className="text-[10px] block text-amber-700 font-semibold">
                                  {modalCopy.slotHeld}
                                </span>
                              );
                            } else if (isPending) {
                              btnClasses =
                                'bg-[#fef7e0] text-[#8a5300] border-[#fdd663] cursor-not-allowed opacity-95 font-semibold';
                              subText = (
                                <span className="text-[10px] block text-[#8a5300] font-semibold">
                                  {modalCopy.slotPending}
                                </span>
                              );
                            } else if (isReserved) {
                              btnClasses =
                                'bg-[#fce8e6] text-[#c5221f] border-[#f6c2be] cursor-not-allowed opacity-95 font-semibold';
                              subText = (
                                <span className="text-[10px] block text-[#c5221f] font-semibold">
                                  {modalCopy.slotReserved}
                                </span>
                              );
                            } else {
                              btnClasses =
                                'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed opacity-80';
                              subText = (
                                <span className="text-[10px] block text-slate-400">
                                  {modalCopy.slotUnavailable}
                                </span>
                              );
                            }

                            return (
                              <SlotConflictPopover
                                key={s.startTime}
                                slot={s}
                                effectiveDuration={effectiveServiceDuration}
                                locale={activeLocale}
                                isPublic={true}
                              >
                                <button
                                  type="button"
                                  aria-disabled={!isClickable}
                                  onClick={() => {
                                    if (isClickable) void handleSelectSlot(s);
                                  }}
                                  style={gradientStyle}
                                  className={`py-2 px-2.5 rounded-xl text-xs font-mono font-semibold border transition-all text-center flex flex-col items-center justify-center min-h-[52px] relative overflow-hidden ${btnClasses}`}
                                >
                                  <span>{timeLabel}</span>
                                  {subText}
                                </button>
                              </SlotConflictPopover>
                            );
                          };

                          return (
                            <>
                              {sequentialSlots.length > 0 && (
                                <div className="space-y-2.5">
                                  <div className="flex items-center justify-between text-xs font-bold text-[#1C3B2B] border-b border-[#E6EAE7] pb-1.5">
                                    <span>{slotsCopy.sequential.sectionTitle}</span>
                                  </div>
                                  <div className="grid grid-cols-1 gap-2.5">
                                    {sequentialSlots.map((s) => (
                                      <SequentialTurnCard
                                        key={`seq-${s.periodIndex ?? s.startTime}`}
                                        slot={s}
                                        isSelected={
                                          selectedSlot?.bookingMode === 'sequential' &&
                                          selectedSlot?.periodIndex === s.periodIndex
                                        }
                                        onSelect={handleSelectSlot}
                                        locale={activeLocale}
                                        variant="light"
                                        isPublic={true}
                                      />
                                    ))}
                                  </div>
                                </div>
                              )}
                              {morningSlots.length > 0 && (
                                <div className="space-y-2.5">
                                  <div className="flex items-center justify-between text-xs font-bold text-[#1C3B2B] border-b border-[#E6EAE7] pb-1.5">
                                    <span>{modalCopy.morningPeriod}</span>
                                    <span className="text-[11px] text-[#56685E] font-mono">
                                      {modalCopy.availableCount(
                                        morningSlots.filter((s) => s.isAvailable).length
                                      )}
                                    </span>
                                  </div>
                                  <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2.5">
                                    {morningSlots.map(renderSlot)}
                                  </div>
                                </div>
                              )}

                              {eveningSlots.length > 0 && (
                                <div className="space-y-2.5">
                                  <div className="flex items-center justify-between text-xs font-bold text-[#1C3B2B] border-b border-[#E6EAE7] pb-1.5">
                                    <span>{modalCopy.eveningPeriod}</span>
                                    <span className="text-[11px] text-[#56685E] font-mono">
                                      {modalCopy.availableCount(
                                        eveningSlots.filter((s) => s.isAvailable).length
                                      )}
                                    </span>
                                  </div>
                                  <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2.5">
                                    {eveningSlots.map(renderSlot)}
                                  </div>
                                </div>
                              )}
                            </>
                          );
                        })()}
                      </div>
                    )}
                  </div>

                  {activeLease && (
                    <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center justify-between">
                      <span>
                        {modalCopy.slotLeaseNotice(
                          formatTime12h(activeLease.time, { locale: activeLocale })
                        )}
                      </span>
                      <Clock className="w-4 h-4 text-emerald-700" />
                    </div>
                  )}

                  <div className="pt-5 border-t border-[#E6EAE7] flex justify-between items-center">
                    <button
                      type="button"
                      onClick={() => setStep(1)}
                      className="px-5 py-2.5 border border-[#D3DBD5] hover:bg-[#F9F8F6] text-[#1C3B2B] font-bold text-sm rounded-xl transition-colors cursor-pointer"
                    >
                      {modalCopy.previous}
                    </button>
                    <button
                      type="button"
                      disabled={!selectedSlot}
                      onClick={() => setStep(3)}
                      className="px-6 py-3 bg-[#1C3B2B] hover:bg-[#12251B] disabled:opacity-45 disabled:cursor-not-allowed text-white font-bold text-sm rounded-xl flex items-center gap-2 shadow-md shadow-[#1C3B2B]/15 transition-colors cursor-pointer"
                    >
                      <span>{modalCopy.nextToConfirm}</span>
                      <StepForwardIcon className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}

              {/* STEP 3: Confirmation */}
              {step === 3 && (
                <div className="space-y-5">
                  <div className="p-5 rounded-2xl bg-[#F9F8F6] border border-[#E6EAE7] space-y-3 text-sm">
                    <div className="flex justify-between items-center border-b border-[#E6EAE7] pb-2.5">
                      <span className="text-[#56685E] font-medium">{modalCopy.doctorSummaryLabel}</span>
                      <span className="font-bold text-[#1C3B2B]">{selectedDoctor?.name}</span>
                    </div>
                    <div className="flex justify-between items-center border-b border-[#E6EAE7] pb-2.5">
                      <span className="text-[#56685E] font-medium">{modalCopy.summaryServiceLabel}</span>
                      <span className="font-bold text-[#1C3B2B]">{selectedService?.item_name}</span>
                    </div>
                    <div className="flex justify-between items-center border-b border-[#E6EAE7] pb-2.5">
                      <span className="text-[#56685E] font-medium">{modalCopy.summaryDateLabel}</span>
                      <span className="font-mono font-bold text-[#1C3B2B]">
                        {formatDateDDMMYYYY(selectedDate)}
                      </span>
                    </div>
                    <div className="flex justify-between items-center border-b border-[#E6EAE7] pb-2.5">
                      <span className="text-[#56685E] font-medium">{modalCopy.summaryTimeLabel}</span>
                      <span className="font-mono font-bold text-[#1C3B2B]">
                        {formatTime12h(selectedSlot?.startTime, { locale: activeLocale })} (
                        {effectiveDuration || selectedService?.duration_minutes}{' '}
                        {modalCopy.summaryDurationUnit})
                      </span>
                    </div>
                    <div className="flex justify-between items-center pt-1 text-base font-extrabold">
                      <span className="text-[#1C3B2B]">{modalCopy.summaryTotalLabel}</span>
                      <span className="text-[#9A7B38]">
                        {selectedService?.standard_rate_egp} {modalCopy.currencyLabel}
                      </span>
                    </div>
                  </div>

                  <div>
                    <PrimaryGoalSelectorField
                      id="portal-modal-primary-goal"
                      value={primaryGoal ?? null}
                      onChange={setPrimaryGoal}
                      locale={isArabicLocale(locale) ? 'ar' : 'en'}
                    />
                  </div>

                  <div>
                    <label className="text-sm font-bold text-[#1C3B2B] block mb-2">
                      {modalCopy.notesLabel}
                    </label>
                    <textarea
                      rows={3}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder={modalCopy.notesPlaceholder}
                      className="w-full px-4 py-3 bg-[#F9F8F6] focus:bg-white border border-[#D3DBD5] rounded-xl text-sm text-[#1C3B2B] placeholder:text-slate-400 focus:outline-none focus:border-[#1C3B2B] focus:ring-2 focus:ring-[#1C3B2B]/15 resize-none"
                    />
                  </div>

                  <div className="pt-5 border-t border-[#E6EAE7] flex justify-between items-center">
                    <button
                      type="button"
                      onClick={() => setStep(2)}
                      className="px-5 py-2.5 border border-[#D3DBD5] hover:bg-[#F9F8F6] text-[#1C3B2B] font-bold text-sm rounded-xl transition-colors cursor-pointer"
                    >
                      {modalCopy.previous}
                    </button>
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={handleConfirmBooking}
                      className="px-7 py-3 bg-[#1C3B2B] hover:bg-[#12251B] disabled:opacity-50 text-white font-bold text-sm rounded-xl flex items-center gap-2 shadow-md shadow-[#1C3B2B]/15 transition-colors cursor-pointer"
                    >
                      {isSubmitting ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin text-[#E7C67A]" />
                          <span>{modalCopy.submittingBooking}</span>
                        </>
                      ) : (
                        modalCopy.confirmBookingBtn
                      )}
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
