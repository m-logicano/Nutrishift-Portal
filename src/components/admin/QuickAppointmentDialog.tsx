'use client';

import React, { useState, useEffect, useTransition, useMemo } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import {
  CalendarPlus,
  X,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ChevronDown,
  Ticket,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { getClinicToday } from '@/lib/timezone';
import { type ClinicDefaults, getPrimaryBranch } from '@/modules/admin/clinic-settings.types';
import type { CatalogItem } from '@/modules/catalog/types';
import { CATALOG_CONFIG } from '@/config/catalog';
import { getCatalogDiscountsCopy } from '@/copy/catalog-discounts';
import { formatDateDDMMYYYY } from '@/lib/formatters/date';
import {
  receptionBookAppointmentAction,
  createWalkInPatientAction,
} from '@/actions/admin';
import { useSafeLocale } from '@/lib/i18n/LocaleContext';
import { PatientSearchCombobox, type SelectedPatient } from './PatientSearchCombobox';
import { ReceptionSlotGrid } from './ReceptionSlotGrid';
import { AppointmentModalitySelector } from './AppointmentModalitySelector';
import { formatTime12h } from '@/lib/formatters/time';
import { validateEgyptianPhone } from './QuickPatientCreateDialog';
import type { BookingSuccessData } from './BookingSuccessView';
import { FinancialPaymentControl } from './FinancialPaymentControl';
import { AppointmentFeeDisplay } from './appointments/AppointmentFeeDisplay';
import { AppointmentPatientTrigger } from './appointments/AppointmentPatientTrigger';
import type { AppointmentFinancialSnapshot } from '@/modules/billing/types';
import { APPOINTMENTS_COPY } from '@/copy/appointments';
import { AssessmentLinkActions } from '@/components/assessments/AssessmentLinkActions';
import { PrimaryGoalSelectorField } from '@/components/forms';
import type { PatientPrimaryGoal } from '@/config/clinical-profile';
import {
  resolveDoctorCustomization,
  resolveEffectiveCatalogItems,
} from '@/modules/catalog/domain/practitioner-customization-resolver';
import { resolveDefaultServiceSelection } from '@/modules/appointments/domain/service-selection';
import type { EffectiveCatalogItem } from '@/modules/catalog/domain/contracts/booking-customization.contract';
import {
  FamilyAccountSelector,
  type FamilyRole,
} from './patients/FamilyAccountSelector';
import type { FamilyAccountLookupResult } from '@/lib/erpnext/types';
import type { Slot } from '@/modules/appointments/types';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaults: ClinicDefaults;
  practitionerServices?: Record<string, string[]>;
  onAppointmentBooked?: (booking: BookingSuccessData) => void;
  onReviewPaymentInDirectory?: (booking: BookingSuccessData) => void;
  initialPatient?: SelectedPatient | null;
  initialDate?: string;
  initialPractitionerId?: string;
}

export interface QuickBookingConfirmationPanelProps {
  result: BookingSuccessData;
  locale?: string;
  onBookAnother: () => void;
  onClose: () => void;
  onReviewInDirectory?: (booking: BookingSuccessData) => void;
}

export function QuickBookingConfirmationPanel({
  result,
  locale = 'ar',
  onBookAnother,
  onClose,
  onReviewInDirectory,
}: QuickBookingConfirmationPanelProps) {
  const copy = locale === 'en' ? APPOINTMENTS_COPY.en : APPOINTMENTS_COPY.ar;
  const warningCopy = copy.bookingPaymentWarning;
  const hasWarning = Boolean(result.paymentWarning);

  return (
    <div className="py-4 space-y-5 text-center">
      <div
        className={cn(
          'w-14 h-14 rounded-2xl border flex items-center justify-center mx-auto shadow-xs',
          hasWarning
            ? 'bg-amber-50 text-amber-700 border-amber-200'
            : 'bg-emerald-50 text-emerald-600 border-emerald-100'
        )}
      >
        {hasWarning ? (
          <AlertCircle className="w-8 h-8 text-amber-600" />
        ) : (
          <CheckCircle2 className="w-8 h-8 text-emerald-600" />
        )}
      </div>

      <div>
        <h3 className="text-lg font-bold text-slate-900">
          {hasWarning ? warningCopy.title : 'تم تسجيل وتثبيت الحجز بنجاح!'}
        </h3>
        <p className="text-xs text-slate-500 mt-1">
          {hasWarning
            ? warningCopy.uncollectedNote
            : 'تم تسجيل الحجز بنجاح وإصدار رقم الدور للمريض'}
        </p>
      </div>

      {hasWarning && (
        <div
          role="alert"
          className="rounded-xl border border-amber-300 bg-amber-50/90 p-3.5 text-right space-y-2"
        >
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <Badge variant="outline" className="bg-amber-100 text-amber-900 border-amber-300 text-[11px] font-bold">
              {warningCopy.unpaidBadge}
            </Badge>
          </div>
          <p className="text-xs font-mono text-rose-700 bg-white/80 border border-rose-200 rounded-lg px-2.5 py-2 break-words">
            {result.paymentWarning}
          </p>
        </div>
      )}

      <div
        className={cn(
          'rounded-2xl border p-4 text-right space-y-3',
          hasWarning
            ? 'border-amber-200/90 bg-amber-50/40'
            : 'border-emerald-200/90 bg-emerald-50/50'
        )}
      >
        <div
          className={cn(
            'flex items-center justify-between pb-2 border-b',
            hasWarning ? 'border-amber-200/60' : 'border-emerald-200/60'
          )}
        >
          <div className="flex items-center gap-2">
            <Ticket className={cn('w-4 h-4', hasWarning ? 'text-amber-700' : 'text-emerald-700')} />
            <span className={cn('text-xs font-bold', hasWarning ? 'text-amber-950' : 'text-emerald-950')}>
              رقم الدور:{' '}
              <span className={cn('text-sm font-mono font-extrabold', hasWarning ? 'text-amber-800' : 'text-emerald-800')}>
                {result.queueToken ?? 1}
              </span>
            </span>
          </div>
          <Badge
            variant="outline"
            className={cn(
              'font-mono text-[11px] bg-white',
              hasWarning ? 'text-amber-800 border-amber-300' : 'text-emerald-800 border-emerald-300'
            )}
          >
            {result.appointmentId}
          </Badge>
        </div>

        <div className="grid grid-cols-2 gap-3 text-xs">
          <div>
            <span className="text-slate-500 block text-[11px]">المريض:</span>
            <AppointmentPatientTrigger
              patientId={result.patientId}
              patientName={result.patientName}
              patientPhone={result.patientPhone}
              patientEmail={result.patientEmail}
              locale={locale === 'en' ? 'en' : 'ar'}
              className="font-bold text-slate-900"
            />
          </div>
          <div>
            <span className="text-slate-500 block text-[11px]">الطبيب:</span>
            <span className="font-bold text-slate-900">{result.practitionerName}</span>
          </div>
          <div>
            <span className="text-slate-500 block text-[11px]">الموعد:</span>
            <span className={cn('font-bold font-mono', hasWarning ? 'text-amber-900' : 'text-emerald-900')}>
              {result.appointmentDate} · {formatTime12h(result.scheduledTime, { locale })}
            </span>
            {result.modality === 'Telehealth' && (
              <span className="block text-[10px] text-blue-700 font-sans font-semibold mt-0.5">
                📹 كشف أونلاين
              </span>
            )}
          </div>
          <div>
            <span className="text-slate-500 block text-[11px]">
              {hasWarning ? `${warningCopy.feeLabel}:` : 'الرسوم:'}
            </span>
            {hasWarning ? (
              <span className="font-bold font-mono text-amber-800">
                {result.paidAmount ?? 0} {result.currency}
              </span>
            ) : (
              <AppointmentFeeDisplay
                grossFee={result.financialSnapshot?.serviceFeeGross}
                discountAmount={result.financialSnapshot?.discountAmount}
                netAmount={result.financialSnapshot?.netAmount ?? result.paidAmount ?? 0}
                paidAmount={result.financialSnapshot?.paidAmount ?? result.paidAmount ?? 0}
                paymentStatus={result.financialSnapshot?.paymentStatus}
                currencyLabel={result.currency}
                locale={locale === 'en' ? 'en' : 'ar'}
                size="sm"
                netClassName="text-emerald-800"
              />
            )}
          </div>
        </div>
      </div>

      {result.appointmentId && result.patientId && (
        <AssessmentLinkActions
          appointmentId={result.appointmentId}
          patientId={result.patientId}
          patientName={result.patientName}
          patientPhone={result.patientPhone}
          assessmentUrl={result.assessmentUrl}
          variant="card"
          locale={locale === 'en' ? 'en' : 'ar'}
        />
      )}

      <div className="flex items-center justify-center gap-3 pt-2">
        <Button
          type="button"
          onClick={onBookAnother}
          variant="outline"
          className="h-10 px-5 text-xs font-semibold rounded-xl"
        >
          حجز موعد آخر
        </Button>
        {hasWarning ? (
          <Button
            type="button"
            onClick={() => {
              onReviewInDirectory?.(result);
              onClose();
            }}
            className="h-10 px-6 text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white rounded-xl shadow-xs"
          >
            {onReviewInDirectory ? warningCopy.collectRetryHint : warningCopy.closeAndCollectHint}
          </Button>
        ) : (
          <Button
            type="button"
            onClick={onClose}
            className="h-10 px-6 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl shadow-xs"
          >
            إتمام وإغلاق
          </Button>
        )}
      </div>
    </div>
  );
}

export function QuickAppointmentDialog({
  open,
  onOpenChange,
  defaults,
  practitionerServices: propPractitionerServices,
  onAppointmentBooked,
  onReviewPaymentInDirectory,
  initialPatient = null,
  initialDate,
  initialPractitionerId,
}: Props) {
  const { locale } = useSafeLocale();
  const practitionerServices = useMemo(
    () => propPractitionerServices || defaults.practitionerServices || {},
    [propPractitionerServices, defaults.practitionerServices]
  );
  const [isPending, startTransition] = useTransition();

  // Patient State
  const [selectedPatient, setSelectedPatient] = useState<SelectedPatient | null>(initialPatient);
  const [patientMode, setPatientMode] = useState<'existing' | 'new'>('existing');

  // Inline Quick Patient Fields
  const [newPatientName, setNewPatientName] = useState('');
  const [newPatientPhone, setNewPatientPhone] = useState('');
  const [newPatientSex, setNewPatientSex] = useState<'Female' | 'Male'>('Female');
  const [isFamilyMember, setIsFamilyMember] = useState(false);
  const [primaryAccount, setPrimaryAccount] = useState<FamilyAccountLookupResult | null>(null);
  const [familyRole, setFamilyRole] = useState<FamilyRole>('Child');
  const [isCreatingPatient, startPatientTransition] = useTransition();

  // Appointment Configuration
  const [practitionerId, setPractitionerId] = useState<string>(() => {
    return initialPractitionerId || defaults.activePractitioners[0]?.id || 'dr-mahmoud-mostafa';
  });
  const [catalogItems, setCatalogItems] = useState<CatalogItem[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [selectedCatalogItemId, setSelectedCatalogItemId] = useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'consultation' | 'follow_up' | 'package_session'>('all');

  // Date & Slot Selection
  const [selectedDate, setSelectedDate] = useState(() => initialDate || getClinicToday());
  const [selectedSlot, setSelectedSlot] = useState<string | null>(null);
  const [selectedSlotMeta, setSelectedSlotMeta] = useState<Slot | null>(null);
  const [isConfirmed, setIsConfirmed] = useState(true);
  const [notes, setNotes] = useState('');
  const [primaryGoal, setPrimaryGoal] = useState<PatientPrimaryGoal | undefined>(
    initialPatient?.primaryGoal ?? undefined
  );
  const [financialSnapshot, setFinancialSnapshot] = useState<AppointmentFinancialSnapshot | null>(null);

  // Modality (In-Clinic vs Telehealth)
  const [modality, setModality] = useState<'In-Clinic' | 'Telehealth'>('In-Clinic');
  const [meetingLink, setMeetingLink] = useState('');

  const copy = locale === 'en' ? APPOINTMENTS_COPY.en : APPOINTMENTS_COPY.ar;

  // Status & Success States
  const [result, setResult] = useState<BookingSuccessData | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Phone Validation for new patient
  const newPhoneValidation = validateEgyptianPhone(newPatientPhone);
  const isInlinePatientValid =
    newPatientName.trim().length >= 2 && newPhoneValidation.isValid;

  // Resolve active doctor customization (Feature 029 & 051)
  const doctorCustomization = useMemo(() => {
    return resolveDoctorCustomization(
      defaults.practitionerCustomizations,
      practitionerId,
      defaults.activePractitioners
    );
  }, [defaults.practitionerCustomizations, defaults.activePractitioners, practitionerId]);

  const [serverEffectiveItems, setServerEffectiveItems] = useState<EffectiveCatalogItem[] | null>(null);

  // Project catalog items into effective items with doctor overrides & active date-bound discounts
  const effectiveCatalogItems = useMemo<EffectiveCatalogItem[]>(() => {
    if (serverEffectiveItems) return serverEffectiveItems;
    return resolveEffectiveCatalogItems(catalogItems, doctorCustomization);
  }, [serverEffectiveItems, catalogItems, doctorCustomization]);

  // Selected Entities
  const selectedEffectiveItem = effectiveCatalogItems.find((i) => i.id === selectedCatalogItemId);
  const selectedItem = catalogItems.find((i) => i.id === selectedCatalogItemId);
  const selectedDoctor = defaults.activePractitioners.find((p) => p.id === practitionerId);

  // Synchronize initialPatient if changed from prop
  const [prevInitial, setPrevInitial] = useState(initialPatient);
  if (initialPatient !== prevInitial) {
    setPrevInitial(initialPatient);
    if (initialPatient) {
      setSelectedPatient(initialPatient);
      setPatientMode('existing');
    }
  }

  // Handle open state transition cleanly
  const handleOpenChange = (nextOpen: boolean) => {
    if (nextOpen) {
      setError(null);
      setResult(null);
      if (!initialPatient) {
        setSelectedPatient(null);
        setPatientMode('existing');
      }
      setNewPatientName('');
      setNewPatientPhone('');
      setNewPatientSex('Female');
      setSelectedSlot(null);
      setSelectedSlotMeta(null);
      setFinancialSnapshot(null);
      setIsConfirmed(true);
      setNotes('');
      setPrimaryGoal(initialPatient?.primaryGoal ?? undefined);
      setSelectedDate(initialDate || getClinicToday());
      if (initialPractitionerId) {
        setPractitionerId(initialPractitionerId);
      }
    }
    onOpenChange(nextOpen);
  };

  useEffect(() => {
    if (open) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (initialDate) setSelectedDate(initialDate);
      if (initialPractitionerId) setPractitionerId(initialPractitionerId);
    }
  }, [open, initialDate, initialPractitionerId]);

  // Fetch effective catalog items via HTTP GET Route Handler (Rule 15 — no Server Actions in useEffect)
  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    async function loadEffectivePrices() {
      setCatalogLoading(true);
      try {
        const url = CATALOG_CONFIG.api.effectivePrices({
          date: selectedDate,
          practitionerId: practitionerId || undefined,
          channel: 'staff',
          currency: 'EGP',
        });
        const res = await fetch(url, { signal: controller.signal });
        if (!res.ok) return;
        const data = (await res.json()) as { success?: boolean; services?: EffectiveCatalogItem[] };
        if (controller.signal.aborted || !data.services) return;
        setServerEffectiveItems(data.services);
        setCatalogItems(
          data.services.map((s) => ({
            id: s.id,
            item_code: s.item_code,
            item_name: s.item_name,
            item_group: s.item_group,
            description: s.description,
            service_type: s.service_type,
            duration_minutes: s.base_duration_minutes,
            standard_rate_egp: s.base_rate_egp,
            standard_rate_usd: s.effective_rate_usd,
            is_active: s.is_active,
            is_subscription_package:
              s.service_type === 'package_session' ||
              s.service_type === 'online_nutrition_program',
          }))
        );
      } catch (err) {
        if (controller.signal.aborted) return;
        console.error('[QuickAppointmentDialog] Failed to fetch effective prices:', err);
      } finally {
        if (!controller.signal.aborted) setCatalogLoading(false);
      }
    }
    void loadEffectivePrices();
    return () => {
      controller.abort();
    };
  }, [open, selectedDate, practitionerId]);

  // Filter catalog items based on practitioner customizations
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

  // Auto-reset or select valid service during render when doctor or filtered list changes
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

  const visibleCatalogItems =
    categoryFilter === 'all'
      ? practitionerFilteredItems
      : practitionerFilteredItems.filter((i) => i.service_type === categoryFilter);

  const handleSelectInlinePrimaryAccount = (acc: FamilyAccountLookupResult | null) => {
    setPrimaryAccount(acc);
    if (acc && acc.mobile && !newPatientPhone) {
      setNewPatientPhone(acc.mobile);
    }
  };

  // Handle Quick Inline Patient Creation
  const handleCreateInlinePatient = () => {
    if (!isInlinePatientValid) return;
    if (isFamilyMember && !primaryAccount) {
      setError('يرجى تحديد حساب ولي الأمر / الحساب الرئيسي للربط العائلي.');
      return;
    }
    setError(null);
    startPatientTransition(async () => {
      const res = await createWalkInPatientAction({
        patientName: newPatientName.trim(),
        phone: newPhoneValidation.normalized,
        sex: newPatientSex,
        primaryGoal,
        phoneCountry: 'eg',
        country: 'Egypt',
        countryCode: 'EG',
        isFamilyMember,
        primaryCustomerId: isFamilyMember ? primaryAccount?.customerId : undefined,
        primaryPatientId: isFamilyMember ? primaryAccount?.patientId : undefined,
        familyRole: isFamilyMember ? familyRole : undefined,
      });

      if (res.success) {
        const created: SelectedPatient = {
          patientId: res.patientId,
          patientName: res.patientName,
          email: res.email,
          phone: res.phone,
          primaryGoal: res.primaryGoal ?? null,
        };
        setSelectedPatient(created);
        setPatientMode('existing');
        setIsFamilyMember(false);
        setPrimaryAccount(null);
        setFamilyRole('Child');
      } else {
        setError(res.error || 'فشل تسجيل المريض الجديد.');
      }
    });
  };

  // Submit Final Booking
  const handleConfirmBooking = () => {
    if (!selectedPatient || !practitionerId || !selectedCatalogItemId || !selectedSlot) {
      setError('يرجى تحديد المريض والخدمة وموعد الحجز قبل التأكيد.');
      return;
    }
    setError(null);

    startTransition(async () => {
      const res = await receptionBookAppointmentAction({
        patientId: selectedPatient.patientId,
        patientName: selectedPatient.patientName,
        patientEmail: selectedPatient.email,
        practitionerId,
        catalogItemId: selectedCatalogItemId,
        appointmentDate: selectedDate,
        slotStartTime: selectedSlot,
        periodIndex: selectedSlotMeta?.periodIndex,
        currency: 'EGP',
        notes: notes?.trim() ? notes.trim() : undefined,
        primaryGoal,
        financialSnapshot: financialSnapshot || undefined,
        isConfirmed,
        custom_modality: modality,
        custom_meeting_link: modality === 'Telehealth' && meetingLink.trim() ? meetingLink.trim() : undefined,
      });

      if (res.success) {
        const successData: BookingSuccessData = {
          appointmentId: res.appointmentId,
          queueToken: res.queueToken,
          bookingMode: res.bookingMode,
          sequentialTurnNumber: res.sequentialTurnNumber,
          patientId: selectedPatient.patientId,
          patientName: selectedPatient.patientName,
          patientPhone: selectedPatient.phone,
          patientEmail: selectedPatient.email,
          practitionerId,
          practitionerName: selectedDoctor?.name || practitionerId,
          practitionerSpecialty: selectedDoctor?.specialty,
          serviceId: selectedCatalogItemId,
          serviceName: res.serviceName || selectedEffectiveItem?.item_name || selectedItem?.item_name || 'كشف عيادة',
          durationMinutes: res.durationMinutes ?? selectedEffectiveItem?.effective_duration_minutes ?? defaults.defaultAppointmentDurationMinutes,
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
          meetingLink: modality === 'Telehealth' && meetingLink.trim() ? meetingLink.trim() : undefined,
          assessmentUrl: res.assessmentUrl,
          assessmentDispatchStatus: res.assessmentDispatchStatus,
        };

        setResult(successData);
        onAppointmentBooked?.(successData);
      } else {
        setError(res.error || 'حدث خطأ أثناء تسجيل الموعد.');
      }
    });
  };

  const handleBookAnother = () => {
    setResult(null);
    setError(null);
    setSelectedPatient(null);
    setSelectedSlot(null);
    setSelectedSlotMeta(null);
    setIsConfirmed(true);
    setFinancialSnapshot(null);
    setNotes('');
    setPrimaryGoal(undefined);
    setModality('In-Clinic');
    setMeetingLink('');
    setPatientMode('existing');
    setSelectedDate(getClinicToday());
  };

  const canProceed = !!selectedPatient && !!practitionerId && !!selectedCatalogItemId && !!selectedSlot;

  return (
    <Dialog.Root open={open} onOpenChange={handleOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-slate-950/40 backdrop-blur-sm z-50 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
        <Dialog.Content
          className="fixed left-[50%] top-[50%] z-50 translate-x-[-50%] translate-y-[-50%] w-full max-w-2xl max-h-[92vh] flex flex-col bg-white rounded-2xl shadow-2xl border border-slate-200/90 overflow-hidden data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 duration-200"
          dir="rtl"
        >
          {/* Header */}
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-white shrink-0">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-100 flex items-center justify-center shrink-0">
                <CalendarPlus className="w-4 h-4" />
              </div>
              <div>
                <Dialog.Title className="text-base font-bold text-slate-900 leading-tight">
                  حجز موعد سريع (Quick Appointment)
                </Dialog.Title>
                <Dialog.Description className="text-xs text-slate-500 mt-0.5">
                  حجز فوري لفرع {getPrimaryBranch(defaults).nameAr}
                </Dialog.Description>
              </div>
            </div>
            <Dialog.Close asChild>
              <button
                type="button"
                className="text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors rounded-lg p-1.5"
                aria-label="إغلاق"
              >
                <X className="w-4 h-4" />
              </button>
            </Dialog.Close>
          </div>

          {/* Error Banner */}
          {error && (
            <div className="mx-6 mt-4 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 flex items-center gap-2 shrink-0">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Modal Body */}
          <div className="flex-1 overflow-y-auto p-6 space-y-5">
            {result ? (
              <QuickBookingConfirmationPanel
                result={result}
                locale={locale}
                onBookAnother={handleBookAnother}
                onClose={() => onOpenChange(false)}
                onReviewInDirectory={onReviewPaymentInDirectory}
              />
            ) : (
              /* Booking Wizard Form */
              <div className="space-y-5">
                {/* ── STEP 1: PATIENT SELECTION / INLINE QUICK-INTAKE ── */}
                <div className="rounded-xl border border-slate-200/90 bg-slate-50/50 p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className={cn(
                        'w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold shrink-0',
                        selectedPatient ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-700'
                      )}>
                        {selectedPatient ? '✓' : '1'}
                      </div>
                      <span className="text-xs font-bold text-slate-900">المريض</span>
                    </div>

                    {!selectedPatient && (
                      <div className="flex items-center bg-slate-200/70 p-0.5 rounded-lg text-[11px]">
                        <button
                          type="button"
                          onClick={() => setPatientMode('existing')}
                          className={cn(
                            'px-2.5 py-1 rounded-md transition-all font-semibold',
                            patientMode === 'existing'
                              ? 'bg-white text-emerald-950 shadow-2xs font-bold'
                              : 'text-slate-600 hover:text-slate-900'
                          )}
                        >
                          بحث مسجل
                        </button>
                        <button
                          type="button"
                          onClick={() => setPatientMode('new')}
                          className={cn(
                            'px-2.5 py-1 rounded-md transition-all font-semibold',
                            patientMode === 'new'
                              ? 'bg-white text-emerald-950 shadow-2xs font-bold'
                              : 'text-slate-600 hover:text-slate-900'
                          )}
                        >
                          + مريض جديد
                        </button>
                      </div>
                    )}
                  </div>

                  {selectedPatient ? (
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50/80 p-3 flex items-center justify-between">
                      <div>
                        <div className="font-bold text-slate-900 text-xs">{selectedPatient.patientName}</div>
                        <div className="text-[11px] text-slate-600 font-mono mt-0.5">
                          {selectedPatient.patientId} {selectedPatient.phone && `· ${selectedPatient.phone}`}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedPatient(null)}
                        className="text-xs text-slate-500 hover:text-red-600 font-semibold underline"
                      >
                        تغيير
                      </button>
                    </div>
                  ) : patientMode === 'existing' ? (
                    <PatientSearchCombobox
                      selectedPatient={selectedPatient}
                      onSelect={(p) => {
                        setSelectedPatient(p);
                        setPrimaryGoal(p?.primaryGoal ?? undefined);
                      }}
                      onCreateNew={() => {
                        setPatientMode('new');
                        setIsFamilyMember(false);
                        setPrimaryAccount(null);
                        setFamilyRole('Child');
                      }}
                      hideLabel
                      showSelectedBadge={false}
                      size="sm"
                    />
                  ) : (
                    /* Inline Quick Patient Form */
                    <div className="space-y-3 pt-1">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <label className="text-[11px] font-bold text-slate-700">اسم المريض بالكامل *</label>
                          <Input
                            type="text"
                            value={newPatientName}
                            onChange={(e) => setNewPatientName(e.target.value)}
                            placeholder="مثال: أحمد محمود إبراهيم"
                            className="h-9 text-xs rounded-lg"
                            dir="rtl"
                            autoFocus
                          />
                        </div>

                        <div className="space-y-1">
                          <div className="flex items-center justify-between">
                            <label className="text-[11px] font-bold text-slate-700">رقم الهاتف / واتساب *</label>
                            {newPatientPhone && (
                              <span className="text-[10px] text-emerald-600 font-medium">
                                {newPhoneValidation.carrier}
                              </span>
                            )}
                          </div>
                          <Input
                            type="tel"
                            value={newPatientPhone}
                            onChange={(e) => setNewPatientPhone(e.target.value)}
                            placeholder="01012345678"
                            className="h-9 text-xs font-mono text-right rounded-lg"
                            dir="ltr"
                          />
                        </div>
                      </div>

                      {/* Family Account Selector (US6) */}
                      <FamilyAccountSelector
                        isFamilyMember={isFamilyMember}
                        onIsFamilyMemberChange={setIsFamilyMember}
                        selectedAccount={primaryAccount}
                        onSelectAccount={handleSelectInlinePrimaryAccount}
                        familyRole={familyRole}
                        onFamilyRoleChange={setFamilyRole}
                        disabled={isCreatingPatient}
                      />

                      {/* Gender Selector & Quick Save */}
                      <div className="flex items-center justify-between gap-3 pt-1">
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] font-bold text-slate-700">الجنس:</span>
                          <button
                            type="button"
                            onClick={() => setNewPatientSex('Female')}
                            className={cn(
                              'px-3 py-1 rounded-lg text-xs font-semibold border transition-all',
                              newPatientSex === 'Female'
                                ? 'bg-emerald-50 border-emerald-600 text-emerald-950 font-bold'
                                : 'bg-white border-slate-200 text-slate-600'
                            )}
                          >
                            أنثى
                          </button>
                          <button
                            type="button"
                            onClick={() => setNewPatientSex('Male')}
                            className={cn(
                              'px-3 py-1 rounded-lg text-xs font-semibold border transition-all',
                              newPatientSex === 'Male'
                                ? 'bg-emerald-50 border-emerald-600 text-emerald-950 font-bold'
                                : 'bg-white border-slate-200 text-slate-600'
                            )}
                          >
                            ذكر
                          </button>
                        </div>

                        <Button
                          type="button"
                          onClick={handleCreateInlinePatient}
                          disabled={!isInlinePatientValid || isCreatingPatient}
                          className="h-8 px-4 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg"
                        >
                          {isCreatingPatient ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <span>حفظ المريض ومتابعة</span>
                          )}
                        </Button>
                      </div>
                    </div>
                  )}
                </div>

                {/* ── STEP 2: DOCTOR & CLINICAL SERVICE ── */}
                <div className={cn(
                  'rounded-xl border border-slate-200/90 bg-slate-50/50 p-4 space-y-3 transition-opacity',
                  !selectedPatient && 'opacity-50 pointer-events-none'
                )}>
                  <div className="flex items-center gap-2">
                    <div className={cn(
                      'w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold shrink-0',
                      selectedCatalogItemId ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-700'
                    )}>
                      {selectedCatalogItemId ? '✓' : '2'}
                    </div>
                    <span className="text-xs font-bold text-slate-900">الطبيب والخدمة المطلوبة</span>
                  </div>

                  {/* Doctor select */}
                  <div className="relative">
                    <select
                      value={practitionerId}
                      onChange={(e) => setPractitionerId(e.target.value)}
                      className="w-full h-10 px-3.5 pl-9 rounded-xl bg-white border border-slate-300 text-slate-900 text-xs font-semibold focus:outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20 transition-all cursor-pointer appearance-none"
                    >
                      {defaults.activePractitioners
                        .filter((p) => p.active)
                        .map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} ({p.specialty})
                          </option>
                        ))}
                    </select>
                    <ChevronDown className="w-4 h-4 text-slate-500 absolute left-3 top-3 pointer-events-none" />
                  </div>

                  {/* Category Filter Chips */}
                  <div className="flex items-center gap-1.5 flex-wrap pt-1">
                    <button
                      type="button"
                      onClick={() => setCategoryFilter('all')}
                      className={cn(
                        'px-2.5 py-1 text-[11px] rounded-lg font-semibold transition-all',
                        categoryFilter === 'all'
                          ? 'bg-slate-900 text-white'
                          : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                      )}
                    >
                      الكل ({practitionerFilteredItems.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setCategoryFilter('consultation')}
                      className={cn(
                        'px-2.5 py-1 text-[11px] rounded-lg font-semibold transition-all',
                        categoryFilter === 'consultation'
                          ? 'bg-slate-900 text-white'
                          : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                      )}
                    >
                      كشوفات ({practitionerFilteredItems.filter((i) => i.service_type === 'consultation').length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setCategoryFilter('follow_up')}
                      className={cn(
                        'px-2.5 py-1 text-[11px] rounded-lg font-semibold transition-all',
                        categoryFilter === 'follow_up'
                          ? 'bg-slate-900 text-white'
                          : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                      )}
                    >
                      متابعات ({practitionerFilteredItems.filter((i) => i.service_type === 'follow_up').length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setCategoryFilter('package_session')}
                      className={cn(
                        'px-2.5 py-1 text-[11px] rounded-lg font-semibold transition-all',
                        categoryFilter === 'package_session'
                          ? 'bg-slate-900 text-white'
                          : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                      )}
                    >
                      باقات ({practitionerFilteredItems.filter((i) => i.service_type === 'package_session').length})
                    </button>
                  </div>

                  {/* Service Items Grid */}
                  {catalogLoading ? (
                    <div className="h-16 flex items-center justify-center text-xs text-slate-400 gap-2">
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-600" />
                      <span>جاري تحميل الخدمات...</span>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 max-h-40 overflow-y-auto">
                      {visibleCatalogItems.map((item) => {
                        const isSelected = item.id === selectedCatalogItemId;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => setSelectedCatalogItemId(item.id)}
                            className={cn(
                              'p-2.5 rounded-xl border text-right transition-all flex items-center justify-between text-xs',
                              isSelected
                                ? 'bg-emerald-50 border-emerald-600 ring-2 ring-emerald-500/20 text-emerald-950 font-bold'
                                : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                            )}
                          >
                            <div className="min-w-0 pr-1">
                              <div className="truncate text-xs font-semibold">{item.item_name}</div>
                              <div className="text-[10px] text-slate-500 font-mono mt-0.5 flex items-center gap-1.5">
                                <span>{item.effective_duration_minutes} دقيقة</span>
                                {item.has_duration_override && (
                                  <span className="text-[9px] font-semibold text-amber-700 bg-amber-50 border border-amber-200/60 rounded px-1 py-0">
                                    {copy.customization?.customDurationBadge ?? 'مخصص'}
                                  </span>
                                )}
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0 flex-wrap justify-end">
                              {item.original_rate_egp !== undefined &&
                              item.original_rate_egp > item.effective_rate_egp && (
                                <span className="font-mono text-[10px] line-through text-slate-400">
                                  {item.original_rate_egp} EGP
                                </span>
                              )}
                              <span className="font-mono font-bold text-emerald-800 text-xs">
                                {item.effective_rate_egp} EGP
                              </span>
                              {item.applied_discount && (
                                <span
                                  title={getCatalogDiscountsCopy(locale).badges.untilDate(
                                    formatDateDDMMYYYY(item.applied_discount.valid_upto)
                                  )}
                                  className="text-[9px] font-bold text-[#1C3B2B] bg-amber-100 border border-[#C59B48]/40 rounded px-1 py-0"
                                >
                                  {item.applied_discount.kind === 'percent'
                                    ? getCatalogDiscountsCopy(locale).badges.percentOff(
                                        item.applied_discount.value
                                      )
                                    : getCatalogDiscountsCopy(locale).badges.fixedOff(
                                        item.applied_discount.value,
                                        'EGP'
                                      )}
                                </span>
                              )}
                              {item.has_rate_override && (
                                <span className="text-[9px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200/60 rounded px-1 py-0">
                                  {copy.customization?.customRateBadge ?? 'مخصص'}
                                </span>
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* ── STEP 3: DATE & SLOT PICKER ── */}
                <div className={cn(
                  'rounded-xl border border-slate-200/90 bg-slate-50/50 p-4 space-y-3 transition-opacity',
                  (!selectedPatient || !selectedCatalogItemId) && 'opacity-50 pointer-events-none'
                )}>
                  <div className="flex items-center gap-2">
                    <div className={cn(
                      'w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold shrink-0',
                      selectedSlot ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-700'
                    )}>
                      {selectedSlot ? '✓' : '3'}
                    </div>
                    <span className="text-xs font-bold text-slate-900">تاريخ ووقت الموعد المتاح</span>
                  </div>

                  {/* Modality Selector: In-Clinic vs Telehealth */}
                  <AppointmentModalitySelector
                    modality={modality}
                    onChangeModality={setModality}
                    meetingLink={meetingLink}
                    onChangeMeetingLink={setMeetingLink}
                    locale={locale}
                    className="border-b border-slate-200/70"
                  />

                  <ReceptionSlotGrid
                    practitionerId={practitionerId}
                    durationMinutes={selectedEffectiveItem?.effective_duration_minutes ?? defaults.defaultAppointmentDurationMinutes}
                    selectedDate={selectedDate}
                    onDateChange={setSelectedDate}
                    selectedSlot={selectedSlot}
                    onSlotSelect={setSelectedSlot}
                    onSlotMetaSelect={setSelectedSlotMeta}
                  />
                </div>

                {/* ── STEP 4: FINANCIAL & PAYMENT CONTROL ── */}
                {selectedItem && (
                  <div className="space-y-1">
                    <FinancialPaymentControl
                      mode="creation"
                      serviceFeeGross={selectedEffectiveItem?.effective_rate_egp ?? selectedItem.standard_rate_egp ?? defaults.consultationFees.initialEGP}
                      appliedPromoDiscount={selectedEffectiveItem?.applied_discount ?? null}
                      onChange={setFinancialSnapshot}
                      compact={true}
                    />
                  </div>
                )}

                {/* ── STEP 5: PRIMARY GOAL & OPTIONAL NOTES ── */}
                <PrimaryGoalSelectorField
                  id="quick-dialog-primary-goal"
                  value={primaryGoal ?? null}
                  onChange={setPrimaryGoal}
                  locale={locale === 'en' ? 'en' : 'ar'}
                  variant="select"
                />

                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-slate-600">ملاحظات الزيارة (اختياري)</label>
                  <Input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="أي ملاحظات تخص حالة المريض أو تفاصيل الحضور..."
                    className="h-9 text-xs rounded-lg"
                    dir="rtl"
                  />
                </div>

                {/* ── STEP 6: DELIBERATE CONFIRMATION STATUS SELECTOR ── */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-800 block">
                    {copy.confirmationSelector.label}
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setIsConfirmed(true)}
                      className={cn(
                        'p-2.5 rounded-xl border text-right transition-all flex flex-col gap-1 cursor-pointer select-none',
                        isConfirmed
                          ? 'bg-emerald-50/80 border-emerald-400 ring-2 ring-emerald-500/20 shadow-xs'
                          : 'bg-white border-slate-200 hover:bg-slate-50 opacity-75'
                      )}
                    >
                      <div className="flex items-center justify-between">
                        <span className={cn('text-xs font-black', isConfirmed ? 'text-emerald-900' : 'text-slate-700')}>
                          {copy.confirmationSelector.confirmedOptionTitle}
                        </span>
                        <span className={cn('text-xs font-bold', isConfirmed ? 'text-emerald-600' : 'text-slate-400')}>
                          ✓
                        </span>
                      </div>
                      <p className="text-[10px] text-slate-500 line-clamp-2 leading-tight">
                        {copy.confirmationSelector.confirmedOptionDesc}
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => setIsConfirmed(false)}
                      className={cn(
                        'p-2.5 rounded-xl border text-right transition-all flex flex-col gap-1 cursor-pointer select-none',
                        !isConfirmed
                          ? 'bg-amber-50/80 border-amber-400 ring-2 ring-amber-500/20 shadow-xs'
                          : 'bg-white border-slate-200 hover:bg-slate-50 opacity-75'
                      )}
                    >
                      <div className="flex items-center justify-between">
                        <span className={cn('text-xs font-black', !isConfirmed ? 'text-amber-900' : 'text-slate-700')}>
                          {copy.confirmationSelector.pendingOptionTitle}
                        </span>
                        <span className={cn('text-xs font-bold', !isConfirmed ? 'text-amber-600' : 'text-slate-400')}>
                          ⏳
                        </span>
                      </div>
                      <p className="text-[10px] text-slate-500 line-clamp-2 leading-tight">
                        {copy.confirmationSelector.pendingOptionDesc}
                      </p>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Modal Actions Footer */}
          {!result && (
            <div className="px-6 py-3.5 border-t border-slate-100 bg-slate-50/70 flex items-center justify-between gap-3 shrink-0">
              <div className="text-xs">
                {selectedItem ? (
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-emerald-950 font-mono text-sm">
                      {financialSnapshot
                        ? financialSnapshot.netAmount
                        : (selectedEffectiveItem?.effective_rate_egp ?? selectedItem.standard_rate_egp)}{' '}
                      EGP
                    </span>
                    <span className="text-slate-400">·</span>
                    <span className="text-slate-600 text-[11px]">
                      {selectedEffectiveItem?.effective_duration_minutes ?? selectedItem.duration_minutes} دقيقة
                    </span>
                  </div>
                ) : (
                  <span className="text-slate-400 text-[11px]">* حدد المريض والخدمة والموعد</span>
                )}
              </div>

              <div className="flex items-center gap-2">
                <Dialog.Close asChild>
                  <Button type="button" variant="outline" className="h-9 px-4 text-xs font-semibold rounded-xl">
                    إلغاء
                  </Button>
                </Dialog.Close>

                <Button
                  type="button"
                  onClick={handleConfirmBooking}
                  disabled={!canProceed || isPending}
                  className={cn(
                    'h-9 px-6 text-xs font-bold gap-2 rounded-xl transition-all',
                    canProceed
                      ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs'
                      : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                  )}
                >
                  {isPending ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>جاري التسجيل...</span>
                    </>
                  ) : (
                    <span>تأكيد وتسجيل الحجز</span>
                  )}
                </Button>
              </div>
            </div>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
