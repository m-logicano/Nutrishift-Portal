'use client';

import { AppointmentAssessmentsModal } from '@/components/assessments/AppointmentAssessmentsModal';
import { AppointmentVitalsModal } from '@/components/vitals/AppointmentVitalsModal';
import { AppointmentDataDropdown } from '@/components/admin/appointments/AppointmentDataDropdown';
import {
  AppointmentLifecycleMenu,
  type AppointmentLifecyclePermissions,
} from '@/components/admin/appointments/AppointmentLifecycleMenu';
import { RescheduleAppointmentDialog } from '@/components/admin/appointments/RescheduleAppointmentDialog';
import { CancelAppointmentDialog } from '@/components/admin/appointments/CancelAppointmentDialog';
import { DeleteAppointmentDialog } from '@/components/admin/appointments/DeleteAppointmentDialog';
import {
  PatientWorkflowsModal,
  type PatientWorkflowsModalTarget,
} from '@/components/workflows/PatientWorkflowsModal';
import { PatientInBodyCaptureModal } from '@/components/admin/patients/inbody/PatientInBodyCaptureModal';
import type { AppointmentVitalsModalTarget } from '../../../specs/092-patient-vitals-modal/contracts/appointment-vitals.contract';

import React, { useState, useTransition, useMemo, useEffect } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import {
  Clock,
  Check,
  CheckCircle2,
  AlertCircle,
  Plus,
  RefreshCw,
  X,
  Stethoscope,
  CalendarDays,
  UserCheck,
  UserX,
  Filter,
  ChevronRight,
  ChevronLeft,
  RotateCcw,
  Sparkles,
  Coins,
  Phone,
  User,
  CreditCard,
  Loader2,
} from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Table, TableHeader, TableBody, TableHead, TableRow, TableCell } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { addClinicDays, getClinicToday, formatDateDDMMYYYY } from '@/lib/timezone';

export function computeDirectoryPresetDateRange(
  preset: 'today' | 'tomorrow' | 'week' | 'custom' | string,
  customDate?: string,
  referenceDate?: Date | string | number | null
): { date?: string; fromDate?: string; toDate?: string } {
  const todayStr = getClinicToday(referenceDate);
  if (preset === 'today') {
    return { date: todayStr };
  }
  if (preset === 'tomorrow') {
    return { date: addClinicDays(1, todayStr) };
  }
  if (preset === 'week') {
    return { fromDate: todayStr, toDate: addClinicDays(7, todayStr) };
  }
  if (preset === 'custom' && customDate) {
    return { date: customDate };
  }
  return {};
}
import { DateInput } from '@/components/ui/date-input';
import { formatTime12h } from '@/lib/formatters/time';
import { AppointmentStatusBadge } from './AppointmentStatusBadge';
import { AppointmentStatusBtn } from './AppointmentStatusBtn';
import { getAppointmentsListAction, updateAppointmentStatusAction, updateConfirmationStatusAction } from '@/actions/admin';
import { APPOINTMENTS_COPY } from '@/copy/appointments';
import type { TodayAppointmentItem } from '@/modules/admin/appointment-desk';
import type { AppointmentFinancialSnapshot } from '@/modules/billing/types';
import type { ClinicDefaults } from '@/modules/admin/clinic-settings.types';
import { PatientSearchCombobox, type SelectedPatient } from '@/components/admin/PatientSearchCombobox';
import { PatientQuickCardModal } from './PatientQuickCardModal';
import { FinancialPaymentControl } from './FinancialPaymentControl';
import { AppointmentFeeDisplay } from './appointments/AppointmentFeeDisplay';
import { AppointmentPaymentStatusBadge } from './appointments/AppointmentPaymentStatusBadge';
import { AppointmentPatientTrigger } from './appointments/AppointmentPatientTrigger';
import { resolvePersistedAppointmentAmounts } from '@/modules/billing/appointment-pricing-resolver';
import { ServiceBadge } from '@/components/ui/service-badge';
import { resolveServicePresentation } from '@/modules/catalog/domain/service-presentation';
import { resolveDoctorCustomization } from '@/modules/catalog/domain/practitioner-customization-resolver';
import { PaymentProofReviewDialog } from './appointments/PaymentProofReviewDialog';
import { getAppointmentPaymentProofAction } from '@/actions/public-booking';
import type { AppointmentPaymentProof } from '@/modules/appointments/domain/payment-proof.types';

interface Props {
  initialAppointments: TodayAppointmentItem[];
  defaults: ClinicDefaults;
  onBookNewClick?: () => void;
  initialDate?: string;
  initialStatusFilter?: DirectoryStatusFilter;
  onStatusFilterChange?: (status: DirectoryStatusFilter) => void;
  lifecyclePermissions?: AppointmentLifecyclePermissions;
}

type DatePreset = 'today' | 'tomorrow' | 'week' | 'all' | 'custom';
export type DirectoryStatusFilter =
  | 'all'
  | 'Scheduled'
  | 'Checked In'
  | 'Closed'
  | 'Cancelled'
  | 'No-Show'
  | 'Rescheduled';
type StatusFilter = DirectoryStatusFilter;
type PaymentFilter = 'all' | 'Paid' | 'Unpaid' | 'Partially Paid' | 'Under Review' | 'Insurance' | 'Free';
type ConfirmationFilter = 'all' | 'Confirmed' | 'Unconfirmed';

const ROW_INTERACTIVE_SELECTOR =
  'a, button, input, select, textarea, [role="button"], [role="menuitem"]';

function isClosestElement(target: EventTarget | null): target is Element {
  return (
    target !== null &&
    typeof target === 'object' &&
    'closest' in target &&
    typeof target.closest === 'function'
  );
}

export function shouldIgnoreRowClick(event: {
  target: EventTarget | null;
  currentTarget: { contains(node: Node | null): boolean };
}): boolean {
  const target = event.target;
  if (!isClosestElement(target)) return false;
  if (!event.currentTarget.contains(target)) return true;
  return Boolean(target.closest(ROW_INTERACTIVE_SELECTOR));
}

export function applyDirectoryPaymentReceipt(
  items: TodayAppointmentItem[],
  appointmentId: string,
  receipt: Pick<AppointmentFinancialSnapshot, 'paidAmount' | 'paymentStatus' | 'paymentMode'>
): TodayAppointmentItem[] {
  return items.map((item) =>
    item.id === appointmentId
      ? {
          ...item,
          paidAmount: receipt.paidAmount,
          paymentStatus: receipt.paymentStatus,
          paymentMode: receipt.paymentMode,
          confirmationStatus:
            receipt.paymentStatus === 'Paid' ? 'Confirmed' : item.confirmationStatus,
        }
      : item
  );
}

export function AppointmentsDirectory({
  initialAppointments,
  defaults,
  onBookNewClick,
  initialDate,
  initialStatusFilter = 'all',
  onStatusFilterChange,
  lifecyclePermissions,
}: Props) {
  const copy = APPOINTMENTS_COPY.ar;
  const [isPending, startTransition] = useTransition();
  const [appointments, setAppointments] = useState<TodayAppointmentItem[]>(initialAppointments);
  const [prevInitial, setPrevInitial] = useState(initialAppointments);

  // Synchronize when initialAppointments updates from outside
  if (initialAppointments !== prevInitial) {
    setPrevInitial(initialAppointments);
    setAppointments(initialAppointments);
  }
  
  // Filter States
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDirPatient, setSelectedDirPatient] = useState<SelectedPatient | null>(null);
  const [datePreset, setDatePreset] = useState<DatePreset>(initialDate ? 'custom' : 'today');
  const [customDate, setCustomDate] = useState(() => initialDate || getClinicToday());
  const [prevInitialDate, setPrevInitialDate] = useState(initialDate);

  // Synchronize custom date filter if initialDate prop changes from outside during render
  if (initialDate && initialDate !== prevInitialDate) {
    setPrevInitialDate(initialDate);
    setCustomDate(initialDate);
    setDatePreset('custom');
  }

  // Asynchronously fetch appointments when initialDate changes
  useEffect(() => {
    if (!initialDate) return;
    let isMounted = true;
    startTransition(async () => {
      try {
        const res = await getAppointmentsListAction({ date: initialDate });
        if (isMounted && res.success && res.appointments) {
          setAppointments(res.appointments);
        }
      } catch (err) {
        console.error('[AppointmentsDirectory] Failed to load appointments for initialDate:', err);
      }
    });
    return () => {
      isMounted = false;
    };
  }, [initialDate]);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>(initialStatusFilter);
  const [activeCardFilter, setActiveCardFilter] = useState<StatusFilter | null>(
    initialStatusFilter
  );
  const [prevInitialStatusFilter, setPrevInitialStatusFilter] = useState(initialStatusFilter);
  if (initialStatusFilter !== prevInitialStatusFilter) {
    setPrevInitialStatusFilter(initialStatusFilter);
    setStatusFilter(initialStatusFilter);
    setActiveCardFilter(initialStatusFilter);
  }
  const [selectedDoctor, setSelectedDoctor] = useState<string>('all');
  const [paymentFilter, setPaymentFilter] = useState<PaymentFilter>('all');
  const [confirmationFilter, setConfirmationFilter] = useState<ConfirmationFilter>('all');

  // Lifecycle Action Dialog targets
  const [rescheduleTarget, setRescheduleTarget] = useState<TodayAppointmentItem | null>(null);
  const [cancelTarget, setCancelTarget] = useState<TodayAppointmentItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<TodayAppointmentItem | null>(null);
  const [lateArrivalPendingId, setLateArrivalPendingId] = useState<string | null>(null);

  // In-place payment dialog modal & patient quick card modal
  const [payingAppointment, setPayingAppointment] = useState<TodayAppointmentItem | null>(null);
  const [quickCardTarget, setQuickCardTarget] = useState<{
    patientId: string;
    appointmentId: string;
  } | null>(null);
  const [paymentSuccessNotice, setPaymentSuccessNotice] = useState<string | null>(null);
  const [statusErrorNotice, setStatusErrorNotice] = useState<string | null>(null);
  const [confirmationNotice, setConfirmationNotice] = useState<string | null>(null);
  const [activeAssessmentsApptId, setActiveAssessmentsApptId] = useState<string | null>(null);
  const [activeWorkflowsTarget, setActiveWorkflowsTarget] =
    useState<PatientWorkflowsModalTarget | null>(null);
  const [activeVitalsTarget, setActiveVitalsTarget] = useState<AppointmentVitalsModalTarget | null>(null);
  const [activeInBodyTarget, setActiveInBodyTarget] = useState<{
    patientId: string;
    appointmentId: string;
  } | null>(null);
  const [vitalsReturnTarget, setVitalsReturnTarget] = useState<AppointmentVitalsModalTarget | null>(null);

  // Advance Payment Proof Review State
  const [reviewProof, setReviewProof] = useState<AppointmentPaymentProof | null>(null);
  const [isReviewOpen, setIsReviewOpen] = useState(false);
  const [proofLoadingApptId, setProofLoadingApptId] = useState<string | null>(null);

  const handleOpenProofReview = async (appointmentId: string) => {
    setProofLoadingApptId(appointmentId);
    try {
      const res = await getAppointmentPaymentProofAction(appointmentId);
      if (res.success && res.proof) {
        setReviewProof(res.proof);
        setIsReviewOpen(true);
      } else {
        setStatusErrorNotice(res.error || 'تعذر جلب تفاصيل إثبات الدفع.');
        setTimeout(() => setStatusErrorNotice(null), 4000);
      }
    } catch (err: unknown) {
      setStatusErrorNotice(err instanceof Error ? err.message : 'خطأ في جلب إثبات الدفع');
      setTimeout(() => setStatusErrorNotice(null), 4000);
    } finally {
      setProofLoadingApptId(null);
    }
  };

  const handleConfirmAppointment = async (id: string) => {
    const prev = appointments;
    setAppointments((current) =>
      current.map((a) => (a.id === id ? { ...a, confirmationStatus: 'Confirmed' } : a))
    );
    try {
      const res = await updateConfirmationStatusAction(id, 'Confirmed');
      if (res.success) {
        setConfirmationNotice(copy.directoryConfirmation.confirmSuccessNotice);
        setTimeout(() => setConfirmationNotice(null), 4000);
      } else {
        setAppointments(prev);
        setStatusErrorNotice(res.error || 'فشل تأكيد الموعد');
      }
    } catch (e) {
      setAppointments(prev);
      setStatusErrorNotice(e instanceof Error ? e.message : 'فشل تأكيد الموعد');
    }
  };

  const handleUnconfirmAppointment = async (id: string) => {
    const prev = appointments;
    setAppointments((current) =>
      current.map((a) => (a.id === id ? { ...a, confirmationStatus: 'Unconfirmed' } : a))
    );
    try {
      const res = await updateConfirmationStatusAction(id, 'Unconfirmed');
      if (res.success) {
        setConfirmationNotice(copy.directoryConfirmation.unconfirmSuccessNotice);
        setTimeout(() => setConfirmationNotice(null), 4000);
      } else {
        setAppointments(prev);
        setStatusErrorNotice(res.error || 'فشل إلغاء تأكيد الموعد');
      }
    } catch (e) {
      setAppointments(prev);
      setStatusErrorNotice(e instanceof Error ? e.message : 'فشل إلغاء تأكيد الموعد');
    }
  };

  const handleLateArrivalCheckIn = async (id: string) => {
    setLateArrivalPendingId(id);
    const prev = appointments;
    setAppointments((current) =>
      current.map((a) => (a.id === id ? { ...a, status: 'Checked In' } : a))
    );
    try {
      const res = await updateAppointmentStatusAction(id, 'Checked In', undefined, 'No-Show');
      if (res.success) {
        setConfirmationNotice(copy.lifecycleActions.lateArrivalSuccess);
        setTimeout(() => setConfirmationNotice(null), 4000);
      } else {
        setAppointments(prev);
        setStatusErrorNotice(res.error || copy.lifecycleActions.lateArrivalError);
      }
    } catch (e) {
      setAppointments(prev);
      setStatusErrorNotice(e instanceof Error ? e.message : copy.lifecycleActions.lateArrivalError);
    } finally {
      setLateArrivalPendingId(null);
    }
  };

  const applyStatusFilter = (nextStatus: StatusFilter) => {
    setStatusFilter(nextStatus);
    setActiveCardFilter(nextStatus === 'all' ? 'all' : nextStatus);
    onStatusFilterChange?.(nextStatus);
  };

  const handleCardClick = (status: StatusFilter) => {
    if (activeCardFilter === status) {
      setActiveCardFilter(null);
      setStatusFilter('all');
      onStatusFilterChange?.('all');
    } else {
      applyStatusFilter(status);
    }
  };

  // Trigger search & filter fetch from server when date changes
  const fetchFilteredAppointments = (date?: string, preset: DatePreset = 'today') => {
    startTransition(async () => {
      const filterParam = computeDirectoryPresetDateRange(preset, date);

      const res = await getAppointmentsListAction(filterParam);
      if (res.success) {
        setAppointments(res.appointments);
        setStatusErrorNotice(null);
      } else {
        setStatusErrorNotice(res.error || 'فشل تحميل قائمة المواعيد من الخادم.');
      }
    });
  };

  const handleDatePreset = (preset: DatePreset) => {
    setDatePreset(preset);
    if (preset !== 'custom') {
      fetchFilteredAppointments(undefined, preset);
    } else {
      fetchFilteredAppointments(customDate, 'custom');
    }
  };

  const handleCustomDateChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setCustomDate(val);
    setDatePreset('custom');
    fetchFilteredAppointments(val, 'custom');
  };

  // Step date by offset (+1 for next, -1 for previous)
  const handleStepDate = (days: number) => {
    try {
      const nextDate = addClinicDays(days, customDate);

      setCustomDate(nextDate);
      const todayStr = getClinicToday();
      if (nextDate === todayStr) {
        setDatePreset('today');
        fetchFilteredAppointments(todayStr, 'today');
      } else {
        setDatePreset('custom');
        fetchFilteredAppointments(nextDate, 'custom');
      }
    } catch (err) {
      console.error('[AppointmentsDirectory] Failed to step date:', err);
    }
  };

  // Reset all filters
  const resetAllFilters = () => {
    setSearchQuery('');
    setSelectedDirPatient(null);
    setStatusFilter('all');
    setActiveCardFilter(null);
    onStatusFilterChange?.('all');
    setSelectedDoctor('all');
    setPaymentFilter('all');
    setConfirmationFilter('all');
    setDatePreset('today');
    const todayStr = getClinicToday();
    setCustomDate(todayStr);
    fetchFilteredAppointments(todayStr, 'today');
  };

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    statusFilter !== 'all' ||
    activeCardFilter !== null ||
    selectedDoctor !== 'all' ||
    paymentFilter !== 'all' ||
    confirmationFilter !== 'all' ||
    datePreset !== 'today';

  // Client-side filtering for fast interactive search & status filtering
  const filteredAppointments = useMemo(() => {
    return appointments.filter((appt) => {
      // 1. Search Query
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const matchesName = appt.patientName.toLowerCase().includes(q);
        const matchesId = appt.patientId.toLowerCase().includes(q);
        const matchesApptId = appt.id.toLowerCase().includes(q);
        if (!matchesName && !matchesId && !matchesApptId) return false;
      }

      // 2. Status Filter
      if (statusFilter !== 'all') {
        if (statusFilter === 'Scheduled') {
          if (appt.status !== 'Scheduled' && appt.status !== 'Open') return false;
        } else if (appt.status !== statusFilter) {
          return false;
        }
      }

      // 3. Doctor Filter
      if (selectedDoctor !== 'all') {
        if (appt.practitionerId !== selectedDoctor && !appt.practitionerName.includes(selectedDoctor)) {
          return false;
        }
      }

      // 4. Financial Payment Status Filter
      if (paymentFilter !== 'all') {
        if (paymentFilter === 'Unpaid') {
          if (appt.paymentStatus !== 'Unpaid' && appt.paymentStatus !== undefined) return false;
        } else if (appt.paymentStatus !== paymentFilter) {
          return false;
        }
      }

      // 5. Confirmation Filter
      if (confirmationFilter !== 'all') {
        const isConfirmed = appt.confirmationStatus === 'Confirmed';
        if (confirmationFilter === 'Confirmed' && !isConfirmed) return false;
        if (confirmationFilter === 'Unconfirmed' && isConfirmed) return false;
      }

      return true;
    });
  }, [appointments, searchQuery, statusFilter, selectedDoctor, paymentFilter, confirmationFilter]);

  // Live KPI counts
  const totalCount = appointments.length;
  const checkedInCount = appointments.filter((a) => a.status === 'Checked In').length;
  const waitingCount = appointments.filter((a) => a.status === 'Scheduled' || a.status === 'Open').length;
  const completedCount = appointments.filter((a) => a.status === 'Closed').length;
  const noShowCount = appointments.filter((a) => a.status === 'No-Show').length;
  const cancelledCount = appointments.filter((a) => a.status === 'Cancelled').length;
  const rescheduledCount = appointments.filter((a) => a.status === 'Rescheduled').length;

  return (
    <div className="space-y-6">
      {/* ── Top Interactive KPI Cards Ribbon (5 Cards In One Row, Number Before Text) ── */}
      <div className="grid grid-cols-5 gap-2 sm:gap-2.5 md:gap-3 w-full">
        {/* KPI 1: Total Appointments */}
        <button
          type="button"
          onClick={() => handleCardClick('all')}
          className={cn(
            'group relative text-right rounded-xl p-2 sm:p-2.5 transition-all duration-200 cursor-pointer overflow-hidden border min-w-0 flex flex-col justify-between',
            activeCardFilter === 'all'
              ? 'active-golden-flare bg-gradient-to-b from-amber-50/80 via-white to-white'
              : 'bg-white hover:bg-slate-50/90 border-slate-200/90 shadow-2xs hover:shadow-xs hover:-translate-y-0.5'
          )}
        >
          <div className="flex items-center justify-between gap-1 w-full">
            <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform shadow-2xs">
              <CalendarDays className="w-3.5 h-3.5 text-slate-700" />
            </div>
            {activeCardFilter === 'all' ? (
              <span className="inline-flex items-center gap-1 text-[9px] sm:text-[10px] font-bold px-1.5 py-0.2 rounded-full bg-gradient-to-r from-amber-500 via-yellow-500 to-amber-500 text-white shadow-xs shrink-0 ring-1 ring-amber-300">
                <Sparkles className="w-2 h-2 text-white animate-pulse" />
                <span>الكل ✓</span>
              </span>
            ) : (
              <span className="text-[9px] sm:text-[10px] font-semibold text-slate-400 bg-slate-100/80 px-1.5 py-0.2 rounded truncate">
                الكل
              </span>
            )}
          </div>
          {/* Number BEFORE Text on the SAME Line with slightly larger typography */}
          <div className="flex items-baseline gap-2 mt-2 min-w-0">
            <span className="text-xl sm:text-2xl lg:text-3xl font-black font-mono text-slate-900 leading-none shrink-0">
              {totalCount}
            </span>
            <span className="text-xs sm:text-sm lg:text-[14px] font-extrabold text-slate-800 truncate">
              إجمالي المواعيد
            </span>
          </div>
        </button>

        {/* KPI 2: Checked In (At Clinic) */}
        <button
          type="button"
          onClick={() => handleCardClick('Checked In')}
          className={cn(
            'group relative text-right rounded-xl p-2 sm:p-2.5 transition-all duration-200 cursor-pointer overflow-hidden border min-w-0 flex flex-col justify-between',
            activeCardFilter === 'Checked In'
              ? 'active-golden-flare bg-gradient-to-b from-amber-50/80 via-emerald-50/20 to-white'
              : 'bg-emerald-50/40 hover:bg-emerald-50/70 border-emerald-200/80 shadow-2xs hover:shadow-xs hover:-translate-y-0.5'
          )}
        >
          <div className="flex items-center justify-between gap-1 w-full">
            <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-2xs group-hover:scale-105 transition-transform">
              <UserCheck className="w-3.5 h-3.5" />
            </div>
            {activeCardFilter === 'Checked In' ? (
              <span className="inline-flex items-center gap-1 text-[9px] sm:text-[10px] font-bold px-1.5 py-0.2 rounded-full bg-gradient-to-r from-amber-500 via-yellow-500 to-amber-500 text-white shadow-xs shrink-0 ring-1 ring-amber-300">
                <Sparkles className="w-2 h-2 text-white animate-pulse" />
                <span>نشط ✓</span>
              </span>
            ) : (
              <span className="text-[9px] sm:text-[10px] font-bold font-mono px-1.5 py-0.2 rounded bg-emerald-100/90 text-emerald-800 truncate">
                {Math.round((checkedInCount / (totalCount || 1)) * 100)}%
              </span>
            )}
          </div>
          {/* Number BEFORE Text on the SAME Line with slightly larger typography */}
          <div className="flex items-baseline gap-2 mt-2 min-w-0">
            <span className="text-xl sm:text-2xl lg:text-3xl font-black font-mono text-emerald-950 leading-none shrink-0">
              {checkedInCount}
            </span>
            <span className="text-xs sm:text-sm lg:text-[14px] font-extrabold text-emerald-900 truncate">
              تم الحضور (بالعيادة)
            </span>
          </div>
        </button>

        {/* KPI 3: In Waiting Room */}
        <button
          type="button"
          onClick={() => handleCardClick('Scheduled')}
          className={cn(
            'group relative text-right rounded-xl p-2 sm:p-2.5 transition-all duration-200 cursor-pointer overflow-hidden border min-w-0 flex flex-col justify-between',
            activeCardFilter === 'Scheduled'
              ? 'active-golden-flare bg-gradient-to-b from-amber-50/80 via-amber-50/20 to-white'
              : 'bg-amber-50/40 hover:bg-amber-50/70 border-amber-200/80 shadow-2xs hover:shadow-xs hover:-translate-y-0.5'
          )}
        >
          <div className="flex items-center justify-between gap-1 w-full">
            <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-amber-500 text-white flex items-center justify-center shrink-0 shadow-2xs group-hover:scale-105 transition-transform">
              <Clock className="w-3.5 h-3.5" />
            </div>
            {activeCardFilter === 'Scheduled' ? (
              <span className="inline-flex items-center gap-1 text-[9px] sm:text-[10px] font-bold px-1.5 py-0.2 rounded-full bg-gradient-to-r from-amber-500 via-yellow-500 to-amber-500 text-white shadow-xs shrink-0 ring-1 ring-amber-300">
                <Sparkles className="w-2 h-2 text-white animate-pulse" />
                <span>نشط ✓</span>
              </span>
            ) : (
              <span className="text-[9px] sm:text-[10px] font-bold font-mono px-1.5 py-0.2 rounded bg-amber-100/90 text-amber-800 truncate">
                {waitingCount} متبقي
              </span>
            )}
          </div>
          {/* Number BEFORE Text on the SAME Line with slightly larger typography */}
          <div className="flex items-baseline gap-2 mt-2 min-w-0">
            <span className="text-xl sm:text-2xl lg:text-3xl font-black font-mono text-amber-950 leading-none shrink-0">
              {waitingCount}
            </span>
            <span className="text-xs sm:text-sm lg:text-[14px] font-extrabold text-amber-900 truncate">
              في الانتظار
            </span>
          </div>
        </button>

        {/* KPI 4: Consultations Completed */}
        <button
          type="button"
          onClick={() => handleCardClick('Closed')}
          className={cn(
            'group relative text-right rounded-xl p-2 sm:p-2.5 transition-all duration-200 cursor-pointer overflow-hidden border min-w-0 flex flex-col justify-between',
            activeCardFilter === 'Closed'
              ? 'active-golden-flare bg-gradient-to-b from-amber-50/80 via-blue-50/20 to-white'
              : 'bg-blue-50/40 hover:bg-blue-50/70 border-blue-200/80 shadow-2xs hover:shadow-xs hover:-translate-y-0.5'
          )}
        >
          <div className="flex items-center justify-between gap-1 w-full">
            <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-2xs group-hover:scale-105 transition-transform">
              <CheckCircle2 className="w-3.5 h-3.5" />
            </div>
            {activeCardFilter === 'Closed' ? (
              <span className="inline-flex items-center gap-1 text-[9px] sm:text-[10px] font-bold px-1.5 py-0.2 rounded-full bg-gradient-to-r from-amber-500 via-yellow-500 to-amber-500 text-white shadow-xs shrink-0 ring-1 ring-amber-300">
                <Sparkles className="w-2 h-2 text-white animate-pulse" />
                <span>نشط ✓</span>
              </span>
            ) : (
              <span className="text-[9px] sm:text-[10px] font-bold font-mono px-1.5 py-0.2 rounded bg-blue-100/90 text-blue-800 truncate">
                {Math.round((completedCount / (totalCount || 1)) * 100)}%
              </span>
            )}
          </div>
          {/* Number BEFORE Text on the SAME Line with slightly larger typography */}
          <div className="flex items-baseline gap-2 mt-2 min-w-0">
            <span className="text-xl sm:text-2xl lg:text-3xl font-black font-mono text-blue-950 leading-none shrink-0">
              {completedCount}
            </span>
            <span className="text-xs sm:text-sm lg:text-[14px] font-extrabold text-blue-900 truncate">
              الكشوفات المكتملة
            </span>
          </div>
        </button>

        {/* KPI 5: No-Show / Absent */}
        <button
          type="button"
          onClick={() => handleCardClick('No-Show')}
          className={cn(
            'group relative text-right rounded-xl p-2 sm:p-2.5 transition-all duration-200 cursor-pointer overflow-hidden border min-w-0 flex flex-col justify-between',
            activeCardFilter === 'No-Show'
              ? 'active-golden-flare bg-gradient-to-b from-amber-50/80 via-rose-50/20 to-white'
              : 'bg-rose-50/40 hover:bg-rose-50/70 border-rose-200/80 shadow-2xs hover:shadow-xs hover:-translate-y-0.5'
          )}
        >
          <div className="flex items-center justify-between gap-1 w-full">
            <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-rose-500 text-white flex items-center justify-center shrink-0 shadow-2xs group-hover:scale-105 transition-transform">
              <UserX className="w-3.5 h-3.5" />
            </div>
            {activeCardFilter === 'No-Show' ? (
              <span className="inline-flex items-center gap-1 text-[9px] sm:text-[10px] font-bold px-1.5 py-0.2 rounded-full bg-gradient-to-r from-amber-500 via-yellow-500 to-amber-500 text-white shadow-xs shrink-0 ring-1 ring-amber-300">
                <Sparkles className="w-2 h-2 text-white animate-pulse" />
                <span>نشط ✓</span>
              </span>
            ) : (
              <span className="text-[9px] sm:text-[10px] font-bold font-mono px-1.5 py-0.2 rounded bg-rose-100/90 text-rose-800 truncate">
                {noShowCount} حالة
              </span>
            )}
          </div>
          {/* Number BEFORE Text on the SAME Line with slightly larger typography */}
          <div className="flex items-baseline gap-2 mt-2 min-w-0">
            <span className="text-xl sm:text-2xl lg:text-3xl font-black font-mono text-rose-950 leading-none shrink-0">
              {noShowCount}
            </span>
            <span className="text-xs sm:text-sm lg:text-[14px] font-extrabold text-rose-900 truncate">
              غياب / لم يحضر
            </span>
          </div>
        </button>
      </div>

      {/* ── Modern Reception Command & Filter Toolbar ── */}
      <Card className="bg-white border-slate-200/90 shadow-xs overflow-visible relative z-20">
        <CardContent className="p-4 sm:p-5 space-y-3.5">
          {/* Row 1: Search, Doctor Select, Date Presets, Stepper, Date Picker, Refresh & Action */}
          <div className="relative z-30 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
            {/* Search & Doctor Inputs */}
            <div className="relative z-30 flex flex-1 flex-col sm:flex-row items-stretch sm:items-center gap-2.5 min-w-0">
              {/* Search Field with Recent 5 Patients on Click */}
              <div className="relative z-30 flex-1 min-w-[220px]">
                <PatientSearchCombobox
                  selectedPatient={selectedDirPatient}
                  onSelect={(p) => {
                    setSelectedDirPatient(p);
                    setSearchQuery(p?.patientName || '');
                  }}
                  onQueryChange={(q) => {
                    setSearchQuery(q);
                    if (!q) setSelectedDirPatient(null);
                  }}
                  onClear={() => {
                    setSelectedDirPatient(null);
                    setSearchQuery('');
                  }}
                  hideLabel
                  size="sm"
                  placeholder="ابحث باسم المريض، كود PAT، أو رقم الهاتف..."
                  showSelectedBadge={false}
                  allowCreate={false}
                  includeDisabled={true}
                />
              </div>

              {/* Doctor Dropdown */}
              <div className="relative shrink-0 sm:w-52">
                <Stethoscope className="w-4 h-4 text-emerald-600 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <select
                  value={selectedDoctor}
                  onChange={(e) => setSelectedDoctor(e.target.value)}
                  className="w-full h-10 pr-9 pl-3 rounded-xl border border-slate-200 bg-slate-50/90 hover:bg-white focus:bg-white text-xs font-semibold text-slate-800 focus:outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20 transition-all cursor-pointer leading-normal"
                >
                  <option value="all">جميع الأطباء والمستشارين</option>
                  {(defaults.activePractitioners || [])
                    .filter((doc) => doc.active !== false)
                    .map((doc) => (
                      <option key={doc.id} value={doc.id}>
                        {doc.name}
                      </option>
                    ))}
                </select>
              </div>
            </div>

            {/* Date Navigator & Actions */}
            <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap justify-between sm:justify-end">
              {/* Date Presets Segmented Pills */}
              <div className="flex items-center bg-slate-100/90 p-1 rounded-xl border border-slate-200/70 shadow-2xs">
                <button
                  type="button"
                  onClick={() => handleDatePreset('today')}
                  className={cn(
                    'px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer',
                    datePreset === 'today'
                      ? 'bg-white text-emerald-900 shadow-2xs ring-1 ring-slate-200/50'
                      : 'text-slate-600 hover:text-slate-900'
                  )}
                >
                  اليوم
                </button>
                <button
                  type="button"
                  onClick={() => handleDatePreset('tomorrow')}
                  className={cn(
                    'px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer',
                    datePreset === 'tomorrow'
                      ? 'bg-white text-emerald-900 shadow-2xs ring-1 ring-slate-200/50'
                      : 'text-slate-600 hover:text-slate-900'
                  )}
                >
                  غداً
                </button>
                <button
                  type="button"
                  onClick={() => handleDatePreset('week')}
                  className={cn(
                    'px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer',
                    datePreset === 'week'
                      ? 'bg-white text-emerald-900 shadow-2xs ring-1 ring-slate-200/50'
                      : 'text-slate-600 hover:text-slate-900'
                  )}
                >
                  الأسبوع
                </button>
                <button
                  type="button"
                  onClick={() => handleDatePreset('all')}
                  className={cn(
                    'px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer',
                    datePreset === 'all'
                      ? 'bg-white text-emerald-900 shadow-2xs ring-1 ring-slate-200/50'
                      : 'text-slate-600 hover:text-slate-900'
                  )}
                >
                  الكل
                </button>
              </div>

              {/* Day Stepper & Custom Date Input */}
              <div className="flex items-center gap-0.5 bg-slate-50 border border-slate-200 rounded-xl p-0.5">
                <button
                  type="button"
                  onClick={() => handleStepDate(1)}
                  className="w-8 h-9 rounded-lg hover:bg-white flex items-center justify-center text-slate-600 hover:text-slate-900 transition-colors cursor-pointer"
                  title="اليوم التالي (+1)"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>

                <div className="relative flex items-center px-1">
                  <DateInput
                    value={customDate}
                    onChange={handleCustomDateChange}
                    className="h-8 w-[130px] bg-white border border-slate-200 text-xs font-mono font-bold text-slate-800 rounded-lg pr-7 shadow-2xs"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => handleStepDate(-1)}
                  className="w-8 h-9 rounded-lg hover:bg-white flex items-center justify-center text-slate-600 hover:text-slate-900 transition-colors cursor-pointer"
                  title="اليوم السابق (-1)"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
              </div>

              {/* Refresh Button */}
              <Button
                variant="outline"
                size="sm"
                onClick={() => fetchFilteredAppointments(customDate, datePreset)}
                disabled={isPending}
                className="h-10 px-3 rounded-xl border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold gap-1.5 shadow-2xs cursor-pointer shrink-0"
                title="تحديث البيانات"
              >
                <RefreshCw className={cn('w-4 h-4 text-emerald-600', isPending && 'animate-spin')} />
                <span className="hidden xl:inline text-xs">تحديث</span>
              </Button>
            </div>
          </div>

          {/* Row 2: Status Filter Chips & Active Filters Summary */}
          <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-slate-100">
            {/* Quick Status Filter Chips */}
            <div className="flex items-center gap-1.5 flex-wrap text-xs">
              <span className="text-slate-500 font-bold text-xs ms-1 flex items-center gap-1">
                <Filter className="w-3.5 h-3.5 text-slate-400" />
                <span>الحالة:</span>
              </span>
              {(
                [
                  { key: 'all', label: 'الكل', count: totalCount },
                  { key: 'Scheduled', label: 'في الانتظار', count: waitingCount },
                  { key: 'Checked In', label: 'تم الحضور', count: checkedInCount },
                  { key: 'Closed', label: 'مكتمل', count: completedCount },
                  { key: 'No-Show', label: 'لم يحضر', count: noShowCount },
                  { key: 'Cancelled', label: 'ملغي', count: cancelledCount },
                  { key: 'Rescheduled', label: copy.directoryStatus.rescheduled, count: rescheduledCount },
                ] as const
              ).map((tab) => {
                const isSelected = statusFilter === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => applyStatusFilter(tab.key)}
                    className={cn(
                      'flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer',
                      isSelected
                        ? 'bg-slate-900 text-white shadow-xs font-bold border border-amber-400/80 ring-1 ring-amber-400/50'
                        : 'bg-slate-100/80 text-slate-600 hover:bg-slate-200/70 hover:text-slate-900'
                    )}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={cn(
                        'px-1.5 py-0.2 rounded text-[10px] font-mono',
                        isSelected ? 'bg-amber-400/20 text-amber-300 font-bold border border-amber-400/40' : 'bg-slate-200/80 text-slate-600'
                      )}
                    >
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Active Filters Clear Button & Live Count */}
            <div className="flex items-center gap-2 self-end sm:self-auto">
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100/80 border border-rose-200/60 transition-colors cursor-pointer"
                  title="إلغاء جميع الفلاتر والبحث"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>إعادة ضبط</span>
                </button>
              )}

              <span className="text-xs font-mono font-semibold text-slate-500 bg-slate-50 px-2.5 py-1 rounded-lg border border-slate-200/60">
                {filteredAppointments.length} من {totalCount}
              </span>
            </div>
          </div>

          {/* Row 3: Financial Payment & Confirmation Filter Tabs */}
          <div className="flex items-center gap-x-5 gap-y-2 flex-wrap text-xs pt-2.5 border-t border-slate-100/80">
            {/* Financial Payment Filter */}
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-slate-500 font-bold text-xs ms-1 flex items-center gap-1">
                <Coins className="w-3.5 h-3.5 text-emerald-600" />
                <span>حالة السداد:</span>
              </span>
              {(
                [
                  { key: 'all', label: 'الكل' },
                  { key: 'Paid', label: 'مسدد بالكامل' },
                  { key: 'Under Review', label: 'إثباتات دفع مرفقة 💳' },
                  { key: 'Unpaid', label: 'مستحق السداد' },
                  { key: 'Partially Paid', label: 'سداد جزئي' },
                  { key: 'Insurance', label: 'تأمين طبي' },
                  { key: 'Free', label: 'مجاني' },
                ] as const
              ).map((tab) => {
                const isSelected = paymentFilter === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setPaymentFilter(tab.key)}
                    className={cn(
                      'px-2.5 py-1 rounded-lg text-xs font-medium transition-all cursor-pointer',
                      isSelected
                        ? 'bg-emerald-700 text-white font-bold shadow-2xs'
                        : 'bg-slate-100/70 text-slate-600 hover:bg-slate-200/70'
                    )}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <div className="hidden lg:block h-4 w-px bg-slate-200" aria-hidden="true" />

            {/* Confirmation Status Filter */}
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-slate-500 font-bold text-xs ms-1 flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                <span>{copy.directoryConfirmation.filterLabel}</span>
              </span>
              {(
                [
                  { key: 'all', label: copy.directoryConfirmation.filterAll },
                  { key: 'Confirmed', label: copy.directoryConfirmation.filterConfirmed },
                  { key: 'Unconfirmed', label: copy.directoryConfirmation.filterPending },
                ] as const
              ).map((tab) => {
                const isSelected = confirmationFilter === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setConfirmationFilter(tab.key)}
                    className={cn(
                      'px-2.5 py-1 rounded-lg text-xs font-medium transition-all cursor-pointer',
                      isSelected
                        ? 'bg-emerald-700 text-white font-bold shadow-2xs'
                        : 'bg-slate-100/70 text-slate-600 hover:bg-slate-200/70'
                    )}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* ── Appointments Table / View ── */}
      <Card className="bg-white border-slate-200/90 shadow-xs overflow-hidden">
        <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 p-6 sm:p-7 pb-5 sm:pb-6">
          <div>
            <CardTitle className="text-lg font-bold text-slate-900 flex items-center gap-2.5 leading-snug">
              <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 border border-emerald-100/80 flex items-center justify-center shrink-0">
                <CalendarDays className="w-4.5 h-4.5" />
              </div>
              <span>سجل المواعيد والحجوزات</span>
            </CardTitle>
          </div>
          <Badge variant="outline" className="text-xs px-3.5 py-1.5 font-mono font-bold bg-slate-50 text-slate-700 border-slate-200/90 shadow-2xs self-start sm:self-auto">
            {filteredAppointments.length} من {totalCount} موعد
          </Badge>
        </CardHeader>

        <CardContent className="p-0">
          {filteredAppointments.length === 0 ? (
            <div className="text-center py-20 px-6 max-w-lg mx-auto flex flex-col items-center justify-center">
              <div className="w-20 h-20 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto border border-emerald-100/80 shadow-xs mb-5">
                <CalendarDays className="w-9 h-9" />
              </div>
              <div className="space-y-2 mb-6 text-center">
                <h3 className="text-lg font-bold text-slate-900 leading-snug">
                  لا توجد مواعيد مطابقة لهذا البحث أو الفلتر
                </h3>
                <p className="text-sm text-slate-500 leading-relaxed max-w-md mx-auto">
                  جرب تغيير التاريخ أو إزالة الفلاتر النشطة، أو قم بتسجيل موعد جديد للعيادة.
                </p>
              </div>
              {onBookNewClick && (
                <Button
                  variant="default"
                  size="default"
                  onClick={onBookNewClick}
                  className="h-11 px-6 font-bold text-sm gap-2 shadow-xs rounded-xl transition-all"
                >
                  <Plus className="w-4 h-4" />
                  <span>تسجيل حجز جديد الآن</span>
                </Button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table className="border-0 shadow-none rounded-none">
                <TableHeader className="bg-slate-50/90 border-b border-slate-200/80">
                  <TableRow className="border-0">
                    <TableHead className="py-4 pr-6 text-xs font-bold text-slate-700 tracking-normal leading-normal">الدور</TableHead>
                    <TableHead className="py-4 px-4 text-xs font-bold text-slate-700 tracking-normal leading-normal">بيانات المريض</TableHead>
                    <TableHead className="py-4 px-4 text-xs font-bold text-slate-700 tracking-normal leading-normal">التوقيت والتاريخ</TableHead>
                    <TableHead className="py-4 px-4 text-xs font-bold text-slate-700 tracking-normal leading-normal">الطبيب المعالج</TableHead>
                    <TableHead className="py-4 px-4 text-xs font-bold text-slate-700 tracking-normal leading-normal">نوع الخدمة والرسوم</TableHead>
                    <TableHead className="py-4 px-4 text-xs font-bold text-slate-700 tracking-normal leading-normal">الحالة</TableHead>
                    <TableHead className="py-4 px-4 text-xs font-bold text-slate-700 tracking-normal leading-normal">{copy.directoryConfirmation.columnHeader}</TableHead>
                    <TableHead className="py-4 px-4 text-xs font-bold text-slate-700 tracking-normal leading-normal">ملاحظات</TableHead>
                    <TableHead className="py-4 pl-6 text-left text-xs font-bold text-slate-700 tracking-normal leading-normal">الإجراء</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody className="divide-y divide-slate-200/70">
                  {filteredAppointments.map((appt) => {
                    const isCheckedIn = appt.status === 'Checked In';
                    const isInExamination = appt.status === 'In Examination';
                    const isClosed = appt.status === 'Closed';
                    const isNoShow = appt.status === 'No-Show';
                    const isCancelled = appt.status === 'Cancelled';
                    const isUnconfirmedActive =
                      appt.confirmationStatus === 'Unconfirmed' &&
                      !isCheckedIn &&
                      !isInExamination &&
                      !isClosed &&
                      !isNoShow &&
                      !isCancelled;

                    return (
                      <TableRow
                        key={appt.id}
                        onClick={(event) => {
                          if (!appt.patientId || shouldIgnoreRowClick(event)) return;
                          setQuickCardTarget({ patientId: appt.patientId, appointmentId: appt.id });
                        }}
                        className={cn(
                          'transition-colors',
                          appt.patientId && 'cursor-pointer',
                          !isClosed && 'hover:bg-slate-50/80',
                          isInExamination && 'bg-blue-50/30',
                          isCheckedIn && 'bg-amber-50/20',
                          isClosed && 'bg-slate-200/55 hover:bg-slate-200/80 text-slate-600',
                          isUnconfirmedActive && 'bg-amber-50/20'
                        )}
                      >
                        {/* Queue Token */}
                        <TableCell className="py-4.5 pr-6">
                          {appt.queueSequence ? (
                            <span
                              className={cn(
                                'inline-flex items-center justify-center w-8 h-8 rounded-xl font-mono font-bold text-xs border shadow-2xs',
                                isClosed
                                  ? 'bg-slate-200 text-slate-600 border-slate-300'
                                  : 'bg-emerald-100 text-emerald-900 border-emerald-300'
                              )}
                            >
                              #{appt.queueSequence}
                            </span>
                          ) : (
                            <span className="inline-flex items-center justify-center w-8 h-8 rounded-xl font-mono text-xs text-slate-400 bg-slate-100 border border-slate-200">
                              —
                            </span>
                          )}
                        </TableCell>

                        {/* Patient Details (US4 Parity: Avatar thumbnail, Phone, Visit Subtype) */}
                        <TableCell className="py-4.5 px-4 font-medium">
                          <div className="flex items-center gap-3">
                            {appt.patientImageUrl ? (
                              /* eslint-disable-next-line @next/next/no-img-element */
                              <img
                                src={appt.patientImageUrl}
                                alt={appt.patientName}
                                className={cn(
                                  'w-9 h-9 rounded-full object-cover border border-slate-200 shrink-0',
                                  isClosed && 'opacity-75 grayscale-[30%]'
                                )}
                              />
                            ) : (
                              <div
                                className={cn(
                                  'w-9 h-9 rounded-full border flex items-center justify-center font-bold text-xs shrink-0',
                                  isClosed
                                    ? 'bg-slate-200 text-slate-600 border-slate-300'
                                    : 'bg-emerald-100 text-emerald-800 border-emerald-200/80'
                                )}
                              >
                                {appt.patientName ? appt.patientName.charAt(0) : <User className={cn('w-4 h-4', isClosed ? 'text-slate-500' : 'text-emerald-700')} />}
                              </div>
                            )}
                            <div>
                              <div>
                                <AppointmentPatientTrigger
                                  patientId={appt.patientId}
                                  patientName={appt.patientName}
                                  appointmentId={appt.id}
                                  patientPhone={appt.patientPhone}
                                  patientEmail={appt.patientEmail}
                                  className={cn(
                                    'font-bold text-sm leading-snug',
                                    isClosed ? 'text-slate-600' : 'text-slate-900'
                                  )}
                                />
                              </div>
                              <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                                <span className="text-xs text-slate-500 font-mono leading-normal">{appt.patientId}</span>
                                {appt.patientPhone && (
                                  <span className="flex items-center gap-1 text-[11px] font-mono text-slate-600 bg-slate-100 px-1.5 py-0.2 rounded border border-slate-200/60" dir="ltr">
                                    <Phone className="w-2.5 h-2.5 text-slate-400" />
                                    <span>{appt.patientPhone}</span>
                                  </span>
                                )}
                              </div>
                              {appt.visitSubtype && (
                                <span
                                  className={cn(
                                    'inline-block mt-1 text-[10px] font-semibold px-2 py-0.2 rounded border',
                                    isClosed
                                      ? 'border-slate-300 bg-slate-100 text-slate-600'
                                      : 'border-emerald-300 bg-emerald-50 text-emerald-800'
                                  )}
                                >
                                  {appt.visitSubtype}
                                </span>
                              )}
                            </div>
                          </div>
                        </TableCell>

                        {/* Appointment Time & Date (US4 Parity: Scheduled, Delay adjusted, Updated Slot) */}
                        <TableCell className="py-4.5 px-4">
                          <div
                            className={cn(
                              'flex items-center gap-1.5 font-mono font-bold text-base leading-normal',
                              isClosed ? 'text-slate-500' : 'text-emerald-800'
                            )}
                          >
                            <Clock className={cn('w-4 h-4 shrink-0', isClosed ? 'text-slate-400' : 'text-emerald-600')} />
                            <span>{formatTime12h(appt.appointmentTime, { locale: 'ar', fallback: '--:--' })}</span>
                          </div>
                          <div className="text-sm font-semibold text-slate-600 font-mono mt-0.5 leading-normal">
                            {formatDateDDMMYYYY(appt.appointmentDate)}
                          </div>
                        </TableCell>

                        {/* Doctor */}
                        <TableCell className="py-4.5 px-4 text-xs">
                          <div className="font-semibold text-slate-800 flex items-center gap-2 leading-snug">
                            <Stethoscope className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span>{appt.practitionerName}</span>
                          </div>
                        </TableCell>

                        {/* Service & Fee */}
                        <TableCell className="py-4.5 px-4">
                          <div className="leading-snug">
                            <ServiceBadge
                              serviceCode={appt.billingItem}
                              fallbackType={appt.appointmentType}
                            />
                          </div>
                          <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                            <AppointmentPaymentStatusBadge
                              status={appt.paymentStatus}
                              locale="ar"
                              variant="compact"
                              labelOverride={
                                appt.paymentStatus === 'Partially Paid'
                                  ? `جزئي (${appt.paidAmount || 0} ج.م)`
                                  : appt.paymentStatus === 'Under Review'
                                  ? 'إثبات دفع مرفق 💳'
                                  : undefined
                              }
                              onClick={() => {
                                if (appt.paymentStatus === 'Under Review') {
                                  handleOpenProofReview(appt.id);
                                } else {
                                  setPayingAppointment(appt);
                                }
                              }}
                              className="text-[10px] px-2 py-0.5"
                              title={appt.paymentStatus === 'Under Review' ? 'انقر لمراجعة إثبات التحويل المرفق' : 'اضغط لتفاصيل وسداد الرسوم'}
                            />
                            {(appt.netAmount ?? appt.grossFee) !== undefined && (
                              <AppointmentFeeDisplay
                                grossFee={appt.grossFee}
                                discountAmount={appt.discountAmount}
                                netAmount={appt.netAmount}
                                paidAmount={appt.paidAmount}
                                paymentStatus={appt.paymentStatus}
                                locale="ar"
                                size="xs"
                                showCurrencyOnGross={false}
                                netClassName="text-slate-700"
                              />
                            )}
                            {appt.paymentStatus === 'Under Review' ? (
                              <button
                                type="button"
                                onClick={() => handleOpenProofReview(appt.id)}
                                disabled={proofLoadingApptId === appt.id}
                                className="p-1 rounded-md text-purple-700 bg-purple-50 hover:bg-purple-100 border border-purple-200 transition-colors cursor-pointer disabled:opacity-50"
                                title="مراجعة إثبات التحويل"
                                aria-label={`مراجعة إثبات التحويل للمريض ${appt.patientName}`}
                              >
                                {proofLoadingApptId === appt.id ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <CreditCard className="w-3.5 h-3.5" />
                                )}
                              </button>
                            ) : appt.paymentStatus !== 'Paid' && appt.paymentStatus !== 'Free' ? (
                              <button
                                type="button"
                                onClick={() => setPayingAppointment(appt)}
                                className="p-1 rounded-md text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 transition-colors cursor-pointer"
                                title="تحصيل الرسوم الآن"
                                aria-label={`تحصيل رسوم الموعد للمريض ${appt.patientName}`}
                              >
                                <Coins className="w-3.5 h-3.5" />
                              </button>
                            ) : null}
                          </div>
                        </TableCell>

                        {/* Status Badge */}
                        <TableCell className="py-4.5 px-4">
                          <AppointmentStatusBadge status={appt.status} />
                        </TableCell>

                        {/* Pre-Arrival Confirmation Status & Interactive Actions (US2) */}
                        <TableCell className="py-4.5 px-4 text-center">
                          <DropdownMenu dir="rtl">
                            <DropdownMenuTrigger asChild>
                              <button
                                type="button"
                                className={cn(
                                  'w-8 h-8 rounded-full border flex items-center justify-center transition-all cursor-pointer shadow-2xs focus:outline-none focus:ring-2',
                                  appt.confirmationStatus === 'Confirmed'
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-300 hover:bg-emerald-100 focus:ring-emerald-500/20'
                                    : 'bg-amber-50 text-amber-700 border-amber-300 hover:bg-amber-100 focus:ring-amber-500/20'
                                )}
                                title={
                                  appt.confirmationStatus === 'Confirmed'
                                    ? copy.directoryConfirmation.confirmedTooltip
                                    : copy.directoryConfirmation.pendingTooltip
                                }
                                aria-label={
                                  appt.confirmationStatus === 'Confirmed'
                                    ? copy.directoryConfirmation.confirmedTooltip
                                    : copy.directoryConfirmation.pendingTooltip
                                }
                              >
                                {appt.confirmationStatus === 'Confirmed' ? (
                                  <Check className="w-4 h-4 text-emerald-700" />
                                ) : (
                                  <Clock className="w-4 h-4 text-amber-700" />
                                )}
                              </button>
                            </DropdownMenuTrigger>

                            <DropdownMenuContent align="end" className="w-56 text-right">
                              <DropdownMenuLabel>
                                {copy.directoryConfirmation.popoverTitle}
                              </DropdownMenuLabel>
                              <DropdownMenuSeparator />

                              {appt.confirmationStatus !== 'Confirmed' ? (
                                <DropdownMenuItem
                                  onClick={() => handleConfirmAppointment(appt.id)}
                                  className="text-emerald-800 font-semibold gap-2 cursor-pointer focus:bg-emerald-50"
                                >
                                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                                  <span>{copy.directoryConfirmation.confirmActionBtn}</span>
                                </DropdownMenuItem>
                              ) : (
                                <DropdownMenuItem
                                  onClick={() => handleUnconfirmAppointment(appt.id)}
                                  className="text-amber-800 font-semibold gap-2 cursor-pointer focus:bg-amber-50"
                                >
                                  <RotateCcw className="w-4 h-4 text-amber-600" />
                                  <span>{copy.directoryConfirmation.unconfirmActionBtn}</span>
                                </DropdownMenuItem>
                              )}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>

                        {/* Notes */}
                        <TableCell className="py-4.5 px-4 text-slate-500 text-xs leading-relaxed max-w-[170px] truncate">
                          {appt.notes || '—'}
                        </TableCell>

                        {/* Quick Action Button */}
                        <TableCell className="py-4.5 pl-6 text-left">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {isNoShow ? (
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                disabled={lateArrivalPendingId === appt.id}
                                onClick={() => handleLateArrivalCheckIn(appt.id)}
                                title={copy.lifecycleActions.lateArrivalTitle}
                                className="h-9 px-3 rounded-xl text-xs font-bold text-amber-900 border-amber-300 bg-amber-50 hover:bg-amber-100 gap-1.5 cursor-pointer shadow-2xs"
                              >
                                {lateArrivalPendingId === appt.id ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <UserCheck className="w-3.5 h-3.5 text-amber-700" />
                                )}
                                <span>{copy.lifecycleActions.lateArrivalBtn}</span>
                              </Button>
                            ) : (
                              <AppointmentStatusBtn
                                appointmentId={appt.id}
                                currentStatus={appt.status}
                                showStatusBadge={false}
                                onStatusChange={(newStatus) => {
                                  setAppointments((prev) =>
                                    prev.map((a) => (a.id === appt.id ? { ...a, status: newStatus } : a))
                                  );
                                }}
                                onError={(err) => setStatusErrorNotice(err)}
                              />
                            )}
                            <AppointmentDataDropdown
                              appointmentId={appt.id}
                              patientId={appt.patientId}
                              patientName={appt.patientName}
                              appointmentDate={appt.appointmentDate}
                              doctorName={appt.practitionerName}
                              hasVitals={appt.hasVitals}
                              assessmentSummary={appt.assessmentSummary}
                              workflowSummary={appt.workflowSummary}
                              onOpenVitals={() =>
                                setActiveVitalsTarget({
                                  appointmentId: appt.id,
                                  patientId: appt.patientId,
                                  patientName: appt.patientName,
                                  appointmentDate: appt.appointmentDate,
                                  doctorName: appt.practitionerName,
                                })
                              }
                              onOpenInBody={() =>
                                setActiveInBodyTarget({
                                  patientId: appt.patientId,
                                  appointmentId: appt.id,
                                })
                              }
                              onOpenAssessments={() => setActiveAssessmentsApptId(appt.id)}
                              onOpenWorkflows={() =>
                                setActiveWorkflowsTarget({
                                  appointmentId: appt.id,
                                  patientId: appt.patientId,
                                  patientName: appt.patientName,
                                })
                              }
                              locale="ar"
                            />
                            <AppointmentLifecycleMenu
                              subject={{
                                status: appt.status,
                                clinicalStatus: appt.clinicalStatus,
                                practitionerId: appt.practitionerId,
                                paymentStatus: appt.paymentStatus,
                                paidAmount: appt.paidAmount,
                                refSalesInvoice: appt.refSalesInvoice,
                                hasVitals: appt.hasVitals,
                                completedAssessmentsCount: appt.assessmentSummary?.completedCount ?? 0,
                              }}
                              permissions={lifecyclePermissions}
                              onReschedule={() => setRescheduleTarget(appt)}
                              onCancel={() => setCancelTarget(appt)}
                              onDelete={() => setDeleteTarget(appt)}
                              locale="ar"
                            />
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Payment Success Toast / Banner */}
      {paymentSuccessNotice && (
        <div className="fixed bottom-5 left-5 z-50 rounded-xl bg-emerald-600 text-white p-3.5 shadow-lg flex items-center gap-2 text-xs font-bold animate-in fade-in slide-in-from-bottom-3">
          <CheckCircle2 className="w-4 h-4 text-white shrink-0" />
          <span>{paymentSuccessNotice}</span>
        </div>
      )}

      {/* Confirmation Success Toast / Banner */}
      {confirmationNotice && (
        <div className="fixed bottom-5 left-5 z-50 rounded-xl bg-emerald-600 text-white p-3.5 shadow-lg flex items-center gap-2 text-xs font-bold animate-in fade-in slide-in-from-bottom-3">
          <CheckCircle2 className="w-4 h-4 text-white shrink-0" />
          <span className="flex-1">{confirmationNotice}</span>
          <button
            type="button"
            onClick={() => setConfirmationNotice(null)}
            className="hover:opacity-80 cursor-pointer p-0.5 text-white/90 ms-2"
            title="إغلاق"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Status Error Toast / Banner (Rule §1: Fail Loud) */}
      {statusErrorNotice && (
        <div className="fixed bottom-5 left-5 z-50 rounded-xl bg-rose-600 text-white p-3.5 shadow-lg flex items-center gap-2.5 text-xs font-bold animate-in fade-in slide-in-from-bottom-3 max-w-md">
          <AlertCircle className="w-4 h-4 text-white shrink-0" />
          <span className="flex-1">{statusErrorNotice}</span>
          <button
            type="button"
            onClick={() => setStatusErrorNotice(null)}
            className="hover:opacity-80 cursor-pointer p-0.5 text-white/90"
            title="إغلاق"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* In-Place Payment Collection Modal */}
      <Dialog.Root open={!!payingAppointment} onOpenChange={(open) => !open && setPayingAppointment(null)}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs transition-all duration-200 animate-in fade-in" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-full max-w-xl -translate-x-1/2 -translate-y-1/2 bg-white rounded-3xl shadow-2xl border border-slate-200/90 overflow-hidden focus:outline-none max-h-[92vh] flex flex-col animate-in fade-in-0 zoom-in-95 duration-200">
            {payingAppointment && (() => {
              const docCust = payingAppointment.practitionerId
                ? resolveDoctorCustomization(
                    defaults.practitionerCustomizations,
                    payingAppointment.practitionerId,
                    defaults.activePractitioners
                  )
                : undefined;
              const docOverrideRate = payingAppointment.billingItem && docCust?.service_overrides
                ? docCust.service_overrides[payingAppointment.billingItem]?.custom_rate_egp
                : undefined;

              const resolvedAmounts = resolvePersistedAppointmentAmounts({
                custom_fee_gross: payingAppointment.grossFee,
                custom_discount_amount: payingAppointment.discountAmount,
                custom_net_amount: payingAppointment.netAmount,
                custom_payment_status: payingAppointment.paymentStatus,
                fallbackGrossFee: docOverrideRate ?? defaults.consultationFees.initialEGP,
              });
              const effectiveGross =
                resolvedAmounts.grossFee ?? docOverrideRate ?? defaults.consultationFees.initialEGP;
              const effectiveDiscount = resolvedAmounts.discountAmount ?? 0;
              const effectiveNet =
                resolvedAmounts.netAmount ?? Math.max(0, effectiveGross - effectiveDiscount);

              return (
                <FinancialPaymentControl
                  key={payingAppointment.id}
                  mode="collection"
                  serviceFeeGross={effectiveGross}
                  initialSnapshot={{
                    serviceFeeGross: effectiveGross,
                    discountType: effectiveDiscount > 0 ? 'fixed' : 'none',
                    discountValue: effectiveDiscount,
                    discountAmount: effectiveDiscount,
                    netAmount: effectiveNet,
                    paidAmount: payingAppointment.paidAmount ?? 0,
                    paymentStatus: payingAppointment.paymentStatus,
                    paymentMode: payingAppointment.paymentMode,
                  }}
                  appointmentId={payingAppointment.id}
                  patientId={payingAppointment.patientId}
                  patientName={payingAppointment.patientName}
                  serviceName={resolveServicePresentation(payingAppointment.billingItem, payingAppointment.appointmentType).name}
                  practitionerName={payingAppointment.practitionerName}
                  onCancel={() => setPayingAppointment(null)}
                  onPaymentSuccess={(receipt) => {
                    setAppointments((prev) =>
                      applyDirectoryPaymentReceipt(prev, payingAppointment.id, receipt)
                    );
                    const pName = payingAppointment.patientName;
                    setPayingAppointment(null);
                    setPaymentSuccessNotice(`تم تسجيل تحصيل ${receipt.paidAmount} ج.م بنجاح للمريض ${pName}`);
                    setTimeout(() => setPaymentSuccessNotice(null), 5000);
                  }}
                />
              );
            })()}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      {activeAssessmentsApptId && (
        <AppointmentAssessmentsModal
          appointmentId={activeAssessmentsApptId}
          isOpen={Boolean(activeAssessmentsApptId)}
          onClose={() => setActiveAssessmentsApptId(null)}
          locale="ar"
          onSummaryUpdated={() => fetchFilteredAppointments(customDate, datePreset)}
        />
      )}

      {activeWorkflowsTarget && (
        <PatientWorkflowsModal
          target={activeWorkflowsTarget}
          isOpen={Boolean(activeWorkflowsTarget)}
          onClose={() => setActiveWorkflowsTarget(null)}
          locale="ar"
          onRetried={() => fetchFilteredAppointments(customDate, datePreset)}
        />
      )}

      {activeVitalsTarget && (
        <AppointmentVitalsModal
          target={activeVitalsTarget}
          isOpen={Boolean(activeVitalsTarget)}
          onClose={() => setActiveVitalsTarget(null)}
          locale="ar"
          onVitalsUpdated={() => fetchFilteredAppointments(customDate, datePreset)}
          onOpenInBody={() => {
            setVitalsReturnTarget(activeVitalsTarget);
            setActiveInBodyTarget({
              patientId: activeVitalsTarget.patientId,
              appointmentId: activeVitalsTarget.appointmentId,
            });
            setActiveVitalsTarget(null);
          }}
        />
      )}

      {/* Patient InBody Capture Modal */}
      {activeInBodyTarget && (
        <PatientInBodyCaptureModal
          patientId={activeInBodyTarget.patientId}
          appointmentId={activeInBodyTarget.appointmentId}
          isOpen={Boolean(activeInBodyTarget)}
          onClose={() => {
            setActiveInBodyTarget(null);
            setVitalsReturnTarget(null);
          }}
          onBack={
            vitalsReturnTarget
              ? () => {
                  const target = vitalsReturnTarget;
                  setActiveInBodyTarget(null);
                  setVitalsReturnTarget(null);
                  setActiveVitalsTarget(target);
                }
              : undefined
          }
          backLabel="رجوع لقياسات الموعد"
          onSuccess={() => {
            fetchFilteredAppointments(customDate, datePreset);
            if (vitalsReturnTarget) {
              const target = vitalsReturnTarget;
              setActiveInBodyTarget(null);
              setVitalsReturnTarget(null);
              setActiveVitalsTarget(target);
            }
          }}
          locale="ar"
        />
      )}

      {/* Lifecycle Action Dialogs (Reschedule / Cancel / Permanent Delete) */}
      <RescheduleAppointmentDialog
        appointment={rescheduleTarget}
        onClose={() => setRescheduleTarget(null)}
        onRescheduled={({ appointmentId, newDate }) => {
          setAppointments((prev) =>
            prev.map((a) => (a.id === appointmentId ? { ...a, status: 'Rescheduled' } : a))
          );
          setRescheduleTarget(null);
          setConfirmationNotice(copy.lifecycleActions.rescheduleDialog.successNotice(newDate));
          setTimeout(() => setConfirmationNotice(null), 5000);
          fetchFilteredAppointments(customDate, datePreset);
        }}
        locale="ar"
      />

      <CancelAppointmentDialog
        appointment={cancelTarget}
        onClose={() => setCancelTarget(null)}
        onCancelled={(appointmentId) => {
          setAppointments((prev) =>
            prev.map((a) =>
              a.id === appointmentId
                ? {
                    ...a,
                    status: 'Cancelled',
                    paymentStatus: a.paymentStatus === 'Under Review' ? 'Unpaid' : a.paymentStatus,
                  }
                : a
            )
          );
          setCancelTarget(null);
          setConfirmationNotice(copy.lifecycleActions.cancelDialog.successNotice);
          setTimeout(() => setConfirmationNotice(null), 5000);
        }}
        locale="ar"
      />

      <DeleteAppointmentDialog
        appointment={deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onDeleted={(appointmentId) => {
          setAppointments((prev) => prev.filter((a) => a.id !== appointmentId));
          setDeleteTarget(null);
          setConfirmationNotice(copy.lifecycleActions.deleteDialog.successNotice);
          setTimeout(() => setConfirmationNotice(null), 5000);
        }}
        locale="ar"
      />

      {/* Patient Quick Card Modal (opened on clicking appointment row in directory) */}
      <PatientQuickCardModal
        open={Boolean(quickCardTarget)}
        onOpenChange={(open) => !open && setQuickCardTarget(null)}
        patientId={quickCardTarget?.patientId || null}
        appointmentId={quickCardTarget?.appointmentId || null}
        onStatusUpdated={() => fetchFilteredAppointments(customDate, datePreset)}
      />

      {/* Payment Proof Review Dialog */}
      <PaymentProofReviewDialog
        isOpen={isReviewOpen}
        onClose={() => {
          setIsReviewOpen(false);
          setReviewProof(null);
        }}
        proof={reviewProof}
        onVerified={() => {
          if (reviewProof) {
            setAppointments((prev) =>
              prev.map((a) =>
                a.id === reviewProof.appointmentId
                  ? { ...a, paymentStatus: 'Paid', confirmationStatus: 'Confirmed' }
                  : a
              )
            );
            setPaymentSuccessNotice('تم اعتماد إثبات الدفع وتأكيد الحجز بنجاح.');
            setTimeout(() => setPaymentSuccessNotice(null), 5000);
          }
        }}
        onRejected={() => {
          if (reviewProof) {
            setAppointments((prev) =>
              prev.map((a) =>
                a.id === reviewProof.appointmentId
                  ? { ...a, paymentStatus: 'Unpaid' }
                  : a
              )
            );
            setPaymentSuccessNotice('تم رفض إثبات التحويل وتحديث حالة الموعد.');
            setTimeout(() => setPaymentSuccessNotice(null), 5000);
          }
        }}
      />
    </div>
  );
}
