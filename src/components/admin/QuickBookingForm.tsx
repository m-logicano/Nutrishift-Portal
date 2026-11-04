'use client';

import React, { useState, useEffect, useTransition, useCallback, useMemo } from 'react';
import {
  Stethoscope,
  CheckCircle,
  AlertCircle,
  Loader2,
  Tag,
  ChevronDown,
  Clock,
  Sparkles,
  FileText,
  Layers,
  Plus,
  Check,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { getClinicToday } from '@/lib/timezone';
import type { ClinicDefaults } from '@/modules/admin/clinic-settings';
import type { CatalogItem } from '@/modules/catalog/types';
import type { PatientPackageEntitlement } from '@/modules/catalog/domain/catalog.types';
import type { BookingServiceLine } from '@/modules/appointments/domain/appointment.types';
import { getCatalogItemsAction, getPatientPackageEntitlementsAction } from '@/actions/catalog';
import { receptionBookAppointmentAction } from '@/actions/admin';
import { useSafeLocale } from '@/lib/i18n/LocaleContext';
import { PatientSearchCombobox, type SelectedPatient } from './PatientSearchCombobox';
import { QuickPatientCreateDialog } from './QuickPatientCreateDialog';
import { ReceptionSlotGrid } from './ReceptionSlotGrid';
import { formatTime12h } from '@/lib/formatters/time';
import { BookingSuccessView, type BookingSuccessData } from './BookingSuccessView';
import { FinancialPaymentControl } from './FinancialPaymentControl';
import type { AppointmentFinancialSnapshot } from '@/modules/billing/types';

interface Props {
  defaults: ClinicDefaults;
  practitionerServices?: Record<string, string[]>;
  onViewDirectory?: () => void;
  onSwitchToDirectory?: () => void;
}

export function QuickBookingForm({
  defaults,
  practitionerServices: propPractitionerServices,
  onViewDirectory,
  onSwitchToDirectory,
}: Props) {
  const { t, locale } = useSafeLocale();
  const practitionerServices = useMemo(
    () => propPractitionerServices || defaults.practitionerServices || {},
    [propPractitionerServices, defaults.practitionerServices]
  );
  const [isPending, startTransition] = useTransition();
  const handleViewDirectory = onSwitchToDirectory || onViewDirectory;

  // Wizard States
  const [selectedPatient, setSelectedPatient] = useState<SelectedPatient | null>(null);
  const [patientEntitlements, setPatientEntitlements] = useState<PatientPackageEntitlement[]>([]);
  const [usePackage, setUsePackage] = useState(false);
  const [practitionerId, setPractitionerId] = useState<string>(() => {
    return defaults.activePractitioners[0]?.id || 'dr-mahmoud-mostafa';
  });
  const [catalogItems, setCatalogItems] = useState<CatalogItem[]>([]);
  const [selectedCatalogItemId, setSelectedCatalogItemId] = useState<string | null>(null);
  const [selectedAddonIds, setSelectedAddonIds] = useState<string[]>([]);
  const [selectedDate, setSelectedDate] = useState(() => getClinicToday());
  const [selectedSlot, setSelectedSlot] = useState<string | null>(null);
  const handleSlotSelect = useCallback((slot: string | null) => {
    setSelectedSlot(slot);
  }, []);
  const [notes, setNotes] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'consultation' | 'follow_up' | 'package_session'>('all');

  // Quick Patient Create Dialog Modal
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [prefillName, setPrefillName] = useState('');
  const [financialSnapshot, setFinancialSnapshot] = useState<AppointmentFinancialSnapshot | null>(null);

  // Submission Status
  const [result, setResult] = useState<BookingSuccessData | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Selected Service Item
  const selectedItem = catalogItems.find((i) => i.id === selectedCatalogItemId);
  const selectedDoctor = defaults.activePractitioners.find((p) => p.id === practitionerId);

  // Multi-service construction
  const primaryServiceLine: BookingServiceLine | null = selectedItem
    ? { service_id: selectedItem.id, quantity: 1, is_primary: true }
    : null;

  const addonLines: BookingServiceLine[] = selectedAddonIds
    .filter((id) => id !== selectedCatalogItemId)
    .map((id) => ({ service_id: id, quantity: 1, is_primary: false }));

  const allServiceLines: BookingServiceLine[] = primaryServiceLine
    ? [primaryServiceLine, ...addonLines]
    : [];

  const totalDurationMinutes =
    allServiceLines.reduce((sum, line) => {
      const srv = catalogItems.find((i) => i.id === line.service_id);
      return sum + (srv ? srv.duration_minutes * line.quantity : 0);
    }, 0) || (selectedItem?.duration_minutes ?? defaults.defaultAppointmentDurationMinutes);

  const totalGrossFee =
    allServiceLines.reduce((sum, line) => {
      const srv = catalogItems.find((i) => i.id === line.service_id);
      return sum + (srv ? srv.standard_rate_egp * line.quantity : 0);
    }, 0) || (selectedItem?.standard_rate_egp ?? 500);

  const activeEntitlement = patientEntitlements.find((e) => e.status === 'active');
  const effectiveFee = usePackage && activeEntitlement ? 0 : totalGrossFee;

  // Step completions
  const canProceedFromService = !!selectedPatient && !!practitionerId && !!selectedCatalogItemId;
  const canSubmit = canProceedFromService && !!selectedSlot;

  // Fetch approved clinical items for selected doctor
  useEffect(() => {
    if (!practitionerId) return;
    let isMounted = true;
    startTransition(async () => {
      const res = await getCatalogItemsAction();
      if (!isMounted) return;
      if (res.success) {
        setCatalogItems(res.items);
        const allowed = practitionerServices[practitionerId];
        const available = !allowed || allowed.length === 0
          ? res.items
          : res.items.filter((i) => allowed.includes(i.item_code));
        // Auto-select first active consultation item
        const first = available.find((i) => i.service_type === 'consultation') || available[0];
        if (first) setSelectedCatalogItemId(first.id);
      }
    });
    return () => {
      isMounted = false;
    };
  }, [practitionerId, practitionerServices]);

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
        currency: 'EGP',
        notes: notes?.trim() ? notes.trim() : undefined,
        financialSnapshot: financialSnapshot || undefined,
      });

      if (res.success) {
        setResult({
          appointmentId: res.appointmentId,
          queueToken: res.queueToken,
          patientId: selectedPatient.patientId,
          patientName: selectedPatient.patientName,
          patientPhone: selectedPatient.phone,
          patientEmail: selectedPatient.email,
          practitionerId,
          practitionerName: selectedDoctor?.name || practitionerId,
          practitionerSpecialty: selectedDoctor?.specialty,
          serviceId: selectedCatalogItemId,
          serviceName: res.serviceName || selectedItem?.item_name || (t.reception?.defaultServiceName ?? 'كشف عيادة'),
          durationMinutes: totalDurationMinutes,
          serviceType: selectedItem?.service_type,
          appointmentDate: selectedDate,
          scheduledTime: res.scheduledTime || selectedSlot,
          paidAmount: effectiveFee,
          currency: res.currency || 'EGP',
          notes: notes?.trim() ? notes.trim() : undefined,
          branch: defaults.defaultClinicBranch,
          financialSnapshot: res.financialSnapshot || financialSnapshot || undefined,
        });
        // Reset form inputs for next booking
        setSelectedPatient(null);
        setSelectedSlot(null);
        setSelectedAddonIds([]);
        setNotes('');
        setSelectedDate(getClinicToday());
      } else {
        setError(res.error || (t.reception?.bookingErrorGeneric ?? 'حدث خطأ أثناء تسجيل الموعد.'));
      }
    });
  };

  const resetAll = () => {
    setResult(null);
    setError(null);
    setSelectedPatient(null);
    setSelectedSlot(null);
    setSelectedAddonIds([]);
    setNotes('');
    setSelectedDate(getClinicToday());
  };

  // Filtered catalog items based on practitioner services and category tabs
  const allowedCodes: string[] | undefined = practitionerServices[practitionerId];
  const practitionerFilteredItems =
    !allowedCodes || allowedCodes.length === 0
      ? catalogItems
      : catalogItems.filter((i) => allowedCodes.includes(i.item_code));

  const visibleCatalogItems =
    categoryFilter === 'all'
      ? practitionerFilteredItems
      : practitionerFilteredItems.filter((i) => i.service_type === categoryFilter);

  // If an appointment was just booked, show the dedicated full-size voucher screen ALONE
  if (result) {
    return (
      <BookingSuccessView
        booking={result}
        defaults={defaults}
        onViewDirectory={handleViewDirectory}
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
        <CardHeader className="border-b border-slate-100 p-6 pb-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <CardTitle className="text-lg font-bold text-slate-900 flex items-center gap-2.5 leading-snug">
                <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 border border-emerald-100/80 flex items-center justify-center shrink-0">
                  <Stethoscope className="w-4.5 h-4.5" />
                </div>
                <span>{t.reception?.bookNewAppointment ?? 'حجز موعد جديد في العيادة'}</span>
              </CardTitle>
              <CardDescription className="text-xs sm:text-sm text-slate-500 leading-relaxed">
                {t.reception?.bookingSubtitle ?? 'تسجيل حضور فوري، كشوفات أولى، أو متابعات لفرع'}{' '}
                <strong className="text-slate-800 font-semibold">{defaults.defaultClinicBranch}</strong>
              </CardDescription>
            </div>
            <Badge variant="gold" className="text-xs font-mono px-3.5 py-1.5 w-fit shadow-2xs self-start sm:self-auto">
              إجمالي المدة: {totalDurationMinutes} دقيقة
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
                      {t.reception?.stepPatientTitle ?? 'اختيار المريض'}
                    </h4>
                    <p className="text-xs text-slate-500 leading-normal">
                      {t.reception?.stepPatientDesc ?? 'ابحث برقم الهاتف، الاسم، أو كود PAT'}
                    </p>
                  </div>
                </div>

                {selectedPatient && (
                  <Badge variant="default" className="text-xs bg-emerald-600">
                    {t.reception?.badgeSelected ?? 'تم التحديد'}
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
                    {t.reception?.changePatient ?? 'تغيير المريض'}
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
                        <span>باقة نشطة للمريض: {activeEntitlement.package_name}</span>
                        <Badge className="bg-emerald-600 text-white text-[10px] py-0">سارية</Badge>
                      </div>
                      <div className="text-[11px] text-purple-700 mt-0.5 font-mono">
                        رصيد الجلسات: {Object.entries(activeEntitlement.remaining_quotas).map(([k, v]) => `${k}: ${v}`).join(' · ')}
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
                    <span>خصم من رصيد الباقة (0 ج.م)</span>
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
                    {t.reception?.stepServiceTitle ?? 'الطبيب المعالج والخدمة المطلوبة'}
                  </h4>
                  <p className="text-xs text-slate-500 leading-normal">
                    {t.reception?.stepServiceDesc ?? 'حدد الاستشاري ونوع الكشف أو الباقة السريرية'}
                  </p>
                </div>
              </div>

              {/* Doctor Selector */}
              <div className="space-y-2.5 pt-2">
                <label className="text-xs font-bold text-slate-800 flex items-center gap-2 mb-2 leading-normal">
                  <Stethoscope className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{t.reception?.practitionerLabel ?? 'الطبيب / الاستشاري *'}</span>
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
                    <span>الخدمة الرئيسية للكشف *</span>
                  </label>

                  {/* Category Filter Chips */}
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <button
                      type="button"
                      onClick={() => setCategoryFilter('all')}
                      className={cn(
                        'px-3 py-1.5 text-xs rounded-lg font-semibold transition-all leading-normal',
                        categoryFilter === 'all'
                          ? 'bg-slate-900 text-white shadow-2xs'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      )}
                    >
                      {t.reception?.categoryAll ?? 'الكل'} ({catalogItems.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setCategoryFilter('consultation')}
                      className={cn(
                        'px-3 py-1.5 text-xs rounded-lg font-semibold transition-all leading-normal',
                        categoryFilter === 'consultation'
                          ? 'bg-slate-900 text-white shadow-2xs'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      )}
                    >
                      {t.reception?.categoryConsultation ?? 'كشوفات واستشارات'} ({catalogItems.filter((i) => i.service_type === 'consultation').length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setCategoryFilter('follow_up')}
                      className={cn(
                        'px-3 py-1.5 text-xs rounded-lg font-semibold transition-all leading-normal',
                        categoryFilter === 'follow_up'
                          ? 'bg-slate-900 text-white shadow-2xs'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      )}
                    >
                      {t.reception?.categoryFollowUp ?? 'متابعات دورية'} ({catalogItems.filter((i) => i.service_type === 'follow_up').length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setCategoryFilter('package_session')}
                      className={cn(
                        'px-3 py-1.5 text-xs rounded-lg font-semibold transition-all leading-normal',
                        categoryFilter === 'package_session'
                          ? 'bg-slate-900 text-white shadow-2xs'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      )}
                    >
                      {t.reception?.categoryPackage ?? 'باقات التغذية'} ({catalogItems.filter((i) => i.service_type === 'package_session').length})
                    </button>
                  </div>
                </div>

                {isPending ? (
                  <div className="h-28 rounded-xl border border-dashed border-slate-200 bg-white flex items-center justify-center text-xs text-slate-500 gap-2 mt-2">
                    <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
                    <span>{t.reception?.loadingServices ?? 'جاري تحميل الخدمات السريرية المعتمدة...'}</span>
                  </div>
                ) : catalogItems.length === 0 ? (
                  <div className="h-24 rounded-xl border border-dashed border-amber-300 bg-amber-50/60 flex items-center justify-center text-xs text-amber-800 mt-2 font-medium">
                    {t.reception?.noServicesFound ?? 'لم يتم العثور على خدمات مسجلة'}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 pt-1.5">
                    {visibleCatalogItems.map((item) => {
                      const isSelected = item.id === selectedCatalogItemId;
                      const isConsultation = item.service_type === 'consultation';
                      const isFollowUp = item.service_type === 'follow_up';
                      const isPackage = item.service_type === 'package_session';

                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setSelectedCatalogItemId(item.id)}
                          className={cn(
                            'p-3.5 rounded-2xl border text-right transition-all flex flex-col justify-between gap-2 text-xs relative group',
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
                                isPackage && 'bg-amber-100 text-amber-900'
                              )}>
                                {isConsultation ? (t.reception?.badgeConsultation ?? 'كشف واستشارة') : isFollowUp ? (t.reception?.badgeFollowUp ?? 'متابعة دورية') : (t.reception?.badgePackage ?? 'باقة علاجية')}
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
                            <span className="font-mono font-bold text-emerald-800 text-sm">
                              {item.standard_rate_egp} EGP
                            </span>
                            <span className="text-slate-600 text-xs font-medium flex items-center gap-1">
                              <Clock className="w-3.5 h-3.5 text-slate-400" />
                              <span>{item.duration_minutes} {t.reception?.minutesUnit ?? 'دقيقة'}</span>
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Multi-Service Add-ons (T027) */}
                <div className="pt-4 border-t border-slate-200/80 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-slate-800 flex items-center gap-2">
                      <Plus className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>إضافة خدمات إضافية أو مساعدة (Add-ons):</span>
                    </label>
                    <span className="text-[11px] text-slate-500">
                      إجمالي المدة: <strong className="text-emerald-700 font-bold">{totalDurationMinutes} دقيقة</strong>
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {catalogItems
                      .filter((i) => i.id !== selectedCatalogItemId && i.is_active)
                      .map((addon) => {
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
                              'px-3 py-1.5 rounded-xl text-xs font-medium border transition-all flex items-center gap-1.5',
                              isAdded
                                ? 'bg-purple-100 text-purple-900 border-purple-300 shadow-2xs font-bold'
                                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                            )}
                          >
                            <span>{addon.item_name}</span>
                            <span className="text-[10px] text-slate-500 font-mono">
                              ({addon.duration_minutes === 0 ? '0 د' : `${addon.duration_minutes}د`} · +{addon.standard_rate_egp} ج.م)
                            </span>
                            {isAdded && <Check className="w-3.5 h-3.5 text-purple-700 shrink-0" />}
                          </button>
                        );
                      })}
                  </div>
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
                    {t.reception?.stepSlotTitle ?? 'اختيار التاريخ والموعد المتاح'}
                  </h4>
                  <p className="text-xs text-slate-500 leading-normal">
                    {t.reception?.stepSlotDesc ?? 'حدد اليوم وموعد الحضور في العيادة'}
                  </p>
                </div>
              </div>

              <ReceptionSlotGrid
                practitionerId={practitionerId}
                requiredDurationMinutes={totalDurationMinutes}
                selectedDate={selectedDate}
                onDateChange={setSelectedDate}
                selectedSlot={selectedSlot}
                onSlotSelect={handleSlotSelect}
              />
            </div>

            {/* ── STEP 4: Financial & Payment Control ── */}
            {selectedItem && (
              <div className="space-y-2">
                <FinancialPaymentControl
                  mode="creation"
                  serviceFeeGross={effectiveFee}
                  onChange={setFinancialSnapshot}
                />
              </div>
            )}

            {/* ── STEP 5: Optional Notes ── */}
            <div className="p-5 sm:p-6 rounded-2xl border border-slate-200/90 bg-slate-50/40 space-y-3">
              <label className="text-xs font-bold text-slate-800 flex items-center gap-2 mb-2 leading-normal">
                <FileText className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{t.reception?.stepNotesTitle ?? 'ملاحظات الزيارة أو الكشف (اختياري)'}</span>
              </label>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={t.reception?.notesPlaceholder ?? 'أي ملاحظات تخص حالة المريض أو تفاصيل الحضور...'}
                rows={2}
                dir={locale === 'en' ? 'ltr' : 'rtl'}
                maxLength={500}
                className="w-full px-4 py-3 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400 resize-none focus:outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20 transition-all font-sans leading-relaxed"
              />
            </div>

            {/* ── Invoice Summary Card ── */}
            {canSubmit && selectedItem && (
              <div className="p-5 rounded-2xl bg-emerald-50/80 border border-emerald-200/90 space-y-3.5">
                <div className="flex items-center justify-between pb-2.5 border-b border-emerald-200/60">
                  <span className="text-xs font-bold text-emerald-950 flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>{t.reception?.summaryTitle ?? 'ملخص الحجز والتأكيد الفوري'}</span>
                  </span>
                  <Badge variant="default" className="text-xs bg-emerald-700">
                    {t.reception?.badgeReady ?? 'جاهز للتسجيل'}
                  </Badge>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div>
                    <span className="text-slate-500 block mb-1.5 leading-normal">{t.reception?.summaryPatient ?? 'المريض:'}</span>
                    <span className="font-bold text-slate-900 leading-snug">{selectedPatient?.patientName}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block mb-1.5 leading-normal">{t.reception?.summaryDoctor ?? 'الطبيب:'}</span>
                    <span className="font-bold text-slate-900 leading-snug">{selectedDoctor?.name}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block mb-1.5 leading-normal">{t.reception?.summaryDateTime ?? 'الموعد والتاريخ:'}</span>
                    <span className="font-bold text-emerald-900 font-mono leading-normal">
                      {selectedDate} · {selectedSlot ? formatTime12h(selectedSlot, { locale }) : ''} ({totalDurationMinutes} د)
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block mb-1.5 leading-normal">{t.reception?.summaryFee ?? 'الرسوم المستحقة:'}</span>
                    <span className="font-mono font-bold text-emerald-800 text-sm leading-normal">
                      {usePackage && activeEntitlement ? (
                        <span className="text-purple-700 font-bold">0 EGP (مغطى بالباقة)</span>
                      ) : (
                        `${effectiveFee} EGP`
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
                  <span>{t.reception?.submittingBooking ?? 'جاري تسجيل وتثبيت الحجز في ERPNext...'}</span>
                </>
              ) : (
                <span>{t.reception?.confirmBookingBtn ?? 'تأكيد وتسجيل الحجز'}</span>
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
