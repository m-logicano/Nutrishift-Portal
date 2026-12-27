'use client';

import React, { useState, useEffect, useTransition, useCallback, useMemo } from 'react';
import {
  Stethoscope,
  CheckCircle,
  AlertCircle,
  Loader2,
  Tag,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  Clock,
  Sparkles,
  FileText,
  Layers,
  Plus,
  Check,
  Search,
  X,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { getClinicToday } from '@/lib/timezone';
import { type ClinicDefaults, getPrimaryBranch } from '@/modules/admin/clinic-settings.types';
import type { CatalogItem } from '@/modules/catalog/types';
import type { PatientPackageEntitlement } from '@/modules/catalog/domain/catalog.types';
import type { BookingServiceLine } from '@/modules/appointments/domain/appointment.types';
import type { Slot } from '@/modules/appointments/types';
import { getPatientPackageEntitlementsAction } from '@/actions/catalog';
import { CATALOG_CONFIG } from '@/config/catalog';
import { SERVICES_COPY } from '@/copy/services';
import { getCatalogDiscountsCopy } from '@/copy/catalog-discounts';
import { formatDateDDMMYYYY } from '@/lib/formatters/date';
import { receptionBookAppointmentAction } from '@/actions/admin';
import { useSafeLocale } from '@/lib/i18n/LocaleContext';
import { PatientSearchCombobox, type SelectedPatient } from './PatientSearchCombobox';
import { QuickPatientCreateDialog } from './QuickPatientCreateDialog';
import { ReceptionSlotGrid } from './ReceptionSlotGrid';
import { AppointmentModalitySelector } from './AppointmentModalitySelector';
import { PrimaryGoalSelectorField } from '@/components/forms';
import type { PatientPrimaryGoal } from '@/config/clinical-profile';
import { formatTime12h, isArabicLocale } from '@/lib/formatters/time';
import { BookingSuccessView, type BookingSuccessData } from './BookingSuccessView';
import { FinancialPaymentControl } from './FinancialPaymentControl';
import type { AppointmentFinancialSnapshot } from '@/modules/billing/types';
import { APPOINTMENTS_COPY } from '@/copy/appointments';
import { paginateCatalogServices } from '@/modules/appointments/domain/service-catalog-pagination';
import {
  resolveDoctorCustomization,
  resolveEffectiveCatalogItems,
} from '@/modules/catalog/domain/practitioner-customization-resolver';
import { resolveDefaultServiceSelection } from '@/modules/appointments/domain/service-selection';
import type { EffectiveCatalogItem } from '@/modules/catalog/domain/contracts/booking-customization.contract';

interface Props {
  defaults: ClinicDefaults;
  practitionerServices?: Record<string, string[]>;
  onViewDirectory?: () => void;
  onSwitchToDirectory?: (targetDate?: string) => void;
  onAppointmentBooked?: (booking: BookingSuccessData) => void;
}

export interface BuildQuickBookingFormSuccessParams {
  res: {
    appointmentId: string;
    queueToken?: number;
    bookingMode?: BookingSuccessData['bookingMode'];
    sequentialTurnNumber?: number;
    serviceName?: string;
    durationMinutes?: number;
    scheduledTime?: string;
    paidAmount?: number;
    currency?: string;
    financialSnapshot?: AppointmentFinancialSnapshot;
    paymentWarning?: string;
    assessmentUrl?: string;
    assessmentDispatchStatus?: BookingSuccessData['assessmentDispatchStatus'];
  };
  selectedPatient: {
    patientId: string;
    patientName: string;
    phone?: string;
    email?: string;
  };
  practitionerId: string;
  practitionerName: string;
  practitionerSpecialty?: string;
  selectedCatalogItemId: string;
  fallbackServiceName?: string;
  totalDurationMinutes: number;
  serviceType?: string;
  selectedDate: string;
  selectedSlot: string;
  notes?: string;
  branch: string;
  localFinancialSnapshot?: AppointmentFinancialSnapshot | null;
  modality?: 'In-Clinic' | 'Telehealth';
  meetingLink?: string;
}

export function buildQuickBookingFormSuccessData(
  params: BuildQuickBookingFormSuccessParams
): BookingSuccessData {
  const { res, selectedPatient } = params;
  return {
    appointmentId: res.appointmentId,
    queueToken: res.queueToken,
    bookingMode: res.bookingMode,
    sequentialTurnNumber: res.sequentialTurnNumber,
    patientId: selectedPatient.patientId,
    patientName: selectedPatient.patientName,
    patientPhone: selectedPatient.phone,
    patientEmail: selectedPatient.email,
    practitionerId: params.practitionerId,
    practitionerName: params.practitionerName,
    practitionerSpecialty: params.practitionerSpecialty,
    serviceId: params.selectedCatalogItemId,
    serviceName: res.serviceName || params.fallbackServiceName || '',
    durationMinutes: res.durationMinutes ?? params.totalDurationMinutes,
    serviceType: params.serviceType,
    appointmentDate: params.selectedDate,
    scheduledTime: res.scheduledTime || params.selectedSlot,
    paidAmount: res.paidAmount ?? 0,
    currency: res.currency || 'EGP',
    notes: params.notes?.trim() ? params.notes.trim() : undefined,
    branch: params.branch,
    financialSnapshot: res.financialSnapshot || params.localFinancialSnapshot || undefined,
    paymentWarning: res.paymentWarning,
    modality: params.modality,
    meetingLink: params.meetingLink,
    assessmentUrl: res.assessmentUrl,
    assessmentDispatchStatus: res.assessmentDispatchStatus,
  };
}

export function QuickBookingForm({
  defaults,
  practitionerServices: propPractitionerServices,
  onViewDirectory,
  onSwitchToDirectory,
  onAppointmentBooked,
}: Props) {
  const { t, locale } = useSafeLocale();
  const practitionerServices = useMemo(
    () => propPractitionerServices || defaults.practitionerServices || {},
    [propPractitionerServices, defaults.practitionerServices]
  );
  const [isPending, startTransition] = useTransition();

  // Wizard States
  const [selectedPatient, setSelectedPatient] = useState<SelectedPatient | null>(null);
  const [patientEntitlements, setPatientEntitlements] = useState<PatientPackageEntitlement[]>([]);
  const [usePackage, setUsePackage] = useState(false);
  const [practitionerId, setPractitionerId] = useState<string>(() => {
    return defaults.activePractitioners[0]?.id || 'dr-mahmoud-mostafa';
  });
  const [catalogItems, setCatalogItems] = useState<CatalogItem[]>([]);
  const [serverEffectiveItems, setServerEffectiveItems] = useState<EffectiveCatalogItem[] | null>(null);
  const [selectedCatalogItemId, setSelectedCatalogItemId] = useState<string | null>(null);
  const [selectedAddonIds, setSelectedAddonIds] = useState<string[]>([]);
  const [isAddonAccordionOpen, setIsAddonAccordionOpen] = useState(false);
  const [addonSearchQuery, setAddonSearchQuery] = useState('');
  const [addonCategoryFilter, setAddonCategoryFilter] = useState<'all' | 'consultation' | 'follow_up' | 'package_session'>('all');
  const [selectedDate, setSelectedDate] = useState(() => getClinicToday());
  const [selectedSlot, setSelectedSlot] = useState<string | null>(null);
  const [selectedSlotMeta, setSelectedSlotMeta] = useState<Slot | null>(null);
  const [isConfirmed, setIsConfirmed] = useState(true);
  const handleSlotSelect = useCallback((slot: string | null) => {
    setSelectedSlot(slot);
  }, []);
  const handleSlotMetaSelect = useCallback((slot: Slot | null) => {
    setSelectedSlotMeta(slot);
  }, []);
  const [notes, setNotes] = useState('');
  const [primaryGoal, setPrimaryGoal] = useState<PatientPrimaryGoal | undefined>(undefined);
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'consultation' | 'follow_up' | 'inbody_scan' | 'package_session'>('all');
  const [servicePage, setServicePage] = useState(1);
  const [isServicesExpanded, setIsServicesExpanded] = useState(false);

  // Modality (In-Clinic vs Telehealth)
  const [modality, setModality] = useState<'In-Clinic' | 'Telehealth'>('In-Clinic');
  const [meetingLink, setMeetingLink] = useState('');

  const isAr = isArabicLocale(locale);
  const isEn = !isAr;
  const copy = isAr ? APPOINTMENTS_COPY.ar : APPOINTMENTS_COPY.en;

  // Quick Patient Create Dialog Modal
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [prefillName, setPrefillName] = useState('');
  const [financialSnapshot, setFinancialSnapshot] = useState<AppointmentFinancialSnapshot | null>(null);

  // Submission Status
  const [result, setResult] = useState<BookingSuccessData | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Resolve active doctor customization (Feature 029 & 051)
  const doctorCustomization = useMemo(() => {
    return resolveDoctorCustomization(
      defaults.practitionerCustomizations,
      practitionerId,
      defaults.activePractitioners
    );
  }, [defaults.practitionerCustomizations, defaults.activePractitioners, practitionerId]);

  // Project catalog items into effective items with doctor overrides & active date-bound discounts
  const effectiveCatalogItems = useMemo<EffectiveCatalogItem[]>(() => {
    if (serverEffectiveItems) return serverEffectiveItems;
    return resolveEffectiveCatalogItems(catalogItems, doctorCustomization);
  }, [serverEffectiveItems, catalogItems, doctorCustomization]);

  // Selected Service Item
  const selectedEffectiveItem = effectiveCatalogItems.find((i) => i.id === selectedCatalogItemId);
  const selectedItem = catalogItems.find((i) => i.id === selectedCatalogItemId);
  const selectedDoctor = defaults.activePractitioners.find((p) => p.id === practitionerId);

  // Multi-service construction
  const primaryServiceLine: BookingServiceLine | null = selectedEffectiveItem
    ? { service_id: selectedEffectiveItem.id, quantity: 1, is_primary: true }
    : null;

  const addonLines: BookingServiceLine[] = selectedAddonIds
    .filter((id) => id !== selectedCatalogItemId)
    .map((id) => ({ service_id: id, quantity: 1, is_primary: false }));

  const allServiceLines: BookingServiceLine[] = primaryServiceLine
    ? [primaryServiceLine, ...addonLines]
    : [];

  const totalDurationMinutes =
    allServiceLines.length > 0
      ? allServiceLines.reduce((sum, line) => {
          const srv = effectiveCatalogItems.find((i) => i.id === line.service_id);
          return sum + (srv ? srv.effective_duration_minutes * line.quantity : 0);
        }, 0)
      : (selectedEffectiveItem?.effective_duration_minutes ?? defaults.defaultAppointmentDurationMinutes);

  const totalGrossFee =
    allServiceLines.length > 0
      ? allServiceLines.reduce((sum, line) => {
          const srv = effectiveCatalogItems.find((i) => i.id === line.service_id);
          return sum + (srv ? srv.effective_rate_egp * line.quantity : 0);
        }, 0)
      : (selectedEffectiveItem?.effective_rate_egp ?? defaults.consultationFees.initialEGP);

  const activeEntitlement = patientEntitlements.find((e) => e.status === 'active');
  const effectiveFee = usePackage && activeEntitlement ? 0 : totalGrossFee;

  // Add-ons memoized calculations
  const availableAddons = useMemo(() => {
    return effectiveCatalogItems
      .filter((i) => i.id !== selectedCatalogItemId && i.is_active && i.is_available_for_doctor)
      .filter((i) => {
        if (addonCategoryFilter !== 'all' && i.service_type !== addonCategoryFilter) {
          return false;
        }
        if (addonSearchQuery.trim()) {
          const q = addonSearchQuery.trim().toLowerCase();
          return (
            i.item_name.toLowerCase().includes(q) ||
            (i.item_code && i.item_code.toLowerCase().includes(q))
          );
        }
        return true;
      });
  }, [effectiveCatalogItems, selectedCatalogItemId, addonCategoryFilter, addonSearchQuery]);

  const selectedAddonItems = useMemo(() => {
    return effectiveCatalogItems.filter(
      (i) => selectedAddonIds.includes(i.id) && i.id !== selectedCatalogItemId
    );
  }, [effectiveCatalogItems, selectedAddonIds, selectedCatalogItemId]);

  const addonTotalDuration = useMemo(() => {
    return selectedAddonItems.reduce((acc, i) => acc + i.effective_duration_minutes, 0);
  }, [selectedAddonItems]);

  const addonTotalFee = useMemo(() => {
    return selectedAddonItems.reduce((acc, i) => acc + i.effective_rate_egp, 0);
  }, [selectedAddonItems]);

  const combinedPromoDiscount = useMemo(() => {
    if (usePackage && activeEntitlement) return null;
    const discountedItems = [selectedEffectiveItem, ...selectedAddonItems].filter(
      (item): item is EffectiveCatalogItem => Boolean(item?.applied_discount && item.applied_discount.discount_amount > 0)
    );
    if (discountedItems.length === 0) return null;
    if (discountedItems.length === 1) return discountedItems[0].applied_discount!;
    const totalPromoAmount = discountedItems.reduce(
      (sum, item) => sum + (item.applied_discount?.discount_amount ?? 0),
      0
    );
    const first = discountedItems[0].applied_discount!;
    return {
      ...first,
      title: discountedItems.map((i) => i.applied_discount!.title).join(' + '),
      discount_amount: totalPromoAmount,
    };
  }, [usePackage, activeEntitlement, selectedEffectiveItem, selectedAddonItems]);

  // Step completions
  const canProceedFromService = !!selectedPatient && !!practitionerId && !!selectedCatalogItemId;
  const canSubmit = canProceedFromService && !!selectedSlot;

  // Fetch effective clinical items via HTTP GET Route Handler (Rule 15 — no Server Actions in useEffect)
  useEffect(() => {
    const controller = new AbortController();
    async function loadEffectivePrices() {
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
        console.error('[QuickBookingForm] Failed to fetch effective prices:', err);
      }
    }
    void loadEffectivePrices();
    return () => {
      controller.abort();
    };
  }, [selectedDate, practitionerId]);

  // Load patient package entitlements when patient changes
  useEffect(() => {
    if (!selectedPatient?.patientId) return;
    let isMounted = true;
    getPatientPackageEntitlementsAction(selectedPatient.patientId).then((ents) => {
      if (!isMounted) return;
      const active = ents.filter((e) => e.status === 'active');
      setPatientEntitlements(active);
      setUsePackage(active.length > 0);
    });
    return () => {
      isMounted = false;
    };
  }, [selectedPatient?.patientId]);

  const handlePatientSelect = (p: SelectedPatient | null) => {
    setSelectedPatient(p);
    setPrimaryGoal(p?.primaryGoal ?? undefined);
    if (!p) {
      setPatientEntitlements([]);
      setUsePackage(false);
    }
  };

  const handleCreateNew = () => {
    setPrefillName('');
    setCreateDialogOpen(true);
  };

  const handlePatientCreated = (p: SelectedPatient) => {
    setSelectedPatient(p);
    setPrimaryGoal(p.primaryGoal ?? undefined);
    setCreateDialogOpen(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPatient || !practitionerId || !selectedCatalogItemId || !selectedSlot) return;
    setError(null);

    startTransition(async () => {
      const res = await receptionBookAppointmentAction({
        patientId: selectedPatient.patientId,
        patientName: selectedPatient.patientName,
        patientEmail: selectedPatient.email,
        practitionerId,
        catalogItemId: selectedCatalogItemId,
        services: allServiceLines,
        packageSubscriptionId: usePackage && activeEntitlement ? activeEntitlement.id : undefined,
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
        const successData = buildQuickBookingFormSuccessData({
          res,
          selectedPatient,
          practitionerId,
          practitionerName: selectedDoctor?.name || practitionerId,
          practitionerSpecialty: selectedDoctor?.specialty,
          selectedCatalogItemId,
          fallbackServiceName: selectedItem?.item_name || t.reception.defaultServiceName,
          totalDurationMinutes,
          serviceType: selectedItem?.service_type,
          selectedDate,
          selectedSlot,
          notes,
          branch: getPrimaryBranch(defaults).nameAr,
          localFinancialSnapshot: financialSnapshot,
          modality,
          meetingLink: modality === 'Telehealth' && meetingLink.trim() ? meetingLink.trim() : undefined,
        });

        setResult(successData);
        onAppointmentBooked?.(successData);

        // Reset form inputs for next booking
        setSelectedPatient(null);
        setSelectedSlot(null);
        setSelectedSlotMeta(null);
        setSelectedCatalogItemId(null);
        setSelectedAddonIds([]);
        setNotes('');
        setPrimaryGoal(undefined);
        setModality('In-Clinic');
        setMeetingLink('');
        setSelectedDate(getClinicToday());
      } else {
        setError(res.error || t.reception.bookingErrorGeneric);
      }
    });
  };

  const resetAll = () => {
    setResult(null);
    setError(null);
    setSelectedPatient(null);
    setSelectedSlot(null);
    setSelectedSlotMeta(null);
    setSelectedCatalogItemId(null);
    setIsConfirmed(true);
    setSelectedAddonIds([]);
    setNotes('');
    setModality('In-Clinic');
    setMeetingLink('');
    setSelectedDate(getClinicToday());
    setServicePage(1);
    setIsServicesExpanded(false);
  };

  const handleCategoryFilterChange = (filter: 'all' | 'consultation' | 'follow_up' | 'inbody_scan' | 'package_session') => {
    setCategoryFilter(filter);
    setServicePage(1);
    setIsServicesExpanded(false);
  };

  // Filtered catalog items based on practitioner customizations and category tabs
  const practitionerFilteredItems = useMemo(() => {
    // If doctor has customizations, use is_available_for_doctor
    if (
      doctorCustomization &&
      (doctorCustomization.allowed_service_ids?.length > 0 ||
        Object.keys(doctorCustomization.service_overrides || {}).length > 0)
    ) {
      return effectiveCatalogItems.filter((i) => i.is_available_for_doctor);
    }
    // Fallback: legacy practitionerServices check if present
    const allowedCodes: string[] | undefined = practitionerServices[practitionerId];
    if (allowedCodes && allowedCodes.length > 0) {
      return effectiveCatalogItems.filter((i) => allowedCodes.includes(i.item_code));
    }
    return effectiveCatalogItems;
  }, [effectiveCatalogItems, doctorCustomization, practitionerServices, practitionerId]);

  // Auto-select first service on load, or auto-reset to first valid service when doctor changes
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

  const paginationResult = useMemo(() => {
    return paginateCatalogServices({
      items: visibleCatalogItems,
      currentPage: servicePage,
      isExpanded: isServicesExpanded,
    });
  }, [visibleCatalogItems, servicePage, isServicesExpanded]);

  // If an appointment was just booked, show the dedicated full-size voucher screen ALONE
  if (result) {
    return (
      <BookingSuccessView
        booking={result}
        defaults={defaults}
        onViewDirectory={() => {
          if (onSwitchToDirectory) {
            onSwitchToDirectory(result.appointmentDate);
          } else if (onViewDirectory) {
            onViewDirectory();
          }
        }}
        onBookAnother={resetAll}
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* ── Error Banner ── */}
      {error && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-xs text-red-900 flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0 text-red-600 mt-0.5" />
          <span className="leading-relaxed font-medium">{error}</span>
        </div>
      )}

      {/* ── Booking Form Container ── */}
      <Card className="bg-white border-slate-200/90 shadow-xs">
        <CardHeader className="border-b border-slate-100 p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <CardTitle className="text-lg font-bold text-slate-900 flex items-center gap-2.5 leading-snug">
              <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 border border-emerald-100/80 flex items-center justify-center shrink-0">
                <Stethoscope className="w-4.5 h-4.5" />
              </div>
              <span>{t.reception.bookNewAppointment}</span>
            </CardTitle>
            <Badge variant="gold" className="text-xs font-mono px-3.5 py-1.5 w-fit shadow-2xs self-start sm:self-auto">
              {copy.quickBooking.totalDurationBadge(totalDurationMinutes)}
            </Badge>
          </div>
        </CardHeader>

        <CardContent className="p-6 space-y-6">
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* ── STEP 1: Patient Selection ── */}
            <div className="p-5 sm:p-6 rounded-2xl border border-slate-200/90 bg-slate-50/40 space-y-4">
              <div className="flex items-center justify-between pb-3.5 border-b border-slate-200/70">
                <div className="flex items-center gap-2.5">
                  <div className={cn(
                    'w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0 transition-colors',
                    selectedPatient
                      ? 'bg-emerald-600 text-white shadow-2xs'
                      : 'bg-slate-200 text-slate-700'
                  )}>
                    {selectedPatient ? '✓' : '1'}
                  </div>
                  <div className="space-y-0.5">
                    <h4 className="text-sm font-bold text-slate-900 leading-snug">
                      {t.reception.stepPatientTitle}
                    </h4>
                    <p className="text-xs text-slate-500 leading-normal">
                      {t.reception.stepPatientDesc}
                    </p>
                  </div>
                </div>

                {selectedPatient && (
                  <Badge variant="default" className="text-xs bg-emerald-600">
                    {t.reception.badgeSelected}
                  </Badge>
                )}
              </div>

              <PatientSearchCombobox
                selectedPatient={selectedPatient}
                onSelect={handlePatientSelect}
                onCreateNew={handleCreateNew}
                showSelectedBadge={false}
              />

              {selectedPatient && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 flex items-center justify-between mt-3">
                  <div>
                    <div className="font-bold text-slate-900 text-sm leading-snug">{selectedPatient.patientName}</div>
                    <div className="text-xs text-slate-600 font-mono mt-1 leading-normal">
                      {selectedPatient.patientId} · {selectedPatient.phone}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedPatient(null)}
                    className="text-xs text-slate-500 hover:text-red-600 font-medium underline"
                  >
                    {t.reception.changePatient}
                  </button>
                </div>
              )}

              {/* Active Package Entitlement Banner (T033) */}
              {activeEntitlement && (
                <div className="p-3.5 rounded-xl border border-purple-200 bg-purple-50/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs mt-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-purple-100 text-purple-700 flex items-center justify-center shrink-0">
                      <Layers className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="font-bold text-purple-950 flex items-center gap-2">
                        <span>{copy.quickBooking.activePackageBanner.title(activeEntitlement.package_name)}</span>
                        <Badge className="bg-emerald-600 text-white text-[10px] py-0">
                          {copy.quickBooking.activePackageBanner.activeBadge}
                        </Badge>
                      </div>
                      <div className="text-[11px] text-purple-700 mt-0.5 font-mono">
                        {copy.quickBooking.activePackageBanner.quotasLabel(
                          Object.entries(activeEntitlement.remaining_quotas).map(([k, v]) => `${k}: ${v}`).join(' · ')
                        )}
                      </div>
                    </div>
                  </div>

                  <label className="flex items-center gap-2 cursor-pointer font-bold text-purple-900 bg-white px-3 py-1.5 rounded-xl border border-purple-200 shadow-2xs self-start sm:self-auto shrink-0">
                    <input
                      type="checkbox"
                      checked={usePackage}
                      onChange={(e) => setUsePackage(e.target.checked)}
                      className="rounded text-purple-600 focus:ring-purple-500"
                    />
                    <span>{copy.quickBooking.activePackageBanner.deductOption}</span>
                  </label>
                </div>
              )}
            </div>

            {/* ── STEP 2: Doctor & Service Catalog ── */}
            <div className={cn(
              'p-5 sm:p-6 rounded-2xl border border-slate-200/90 bg-slate-50/40 space-y-5 transition-all',
              !selectedPatient && 'opacity-40 pointer-events-none'
            )}>
              <div className="flex items-center gap-2.5 pb-3.5 border-b border-slate-200/70">
                <div className={cn(
                  'w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0 transition-colors',
                  canProceedFromService
                    ? 'bg-emerald-600 text-white shadow-2xs'
                    : 'bg-slate-200 text-slate-700'
                )}>
                  {canProceedFromService ? '✓' : '2'}
                </div>
                <div className="space-y-0.5">
                  <h4 className="text-sm font-bold text-slate-900 leading-snug">
                    {t.reception.stepServiceTitle}
                  </h4>
                </div>
              </div>

              {/* Doctor Selector */}
              <div className="space-y-2.5 pt-2">
                <label className="text-xs font-bold text-slate-800 flex items-center gap-2 mb-2 leading-normal">
                  <Stethoscope className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{t.reception.practitionerLabel}</span>
                </label>
                <div className="relative">
                  <select
                    value={practitionerId}
                    onChange={(e) => setPractitionerId(e.target.value)}
                    className="w-full h-11 px-4 pl-10 rounded-xl bg-white border border-slate-300 text-slate-900 text-sm font-semibold focus:outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20 transition-all cursor-pointer shadow-2xs appearance-none font-sans leading-normal"
                  >
                    {defaults.activePractitioners
                      .filter((p) => p.active)
                      .map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({p.specialty})
                        </option>
                      ))}
                  </select>
                  <ChevronDown className="w-4 h-4 text-slate-500 absolute left-3.5 top-3.5 pointer-events-none" />
                </div>
              </div>

              {/* Service Catalog Selection */}
              <div className="space-y-4 pt-5 mt-4 border-t border-slate-200/80">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-1">
                  <label className="text-xs font-bold text-slate-800 flex items-center gap-2 leading-normal">
                    <Tag className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>{t.reception.serviceTypeLabel}</span>
                  </label>

                  {/* Category Filter Chips */}
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <button
                      type="button"
                      onClick={() => handleCategoryFilterChange('all')}
                      className={cn(
                        'px-2.5 py-1 text-[11px] rounded-lg font-semibold transition-all leading-normal cursor-pointer',
                        categoryFilter === 'all'
                          ? 'bg-slate-900 text-white shadow-2xs'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      )}
                    >
                      {t.reception.categoryAll} ({practitionerFilteredItems.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCategoryFilterChange('consultation')}
                      className={cn(
                        'px-2.5 py-1 text-[11px] rounded-lg font-semibold transition-all leading-normal cursor-pointer',
                        categoryFilter === 'consultation'
                          ? 'bg-slate-900 text-white shadow-2xs'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      )}
                    >
                      {t.reception.categoryConsultation} ({practitionerFilteredItems.filter((i) => i.service_type === 'consultation').length})
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCategoryFilterChange('follow_up')}
                      className={cn(
                        'px-2.5 py-1 text-[11px] rounded-lg font-semibold transition-all leading-normal cursor-pointer',
                        categoryFilter === 'follow_up'
                          ? 'bg-slate-900 text-white shadow-2xs'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      )}
                    >
                      {t.reception.categoryFollowUp} ({practitionerFilteredItems.filter((i) => i.service_type === 'follow_up').length})
                    </button>
                    {practitionerFilteredItems.some((i) => i.service_type === 'inbody_scan') && (
                      <button
                        type="button"
                        onClick={() => handleCategoryFilterChange('inbody_scan')}
                        className={cn(
                          'px-2.5 py-1 text-[11px] rounded-lg font-semibold transition-all leading-normal cursor-pointer',
                          categoryFilter === 'inbody_scan'
                            ? 'bg-slate-900 text-white shadow-2xs'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        )}
                      >
                        {isAr ? SERVICES_COPY.ar.categories.inbody_scan : SERVICES_COPY.en.categories.inbody_scan} ({practitionerFilteredItems.filter((i) => i.service_type === 'inbody_scan').length})
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleCategoryFilterChange('package_session')}
                      className={cn(
                        'px-2.5 py-1 text-[11px] rounded-lg font-semibold transition-all leading-normal cursor-pointer',
                        categoryFilter === 'package_session'
                          ? 'bg-slate-900 text-white shadow-2xs'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      )}
                    >
                      {t.reception.categoryPackage} ({practitionerFilteredItems.filter((i) => i.service_type === 'package_session').length})
                    </button>
                  </div>
                </div>

                {isPending ? (
                  <div className="h-28 rounded-xl border border-dashed border-slate-200 bg-white flex items-center justify-center text-xs text-slate-500 gap-2 mt-2">
                    <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
                    <span>{t.reception.loadingServices}</span>
                  </div>
                ) : practitionerFilteredItems.length === 0 ? (
                  <div className="h-24 rounded-xl border border-dashed border-amber-300 bg-amber-50/60 flex items-center justify-center text-xs text-amber-800 mt-2 font-medium">
                    {t.reception.noServicesFound}
                  </div>
                ) : (
                  <div className="space-y-3 pt-1.5">
                    {/* Primary Services Grid (Clamped to 2 rows by default) */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                      {paginationResult.displayedItems.map((item) => {
                        const isSelected = item.id === selectedCatalogItemId;
                        const isConsultation = item.service_type === 'consultation';
                        const isFollowUp = item.service_type === 'follow_up';
                        const isInBodyScan = item.service_type === 'inbody_scan';
                        const isPackage = item.service_type === 'package_session';

                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => setSelectedCatalogItemId(item.id)}
                            className={cn(
                              'p-3.5 rounded-2xl border transition-all flex flex-col justify-between gap-2 text-xs relative group cursor-pointer',
                              isEn ? 'text-left' : 'text-right',
                              isSelected
                                ? 'bg-emerald-50/90 border-emerald-600 ring-2 ring-emerald-500/25 shadow-xs'
                                : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50/70 shadow-2xs'
                            )}
                          >
                            <div className="flex items-start justify-between gap-2 w-full">
                              <div>
                                <span className={cn(
                                  'inline-block text-[10px] font-bold px-2 py-0.5 rounded-md mb-1',
                                  isConsultation && 'bg-emerald-100 text-emerald-900',
                                  isFollowUp && 'bg-teal-100 text-teal-900',
                                  isInBodyScan && 'bg-cyan-100 text-cyan-900',
                                  isPackage && 'bg-amber-100 text-amber-900'
                                )}>
                                  {isConsultation
                                    ? t.reception.badgeConsultation
                                    : isFollowUp
                                      ? t.reception.badgeFollowUp
                                      : isInBodyScan
                                        ? (isAr ? SERVICES_COPY.ar.categories.inbody_scan : SERVICES_COPY.en.categories.inbody_scan)
                                        : t.reception.badgePackage}
                                </span>
                                <div className="font-bold text-slate-900 text-sm leading-snug">
                                  {item.item_name}
                                </div>
                              </div>

                              {isSelected ? (
                                <div className="w-5 h-5 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-2xs">
                                  <CheckCircle className="w-3.5 h-3.5" />
                                </div>
                              ) : (
                                <div className="w-5 h-5 rounded-full border border-slate-300 shrink-0 group-hover:border-slate-400" />
                              )}
                            </div>

                            <div className="flex items-center justify-between pt-2 border-t border-slate-100 w-full text-xs">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                {item.original_rate_egp !== undefined &&
                                item.original_rate_egp > item.effective_rate_egp && (
                                  <span className="font-mono text-xs line-through text-slate-400">
                                    {item.original_rate_egp} EGP
                                  </span>
                                )}
                                <span className="font-mono font-bold text-emerald-800 text-sm">
                                  {item.effective_rate_egp} EGP
                                </span>
                                {item.applied_discount && (
                                  <span
                                    title={getCatalogDiscountsCopy(locale).badges.untilDate(
                                      formatDateDDMMYYYY(item.applied_discount.valid_upto)
                                    )}
                                    className="text-[10px] font-bold text-[#1C3B2B] bg-amber-100 border border-[#C59B48]/40 rounded px-1.5 py-0.5"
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
                                  <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200/60 rounded px-1.5 py-0.5">
                                    {copy.customization.customRateBadge}
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="text-slate-600 text-xs font-medium flex items-center gap-1">
                                  <Clock className="w-3.5 h-3.5 text-slate-400" />
                                  <span>{item.effective_duration_minutes} {t.reception.minutesUnit}</span>
                                </span>
                                {item.has_duration_override && (
                                  <span className="text-[10px] font-semibold text-amber-700 bg-amber-50 border border-amber-200/60 rounded px-1.5 py-0.5">
                                    {copy.customization.customDurationBadge}
                                  </span>
                                )}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    {/* Arrow Button to Expand / Collapse (2 rows limit toggle with yellow highlighted style) */}
                    {paginationResult.hasMoreThanTwoRows && (
                      <div className="flex justify-center pt-1">
                        <button
                          type="button"
                          onClick={() => setIsServicesExpanded((prev) => !prev)}
                          className="inline-flex items-center gap-2 px-5 py-2 rounded-full border border-amber-300 bg-amber-50 hover:bg-amber-100 text-xs font-bold text-amber-950 hover:border-amber-400 shadow-xs ring-1 ring-amber-300/40 transition-all cursor-pointer group"
                          aria-expanded={isServicesExpanded}
                        >
                          <span>
                            {isServicesExpanded
                              ? copy.primaryServiceCatalog.showLess
                              : copy.primaryServiceCatalog.showMore(paginationResult.remainingOnPage)}
                          </span>
                          {isServicesExpanded ? (
                            <ChevronUp className="w-4 h-4 text-amber-700 group-hover:text-amber-900 transition-transform" />
                          ) : (
                            <ChevronDown className="w-4 h-4 text-amber-700 group-hover:text-amber-900 transition-transform" />
                          )}
                        </button>
                      </div>
                    )}

                    {/* Pagination Bar (when filtered services > 12) */}
                    {paginationResult.hasPagination && (
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-3 border-t border-slate-100 text-xs">
                        <div className="text-slate-500 font-medium">
                          {copy.primaryServiceCatalog.pageIndicator(
                            paginationResult.currentPage,
                            paginationResult.totalPages
                          )}
                          <span className="text-slate-400 font-normal mr-1.5 ml-1.5">
                            ({copy.primaryServiceCatalog.totalServicesCount(paginationResult.totalItems)})
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setServicePage((prev) => Math.max(1, prev - 1));
                              setIsServicesExpanded(false);
                            }}
                            disabled={paginationResult.currentPage <= 1}
                            className="h-8 px-2.5 text-xs gap-1 border-slate-200"
                          >
                            {isAr ? (
                              <ChevronRight className="w-3.5 h-3.5" />
                            ) : (
                              <ChevronLeft className="w-3.5 h-3.5" />
                            )}
                            <span>{copy.primaryServiceCatalog.prevPage}</span>
                          </Button>

                          <div className="flex items-center gap-1">
                            {Array.from({ length: paginationResult.totalPages }, (_, i) => i + 1).map((pageNum) => (
                              <button
                                key={pageNum}
                                type="button"
                                onClick={() => {
                                  setServicePage(pageNum);
                                  setIsServicesExpanded(false);
                                }}
                                className={cn(
                                  'w-8 h-8 rounded-lg text-xs font-bold transition-all flex items-center justify-center',
                                  pageNum === paginationResult.currentPage
                                    ? 'bg-emerald-700 text-white shadow-2xs'
                                    : 'bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-slate-900 border border-slate-200'
                                )}
                              >
                                {pageNum}
                              </button>
                            ))}
                          </div>

                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setServicePage((prev) => Math.min(paginationResult.totalPages, prev + 1));
                              setIsServicesExpanded(false);
                            }}
                            disabled={paginationResult.currentPage >= paginationResult.totalPages}
                            className="h-8 px-2.5 text-xs gap-1 border-slate-200"
                          >
                            <span>{copy.primaryServiceCatalog.nextPage}</span>
                            {isAr ? (
                              <ChevronLeft className="w-3.5 h-3.5" />
                            ) : (
                              <ChevronRight className="w-3.5 h-3.5" />
                            )}
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Multi-Service Add-ons Accordion & 2-Column Discovery (T005) */}
                <div className="pt-4 border-t border-slate-200/80 space-y-3">
                  {/* Prominent, Elegant Accordion Header Bar */}
                  <button
                    type="button"
                    onClick={() => setIsAddonAccordionOpen((prev) => !prev)}
                    className={cn(
                      'w-full p-4 rounded-2xl border-2 transition-all flex items-center justify-between gap-3 text-right cursor-pointer select-none shadow-xs group',
                      isAddonAccordionOpen
                        ? 'bg-gradient-to-r from-purple-700 via-indigo-700 to-purple-800 text-white border-purple-700 shadow-md ring-2 ring-purple-400/30'
                        : selectedAddonIds.length > 0
                          ? 'bg-purple-50/90 text-purple-950 border-purple-300 hover:bg-purple-100/90 hover:border-purple-400'
                          : 'bg-violet-50/70 text-violet-950 border-violet-200/90 hover:bg-violet-100/80 hover:border-violet-300 ring-1 ring-violet-200/50 shadow-xs'
                    )}
                    aria-expanded={isAddonAccordionOpen}
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className={cn(
                          'w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-transform duration-200 shadow-2xs',
                          isAddonAccordionOpen
                            ? 'bg-white/20 text-white rotate-45'
                            : selectedAddonIds.length > 0
                              ? 'bg-purple-200 text-purple-900'
                              : 'bg-violet-100 text-violet-700 group-hover:bg-violet-200/80'
                        )}
                      >
                        <Plus className="w-5 h-5 stroke-[2.5]" />
                      </div>

                      <div className={cn('space-y-0.5', isAr ? 'text-right' : 'text-left')}>
                        <div className="flex items-center gap-2">
                          <span className="text-sm sm:text-base font-extrabold tracking-tight">
                            {copy.addons.accordionTitle}
                          </span>
                          {selectedAddonIds.length > 0 && (
                            <span
                              className={cn(
                                'text-xs font-mono px-2.5 py-0.5 rounded-full font-black shadow-xs',
                                isAddonAccordionOpen
                                  ? 'bg-amber-300 text-slate-950 border border-amber-400/90'
                                  : 'bg-purple-700 text-white border border-purple-600'
                              )}
                            >
                              {copy.quickBooking.addons.selectedCountBadge(selectedAddonIds.length)}
                            </span>
                          )}
                        </div>
                        <p
                          className={cn(
                            'text-xs',
                            isAddonAccordionOpen
                              ? 'text-purple-100'
                              : selectedAddonIds.length > 0
                                ? 'text-purple-700 font-semibold font-mono'
                                : 'text-violet-700/80 font-medium'
                          )}
                        >
                          {selectedAddonIds.length > 0
                            ? copy.quickBooking.addons.totalAddedSummary(addonTotalDuration, addonTotalFee)
                            : copy.quickBooking.addons.hint}
                        </p>
                      </div>
                    </div>

                    <div
                      className={cn(
                        'w-8 h-8 rounded-xl flex items-center justify-center transition-transform duration-200 shrink-0',
                        isAddonAccordionOpen
                          ? 'rotate-180 bg-white/20 text-white'
                          : selectedAddonIds.length > 0
                            ? 'bg-slate-100 text-slate-500 group-hover:bg-purple-100 group-hover:text-purple-700'
                            : 'bg-violet-100 text-violet-700 group-hover:bg-violet-200/80'
                      )}
                    >
                      <ChevronDown className="w-4 h-4" />
                    </div>
                  </button>

                  {/* Accordion Content: 2-Column Discovery & Selection Panel */}
                  {isAddonAccordionOpen && (
                    <div className="pt-1 space-y-3">
                      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                        {/* ── COLUMN 1: Search, Filter & Catalog Selection (~40% / 5 cols) ── */}
                        <div className="lg:col-span-5 space-y-3 p-4 rounded-2xl border border-slate-200/90 bg-white shadow-2xs">
                          <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                            <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                              <Layers className="w-3.5 h-3.5 text-emerald-600" />
                              <span>{copy.addons.availableTitle}</span>
                            </span>
                            <span className="text-[11px] text-slate-500 font-mono">
                              {copy.quickBooking.addons.availableCount(availableAddons.length)}
                            </span>
                          </div>

                          {/* Search Bar */}
                          <div className="relative">
                            <Search className={cn("w-3.5 h-3.5 absolute top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none", isAr ? "right-3" : "left-3")} />
                            <Input
                              value={addonSearchQuery}
                              onChange={(e) => setAddonSearchQuery(e.target.value)}
                              placeholder={copy.addons.searchPlaceholder}
                              className={cn("h-9 text-xs bg-slate-50/70 border-slate-200 focus:bg-white", isAr ? "pr-9 pl-3" : "pl-9 pr-3")}
                            />
                          </div>

                          {/* Category Filter Pills */}
                          <div className="flex items-center gap-1 flex-wrap">
                            {(
                              [
                                { key: 'all', label: copy.addons.filterAll },
                                { key: 'consultation', label: copy.addons.filterConsultation },
                                { key: 'follow_up', label: copy.addons.filterFollowUp },
                                { key: 'package_session', label: copy.addons.filterPackages },
                              ] as const
                            ).map((filter) => (
                              <button
                                key={filter.key}
                                type="button"
                                onClick={() => setAddonCategoryFilter(filter.key)}
                                className={cn(
                                  'px-2 py-0.5 rounded-lg text-[10px] font-semibold border transition-all cursor-pointer',
                                  addonCategoryFilter === filter.key
                                    ? 'bg-slate-800 text-white border-slate-800'
                                    : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                                )}
                              >
                                {filter.label}
                              </button>
                            ))}
                          </div>

                          {/* Available Items List */}
                          <div className="max-h-64 overflow-y-auto space-y-1.5 pr-0.5" dir={isAr ? 'rtl' : 'ltr'}>
                            {availableAddons.length === 0 ? (
                              <div className="text-center py-6 text-xs text-slate-400">
                                {copy.quickBooking.addons.emptySearch}
                              </div>
                            ) : (
                              availableAddons.map((addon) => {
                                const isAdded = selectedAddonIds.includes(addon.id);
                                return (
                                  <button
                                    key={addon.id}
                                    type="button"
                                    onClick={() => {
                                      setSelectedAddonIds((prev) =>
                                        prev.includes(addon.id)
                                          ? prev.filter((id) => id !== addon.id)
                                          : [...prev, addon.id]
                                      );
                                    }}
                                    className={cn(
                                      'w-full p-2.5 rounded-xl border transition-all flex items-center justify-between gap-2 cursor-pointer',
                                      isAr ? 'text-right' : 'text-left',
                                      isAdded
                                        ? 'bg-purple-50/90 border-purple-300 ring-1 ring-purple-300/40 text-purple-950 font-bold'
                                        : 'bg-white border-slate-200/80 hover:bg-slate-50 text-slate-800 font-medium'
                                    )}
                                  >
                                    <div className="space-y-1 min-w-0 flex-1">
                                      <div className="flex items-center gap-1.5">
                                        <span className="text-[13px] font-bold truncate">{addon.item_name}</span>
                                        {isAdded && <Check className="w-3.5 h-3.5 text-purple-700 shrink-0" />}
                                      </div>
                                      <div className="text-xs text-slate-600 font-mono flex items-center gap-2 pt-0.5">
                                        <span className="font-semibold text-slate-700">
                                          {addon.effective_duration_minutes === 0 ? copy.quickBooking.addons.zeroDuration : copy.quickBooking.addons.durationMins(addon.effective_duration_minutes)}
                                        </span>
                                        <span className="text-slate-300">·</span>
                                        <span className="text-emerald-800 font-black text-xs sm:text-sm bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200/90 shadow-2xs">
                                          {copy.quickBooking.addons.feeAmount(addon.effective_rate_egp)}
                                        </span>
                                      </div>
                                    </div>
                                    <div
                                      className={cn(
                                        'w-6 h-6 rounded-lg flex items-center justify-center shrink-0 text-xs border transition-colors',
                                        isAdded
                                          ? 'bg-purple-600 text-white border-purple-600'
                                          : 'bg-slate-100 text-slate-400 border-slate-200 hover:text-slate-600'
                                      )}
                                    >
                                      {isAdded ? '✓' : '+'}
                                    </div>
                                  </button>
                                );
                              })
                            )}
                          </div>
                        </div>

                        {/* ── COLUMN 2: Selected Add-ons Review (~60% / 7 cols) ── */}
                        <div className="lg:col-span-7 space-y-3 p-4 rounded-2xl border border-purple-100 bg-purple-50/30 shadow-2xs">
                          <div className="flex items-center justify-between pb-2 border-b border-purple-100">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-bold text-slate-800">
                                {copy.addons.selectedTitle}
                              </span>
                              <span className="text-xs font-mono font-bold text-purple-700">
                                ({selectedAddonItems.length})
                              </span>
                            </div>

                            {selectedAddonIds.length > 0 && (
                              <button
                                type="button"
                                onClick={() => setSelectedAddonIds([])}
                                className="text-[11px] font-semibold text-rose-600 hover:text-rose-700 transition-colors flex items-center gap-1 cursor-pointer"
                              >
                                <X className="w-3 h-3" />
                                <span>{copy.addons.clearAll}</span>
                              </button>
                            )}
                          </div>

                          {/* Selected List or Empty State */}
                          {selectedAddonItems.length === 0 ? (
                            <div className="p-6 rounded-xl border border-dashed border-purple-200/80 bg-white/60 text-center space-y-1.5">
                              <Layers className="w-8 h-8 text-purple-300 mx-auto" />
                              <h5 className="text-xs font-bold text-slate-700">
                                {copy.addons.selectedEmpty}
                              </h5>
                              <p className="text-[11px] text-slate-500 max-w-sm mx-auto leading-relaxed">
                                {copy.addons.selectedEmptyDesc}
                              </p>
                            </div>
                          ) : (
                            <div className="space-y-2 max-h-64 overflow-y-auto pr-0.5">
                              {selectedAddonItems.map((item) => (
                                <div
                                  key={item.id}
                                  className={cn(
                                    'p-3 rounded-xl border border-purple-200/80 bg-white shadow-2xs flex items-center justify-between gap-3',
                                    isAr ? 'text-right' : 'text-left'
                                  )}
                                >
                                  <div className="space-y-1 min-w-0 flex-1">
                                    <div className="flex items-center gap-2">
                                      <span className="text-[13px] font-bold text-slate-900 truncate">
                                        {item.item_name}
                                      </span>
                                      <Badge
                                        variant="outline"
                                        className="text-[10px] px-2 py-0 text-purple-700 border-purple-200 bg-purple-50 shrink-0 font-bold"
                                      >
                                        {copy.quickBooking.addons.addonBadge}
                                      </Badge>
                                    </div>
                                    <div className="flex items-center gap-2.5 text-xs text-slate-600 font-mono pt-0.5">
                                      <span className="flex items-center gap-1 font-semibold text-slate-700">
                                        <Clock className="w-3.5 h-3.5 text-slate-400" />
                                        <span>{copy.quickBooking.addons.durationMins(item.effective_duration_minutes)}</span>
                                      </span>
                                      <span className="text-slate-300">·</span>
                                      <span className="text-emerald-800 font-black text-xs sm:text-sm bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200/90 shadow-2xs">
                                        {copy.quickBooking.addons.feeAmount(item.effective_rate_egp)}
                                      </span>
                                    </div>
                                  </div>

                                  <button
                                    type="button"
                                    onClick={() =>
                                      setSelectedAddonIds((prev) =>
                                        prev.filter((id) => id !== item.id)
                                      )
                                    }
                                    className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors shrink-0 cursor-pointer"
                                    title={copy.quickBooking.addons.removeTooltip}
                                    aria-label={copy.quickBooking.addons.removeAriaLabel}
                                  >
                                    <X className="w-4 h-4" />
                                  </button>
                                </div>
                              ))}

                              {/* Impact Summary Footer */}
                              <div className="pt-3 mt-3 border-t-2 border-purple-200/90 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-gradient-to-r from-purple-100/90 to-indigo-50/90 p-3.5 rounded-2xl border border-purple-200 shadow-2xs">
                                <span className="text-sm sm:text-base font-extrabold text-purple-950 flex items-center gap-2">
                                  <Layers className="w-4.5 h-4.5 text-purple-700 shrink-0" />
                                  <span>{copy.quickBooking.addons.footerTitle}</span>
                                </span>
                                <div className="flex items-center gap-2.5 font-mono">
                                  <span className="text-sm font-black text-purple-950 bg-white px-3 py-1 rounded-lg border border-purple-300 shadow-2xs">
                                    {copy.quickBooking.addons.footerDuration(addonTotalDuration)}
                                  </span>
                                  <span className="text-sm font-black text-emerald-800 bg-emerald-50 px-3 py-1 rounded-lg border border-emerald-300 shadow-2xs">
                                    {copy.quickBooking.addons.footerFee(addonTotalFee)}
                                  </span>
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* ── STEP 3: Date & Slot Picker ── */}
            <div className={cn(
              'p-5 sm:p-6 rounded-2xl border border-slate-200/90 bg-slate-50/40 space-y-5 transition-all',
              !canProceedFromService && 'opacity-40 pointer-events-none'
            )}>
              <div className="flex items-center gap-2.5 pb-3.5 border-b border-slate-200/70">
                <div className={cn(
                  'w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0 transition-colors',
                  selectedSlot
                    ? 'bg-emerald-600 text-white shadow-2xs'
                    : 'bg-slate-200 text-slate-700'
                )}>
                  {selectedSlot ? '✓' : '3'}
                </div>
                <div className="space-y-0.5">
                  <h4 className="text-sm font-bold text-slate-900 leading-snug">
                    {t.reception.stepSlotTitle}
                  </h4>
                </div>
              </div>

              {/* Modality Selector: In-Clinic vs Telehealth */}
              <AppointmentModalitySelector
                modality={modality}
                onChangeModality={setModality}
                meetingLink={meetingLink}
                onChangeMeetingLink={setMeetingLink}
                locale={locale}
                className="pb-2 border-b border-slate-200/70"
              />

              <ReceptionSlotGrid
                practitionerId={practitionerId}
                requiredDurationMinutes={totalDurationMinutes}
                selectedDate={selectedDate}
                onDateChange={setSelectedDate}
                selectedSlot={selectedSlot}
                onSlotSelect={handleSlotSelect}
                onSlotMetaSelect={handleSlotMetaSelect}
              />
            </div>

            {/* ── STEP 4: Financial & Payment Control ── */}
            {selectedItem && (
              <div className="space-y-2">
                <FinancialPaymentControl
                  mode="creation"
                  serviceFeeGross={effectiveFee}
                  appliedPromoDiscount={combinedPromoDiscount}
                  onChange={setFinancialSnapshot}
                />
              </div>
            )}

            {/* ── STEP 5: Optional Notes ── */}
            <div className="p-5 sm:p-6 rounded-2xl border border-slate-200/90 bg-slate-50/40 space-y-4">
              <PrimaryGoalSelectorField
                id="quick-booking-primary-goal"
                value={primaryGoal ?? null}
                onChange={setPrimaryGoal}
                locale={isAr ? 'ar' : 'en'}
              />
              <div>
                <label className="text-xs font-bold text-slate-800 flex items-center gap-2 mb-2 leading-normal">
                  <FileText className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{t.reception.stepNotesTitle}</span>
                </label>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={t.reception.notesPlaceholder}
                  rows={2}
                  dir={isAr ? 'rtl' : 'ltr'}
                  maxLength={500}
                  className="w-full px-4 py-3 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400 resize-none focus:outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20 transition-all font-sans leading-relaxed"
                />
              </div>
            </div>

            {/* ── STEP 6: DELIBERATE CONFIRMATION STATUS SELECTOR ── */}
            <div className="space-y-2">
              <label className="text-sm font-bold text-slate-800 block">
                {copy.confirmationSelector.label}
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setIsConfirmed(true)}
                  className={cn(
                    'p-4 rounded-2xl border transition-all flex flex-col gap-1.5 cursor-pointer select-none',
                    isEn ? 'text-left' : 'text-right',
                    isConfirmed
                      ? 'bg-emerald-50/80 border-emerald-400 ring-2 ring-emerald-500/20 shadow-xs'
                      : 'bg-white border-slate-200 hover:bg-slate-50 opacity-75'
                  )}
                >
                  <div className="flex items-center justify-between">
                    <span className={cn('text-sm font-black', isConfirmed ? 'text-emerald-900' : 'text-slate-700')}>
                      {copy.confirmationSelector.confirmedOptionTitle}
                    </span>
                    <span className={cn('text-sm font-bold', isConfirmed ? 'text-emerald-600' : 'text-slate-400')}>
                      ✓
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">
                    {copy.confirmationSelector.confirmedOptionDesc}
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setIsConfirmed(false)}
                  className={cn(
                    'p-4 rounded-2xl border transition-all flex flex-col gap-1.5 cursor-pointer select-none',
                    isEn ? 'text-left' : 'text-right',
                    !isConfirmed
                      ? 'bg-amber-50/80 border-amber-400 ring-2 ring-amber-500/20 shadow-xs'
                      : 'bg-white border-slate-200 hover:bg-slate-50 opacity-75'
                  )}
                >
                  <div className="flex items-center justify-between">
                    <span className={cn('text-sm font-black', !isConfirmed ? 'text-amber-900' : 'text-slate-700')}>
                      {copy.confirmationSelector.pendingOptionTitle}
                    </span>
                    <span className={cn('text-sm font-bold', !isConfirmed ? 'text-amber-600' : 'text-slate-400')}>
                      ⏳
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">
                    {copy.confirmationSelector.pendingOptionDesc}
                  </p>
                </button>
              </div>
            </div>

            {/* ── Invoice Summary Card (Modern Highlighted Design) ── */}
            {canSubmit && selectedItem && (
              <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-slate-900 via-slate-850 to-emerald-950 p-5 sm:p-6 text-white border border-emerald-500/30 shadow-lg space-y-4">
                {/* Subtle Top Glowing Bar */}
                <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-emerald-400 via-teal-300 to-emerald-500" />

                <div className="flex items-center justify-between pb-3 border-b border-white/10">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 flex items-center justify-center shrink-0">
                      <Sparkles className="w-4.5 h-4.5 text-emerald-400" />
                    </div>
                    <span className="text-sm sm:text-base font-extrabold tracking-tight text-white">
                      {t.reception.summaryTitle}
                    </span>
                  </div>
                  <span className="text-xs font-bold px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/40 shadow-xs">
                    {t.reception.badgeReady}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div className="p-3 rounded-xl bg-white/5 border border-white/10 backdrop-blur-xs">
                    <span className="text-slate-400 block mb-1 text-[11px] font-medium leading-normal">
                      {t.reception.summaryPatient}
                    </span>
                    <span className="font-bold text-white text-sm leading-snug truncate block">
                      {selectedPatient?.patientName}
                    </span>
                  </div>

                  <div className="p-3 rounded-xl bg-white/5 border border-white/10 backdrop-blur-xs">
                    <span className="text-slate-400 block mb-1 text-[11px] font-medium leading-normal">
                      {t.reception.summaryDoctor}
                    </span>
                    <span className="font-bold text-white text-sm leading-snug truncate block">
                      {selectedDoctor?.name}
                    </span>
                  </div>

                  <div className="p-3 rounded-xl bg-white/5 border border-white/10 backdrop-blur-xs">
                    <span className="text-slate-400 block mb-1 text-[11px] font-medium leading-normal">
                      {t.reception.summaryDateTime}
                    </span>
                    <span className="font-bold text-emerald-300 font-mono text-xs sm:text-sm leading-normal block">
                      {selectedDate} · {selectedSlot ? formatTime12h(selectedSlot, { locale }) : ''} ({totalDurationMinutes} {copy.quickBooking.summary.durationUnit})
                      {modality === 'Telehealth' && (
                        <span className="block text-[10px] text-blue-300 font-sans mt-0.5 font-bold">
                          📹 {isAr ? 'استشارة أونلاين' : 'Telehealth Session'}
                        </span>
                      )}
                    </span>
                  </div>

                  <div className="p-3 rounded-xl bg-emerald-950/60 border border-emerald-500/30 backdrop-blur-xs">
                    <span className="text-emerald-300/80 block mb-1 text-[11px] font-medium leading-normal">
                      {t.reception.summaryFee}
                    </span>
                    <span className="font-mono font-black text-emerald-400 text-sm sm:text-base leading-normal block">
                      {usePackage && activeEntitlement ? (
                        <span className="text-purple-300 font-bold">{copy.quickBooking.summary.packageCoveredNotice}</span>
                      ) : (
                        `${financialSnapshot ? financialSnapshot.netAmount : effectiveFee} EGP`
                      )}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* ── Confirmation Submit Button ── */}
            <Button
              type="submit"
              variant="default"
              disabled={isPending || !canSubmit}
              className="w-full h-12 text-sm font-bold shadow-xs gap-2.5 rounded-xl transition-all"
            >
              {isPending ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{t.reception.submittingBooking}</span>
                </>
              ) : (
                <span>{t.reception.confirmBookingBtn}</span>
              )}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* New Walk-in Patient Dialog */}
      <QuickPatientCreateDialog
        open={createDialogOpen}
        onOpenChange={setCreateDialogOpen}
        onCreated={handlePatientCreated}
        prefillName={prefillName}
      />
    </div>
  );
}
