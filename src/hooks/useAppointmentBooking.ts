'use client';

import { useState, useEffect, useTransition, useMemo } from 'react';
import { getClinicToday } from '@/lib/timezone';
import { getCatalogItemsAction } from '@/actions/catalog';
import { receptionBookAppointmentAction } from '@/actions/admin';
import {
  resolveDoctorCustomization,
  resolveEffectiveCatalogItems,
} from '@/modules/catalog/domain/practitioner-customization-resolver';
import { resolveDefaultServiceSelection } from '@/modules/appointments/domain/service-selection';
import { type ClinicDefaults, getPrimaryBranch } from '@/modules/admin/clinic-settings.types';
import type { CatalogItem } from '@/modules/catalog/types';
import type { EffectiveCatalogItem } from '@/modules/catalog/domain/contracts/booking-customization.contract';
import type { BookingSuccessData } from '@/components/admin/BookingSuccessView';
import type { AppointmentFinancialSnapshot } from '@/modules/billing/types';
import type { SelectedPatient } from '@/components/admin/PatientSearchCombobox';
import type { BookingServiceLine } from '@/modules/appointments/domain/appointment.types';
import type { Slot } from '@/modules/appointments/types';

export interface UseAppointmentBookingOptions {
  defaults: ClinicDefaults;
  practitionerServices?: Record<string, string[]>;
  initialPatient?: SelectedPatient | null;
  initialDate?: string;
  initialPractitionerId?: string;
  onAppointmentBooked?: (booking: BookingSuccessData) => void;
}

export interface SubmitBookingParams {
  patient: SelectedPatient;
  services?: BookingServiceLine[];
  packageSubscriptionId?: string;
  overrideServiceName?: string;
  overrideDurationMinutes?: number;
}

export function useAppointmentBooking({
  defaults,
  practitionerServices: propPractitionerServices,
  initialPatient = null,
  initialDate,
  initialPractitionerId,
  onAppointmentBooked,
}: UseAppointmentBookingOptions) {
  const [isPending, startTransition] = useTransition();
  const [catalogLoading, startCatalogTransition] = useTransition();

  const practitionerServices = useMemo(
    () => propPractitionerServices || defaults.practitionerServices || {},
    [propPractitionerServices, defaults.practitionerServices]
  );

  // Patient State
  const [selectedPatient, setSelectedPatient] = useState<SelectedPatient | null>(initialPatient);

  // Practitioner State
  const [practitionerId, setPractitionerId] = useState<string>(() => {
    return initialPractitionerId || defaults.activePractitioners[0]?.id || 'dr-mahmoud-mostafa';
  });

  // Catalog Items
  const [catalogItems, setCatalogItems] = useState<CatalogItem[]>([]);
  const [selectedCatalogItemId, setSelectedCatalogItemId] = useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'consultation' | 'follow_up' | 'package_session'>('all');

  // Date & Slot Selection
  const [selectedDate, setSelectedDate] = useState(() => initialDate || getClinicToday());
  const [selectedSlot, setSelectedSlot] = useState<string | null>(null);
  const [selectedSlotMeta, setSelectedSlotMeta] = useState<Slot | null>(null);

  // Modality (In-Clinic vs Telehealth)
  const [modality, setModality] = useState<'In-Clinic' | 'Telehealth'>('In-Clinic');
  const [meetingLink, setMeetingLink] = useState('');

  // Financial, Confirmation & Notes
  const [financialSnapshot, setFinancialSnapshot] = useState<AppointmentFinancialSnapshot | null>(null);
  const [isConfirmed, setIsConfirmed] = useState(true);
  const [notes, setNotes] = useState('');

  // Feedback State
  const [result, setResult] = useState<BookingSuccessData | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Sync initial patient if changed from props
  const [prevInitialPatient, setPrevInitialPatient] = useState(initialPatient);
  if (initialPatient !== prevInitialPatient) {
    setPrevInitialPatient(initialPatient);
    if (initialPatient) {
      setSelectedPatient(initialPatient);
    }
  }

  // Load catalog items on mount
  useEffect(() => {
    let isMounted = true;
    startCatalogTransition(async () => {
      const res = await getCatalogItemsAction();
      if (!isMounted) return;
      if (res.success) {
        setCatalogItems(res.items);
      }
    });
    return () => {
      isMounted = false;
    };
  }, []);

  // Resolve active doctor customizations
  const doctorCustomization = useMemo(() => {
    return resolveDoctorCustomization(
      defaults.practitionerCustomizations,
      practitionerId,
      defaults.activePractitioners
    );
  }, [defaults.practitionerCustomizations, defaults.activePractitioners, practitionerId]);

  // Project catalog items with doctor overrides
  const effectiveCatalogItems = useMemo<EffectiveCatalogItem[]>(() => {
    return resolveEffectiveCatalogItems(catalogItems, doctorCustomization);
  }, [catalogItems, doctorCustomization]);

  // Filter catalog items for this practitioner
  const practitionerFilteredItems = useMemo(() => {
    if (
      doctorCustomization &&
      (doctorCustomization.allowed_service_ids?.length > 0 ||
        Object.keys(doctorCustomization.service_overrides || {}).length > 0)
    ) {
      return effectiveCatalogItems.filter((i) => i.is_available_for_doctor);
    }
    const allowedCodes: string[] | undefined = practitionerServices[practitionerId];
    if (allowedCodes && allowedCodes.length > 0) {
      return effectiveCatalogItems.filter((i) => allowedCodes.includes(i.item_code));
    }
    return effectiveCatalogItems;
  }, [effectiveCatalogItems, doctorCustomization, practitionerServices, practitionerId]);

  // Auto-select or reset first service deterministically
  const isCurrentValid =
    !!selectedCatalogItemId &&
    practitionerFilteredItems.some(
      (i) => i.id === selectedCatalogItemId && i.is_available_for_doctor
    );

  if (!isCurrentValid && practitionerFilteredItems.length > 0) {
    const defaultServiceId = resolveDefaultServiceSelection(
      practitionerFilteredItems,
      selectedCatalogItemId
    );
    if (defaultServiceId && defaultServiceId !== selectedCatalogItemId) {
      setSelectedCatalogItemId(defaultServiceId);
    }
  }

  // Selected Entities
  const selectedEffectiveItem = effectiveCatalogItems.find((i) => i.id === selectedCatalogItemId);
  const selectedItem = catalogItems.find((i) => i.id === selectedCatalogItemId);
  const selectedDoctor = defaults.activePractitioners.find((p) => p.id === practitionerId);

  const visibleCatalogItems =
    categoryFilter === 'all'
      ? practitionerFilteredItems
      : practitionerFilteredItems.filter((i) => i.service_type === categoryFilter);

  const canProceed =
    !!selectedPatient && !!practitionerId && !!selectedCatalogItemId && !!selectedSlot;

  // Submit appointment booking
  const submitBooking = (params: SubmitBookingParams): Promise<boolean> => {
    const targetPatient = params.patient || selectedPatient;
    if (!targetPatient || !practitionerId || !selectedCatalogItemId || !selectedSlot) {
      setError('يرجى تحديد المريض والخدمة وموعد الحجز قبل التأكيد.');
      return Promise.resolve(false);
    }
    setError(null);

    return new Promise((resolve) => {
      startTransition(async () => {
        try {
          const res = await receptionBookAppointmentAction({
            patientId: targetPatient.patientId,
            patientName: targetPatient.patientName,
            patientEmail: targetPatient.email,
            practitionerId,
            catalogItemId: selectedCatalogItemId,
            services: params.services,
            packageSubscriptionId: params.packageSubscriptionId,
            appointmentDate: selectedDate,
            slotStartTime: selectedSlot,
            periodIndex: selectedSlotMeta?.periodIndex,
            currency: 'EGP',
            notes: notes?.trim() ? notes.trim() : undefined,
            financialSnapshot: financialSnapshot || undefined,
            isConfirmed,
            custom_modality: modality,
            custom_meeting_link:
              modality === 'Telehealth' && meetingLink.trim() ? meetingLink.trim() : undefined,
          });

          if (res.success) {
            const successData: BookingSuccessData = {
              appointmentId: res.appointmentId,
              queueToken: res.queueToken,
              bookingMode: res.bookingMode,
              sequentialTurnNumber: res.sequentialTurnNumber,
              patientId: targetPatient.patientId,
              patientName: targetPatient.patientName,
              patientPhone: targetPatient.phone,
              patientEmail: targetPatient.email,
              practitionerId,
              practitionerName: selectedDoctor?.name || practitionerId,
              practitionerSpecialty: selectedDoctor?.specialty,
              serviceId: selectedCatalogItemId,
              serviceName:
                res.serviceName ||
                params.overrideServiceName ||
                selectedEffectiveItem?.item_name ||
                selectedItem?.item_name ||
                'كشف عيادة',
              durationMinutes:
                params.overrideDurationMinutes ??
                (selectedEffectiveItem?.effective_duration_minutes ??
                  defaults.defaultAppointmentDurationMinutes),
              serviceType: selectedItem?.service_type,
              appointmentDate: selectedDate,
              scheduledTime: res.scheduledTime || selectedSlot,
              paidAmount: res.paidAmount,
              currency: res.currency || 'EGP',
              notes: notes?.trim() ? notes.trim() : undefined,
              branch: getPrimaryBranch(defaults).nameAr,
              financialSnapshot: res.financialSnapshot || financialSnapshot || undefined,
              paymentWarning: res.paymentWarning,
              modality,
              meetingLink:
                modality === 'Telehealth' && meetingLink.trim() ? meetingLink.trim() : undefined,
              assessmentUrl: res.assessmentUrl,
              assessmentDispatchStatus: res.assessmentDispatchStatus,
            };

            setResult(successData);
            onAppointmentBooked?.(successData);
            resolve(true);
          } else {
            setError(res.error || 'حدث خطأ أثناء تسجيل الموعد.');
            resolve(false);
          }
        } catch (err) {
          const msg = err instanceof Error ? err.message : 'فشل الاتصال بالخادم';
          setError(msg);
          resolve(false);
        }
      });
    });
  };

  const resetBooking = () => {
    setResult(null);
    setError(null);
    setSelectedPatient(null);
    setSelectedSlot(null);
    setSelectedSlotMeta(null);
    setSelectedCatalogItemId(null);
    setIsConfirmed(true);
    setFinancialSnapshot(null);
    setNotes('');
    setModality('In-Clinic');
    setMeetingLink('');
    setSelectedDate(getClinicToday());
  };

  return {
    // Patient
    selectedPatient,
    setSelectedPatient,

    // Practitioner
    practitionerId,
    setPractitionerId,
    selectedDoctor,
    doctorCustomization,
    effectiveCatalogItems,
    practitionerFilteredItems,

    // Catalog & Services
    catalogItems,
    catalogLoading,
    selectedCatalogItemId,
    setSelectedCatalogItemId,
    selectedItem,
    selectedEffectiveItem,
    categoryFilter,
    setCategoryFilter,
    visibleCatalogItems,

    // Date & Slot
    selectedDate,
    setSelectedDate,
    selectedSlot,
    setSelectedSlot,
    selectedSlotMeta,
    setSelectedSlotMeta,

    // Modality
    modality,
    setModality,
    meetingLink,
    setMeetingLink,

    // Financial, Notes, Confirmation
    financialSnapshot,
    setFinancialSnapshot,
    notes,
    setNotes,
    isConfirmed,
    setIsConfirmed,

    // Submission & Feedback
    isPending,
    error,
    setError,
    result,
    setResult,
    canProceed,
    submitBooking,
    resetBooking,
  };
}
