'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Calendar as CalendarIcon,
  Clock,
  User,
  Stethoscope,
  Loader2,
  CalendarPlus,
  X,
  Sparkles,
  TrendingUp,
  CalendarCheck2,
  Filter,
  Phone,
  MessageSquare,
  Coins,
  FileText,
  UserCheck,
  CalendarDays,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { getPractitionerDayStatusAction } from '@/actions/appointments';
import {
  getAppointmentsListAction,
  updateAppointmentStatusAction,
  updateConfirmationStatusAction,
} from '@/actions/admin';
import { DayCapacityTooltip } from './DayCapacityTooltip';
import { APPOINTMENTS_COPY } from '@/copy/appointments';
import { formatTime12h } from '@/lib/formatters/time';
import { getClinicToday } from '@/lib/timezone';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { ServiceBadge } from '@/components/ui/service-badge';
import { PatientQuickCardModal } from './PatientQuickCardModal';
import { AppointmentFeeDisplay } from './appointments/AppointmentFeeDisplay';
import { AppointmentPaymentStatusBadge } from './appointments/AppointmentPaymentStatusBadge';
import { AppointmentPatientTrigger } from './appointments/AppointmentPatientTrigger';
import type { DayStatusMap } from '@/modules/appointments/domain/appointment.types';
import type { ClinicDefaults } from '@/modules/admin/clinic-settings.types';
import type { TodayAppointmentItem } from '@/modules/admin/appointment-desk';
import { buildWhatsAppUrl } from '@/lib/whatsapp/url-builder';

interface AppointmentsCalendarViewProps {
  defaults: ClinicDefaults;
  locale?: 'ar' | 'en';
  onStartVisit?: (appointmentId: string) => void;
  onBookNewClick?: (date?: string, practitionerId?: string) => void;
  /** Deep-link navigation to switch to Appointments Directory filtered to this date */
  onSwitchToDirectory?: (targetDate: string) => void;
}

type CalendarLegendFilter =
  | 'all'
  | 'available'
  | 'partially_reserved'
  | 'fully_reserved'
  | 'no_schedule';

type DayAppointmentFilter =
  | 'all'
  | 'Scheduled'
  | 'Checked In'
  | 'In Examination'
  | 'Closed'
  | 'Cancelled'
  | 'No-Show';

const DAYS_OF_WEEK_AR = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const DAYS_OF_WEEK_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function AppointmentsCalendarView({
  defaults,
  locale = 'ar',
  onStartVisit,
  onBookNewClick,
  onSwitchToDirectory,
}: AppointmentsCalendarViewProps) {
  const isAr = locale !== 'en';
  const copy = APPOINTMENTS_COPY[isAr ? 'ar' : 'en'].calendar;
  const statusCopy = APPOINTMENTS_COPY[isAr ? 'ar' : 'en'].dayStatus;
  const daysOfWeek = isAr ? DAYS_OF_WEEK_AR : DAYS_OF_WEEK_EN;

  // Selected practitioner
  const practitioners = useMemo(
    () => (defaults.activePractitioners || []).filter((p) => p.active !== false),
    [defaults.activePractitioners]
  );
  const defaultDoctorId = practitioners[0]?.id || '';
  const [selectedDoctorId, setSelectedDoctorId] = useState<string>(defaultDoctorId);

  // Calendar View: 'month' | 'week'
  const [viewMode, setViewMode] = useState<'month' | 'week'>('month');

  // Interactive Legend Filter
  const [activeLegendFilter, setActiveLegendFilter] = useState<CalendarLegendFilter>('all');

  // Current calendar cursor (year and month)
  const [currentDate, setCurrentDate] = useState(() => {
    const today = getClinicToday();
    const [y, m, d] = today.split('-').map(Number);
    return new Date(y, m - 1, d);
  });

  // Capacity statuses
  const [dayStatusMap, setDayStatusMap] = useState<DayStatusMap>({});
  const [isLoadingStatus, setIsLoadingStatus] = useState(false);

  // Selected Day Details Drawer
  const [selectedDayDate, setSelectedDayDate] = useState<string | null>(null);
  const [selectedDayAppointments, setSelectedDayAppointments] = useState<TodayAppointmentItem[]>([]);
  const [isLoadingAppointments, setIsLoadingAppointments] = useState(false);
  const [dayStatusFilter, setDayStatusFilter] = useState<DayAppointmentFilter>('all');
  const [innerDoctorFilterOverride, setInnerDoctorFilterOverride] = useState<string | null>(null);
  const [prevDayDateForFilter, setPrevDayDateForFilter] = useState<string | null>(null);
  const [prevDoctorIdForFilter, setPrevDoctorIdForFilter] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const [quickCardTarget, setQuickCardTarget] = useState<{
    patientId: string;
    appointmentId: string;
  } | null>(null);
  const [dayReloadToken, setDayReloadToken] = useState(0);

  // Reset override during render when day or doctor changes (React recommended pattern)
  if (selectedDayDate !== prevDayDateForFilter || selectedDoctorId !== prevDoctorIdForFilter) {
    setPrevDayDateForFilter(selectedDayDate);
    setPrevDoctorIdForFilter(selectedDoctorId);
    setInnerDoctorFilterOverride(null);
  }

  const innerDoctorFilter = innerDoctorFilterOverride ?? (selectedDoctorId || 'all');

  const inspectorRef = useRef<HTMLDivElement>(null);

  // Auto-scroll inspector into view when day is selected
  useEffect(() => {
    if (selectedDayDate && inspectorRef.current) {
      inspectorRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [selectedDayDate]);

  // Date range calculation for current view
  const currentYear = currentDate.getFullYear();
  const currentMonth = currentDate.getMonth();

  // Helper to format Date to 'YYYY-MM-DD'
  const formatDateISO = (d: Date) => {
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  // Compute start and end dates for fetching capacity
  const { rangeStartStr, rangeEndStr } = useMemo(() => {
    if (viewMode === 'month') {
      const firstDayOfMonth = new Date(currentYear, currentMonth, 1);
      const lastDayOfMonth = new Date(currentYear, currentMonth + 1, 0);
      return {
        rangeStartStr: formatDateISO(firstDayOfMonth),
        rangeEndStr: formatDateISO(lastDayOfMonth),
      };
    } else {
      const dayOfWeek = currentDate.getDay(); // 0 is Sunday
      const startOfWeek = new Date(currentDate);
      startOfWeek.setDate(currentDate.getDate() - dayOfWeek);
      const endOfWeek = new Date(startOfWeek);
      endOfWeek.setDate(startOfWeek.getDate() + 6);
      return {
        rangeStartStr: formatDateISO(startOfWeek),
        rangeEndStr: formatDateISO(endOfWeek),
      };
    }
  }, [viewMode, currentYear, currentMonth, currentDate]);

  // Load day statuses when range or practitioner changes
  useEffect(() => {
    let isMounted = true;

    async function loadDayStatuses() {
      if (!selectedDoctorId) return;
      setIsLoadingStatus(true);
      try {
        const res = await getPractitionerDayStatusAction(
          selectedDoctorId,
          rangeStartStr,
          rangeEndStr
        );
        if (isMounted && res.success && res.days) {
          setDayStatusMap(res.days);
        }
      } catch (err) {
        console.error('[AppointmentsCalendarView] Failed to load day status:', err);
      } finally {
        if (isMounted) setIsLoadingStatus(false);
      }
    }

    loadDayStatuses();
    return () => {
      isMounted = false;
    };
  }, [selectedDoctorId, rangeStartStr, rangeEndStr]);

  // Load appointments when a day is selected (fetches full day across all doctors)
  useEffect(() => {
    let isMounted = true;

    async function loadDayAppointments() {
      if (!selectedDayDate) return;
      setIsLoadingAppointments(true);
      try {
        const res = await getAppointmentsListAction({
          date: selectedDayDate,
        });
        if (isMounted && res.success && res.appointments) {
          setSelectedDayAppointments(res.appointments);
        }
      } catch (err) {
        console.error('[AppointmentsCalendarView] Failed to load day appointments:', err);
      } finally {
        if (isMounted) setIsLoadingAppointments(false);
      }
    }

    loadDayAppointments();
    return () => {
      isMounted = false;
    };
  }, [selectedDayDate, dayReloadToken]);

  // Reset selected day if user switches month cursor beyond view
  const handlePrev = () => {
    if (viewMode === 'month') {
      setCurrentDate(new Date(currentYear, currentMonth - 1, 1));
    } else {
      const prev = new Date(currentDate);
      prev.setDate(prev.getDate() - 7);
      setCurrentDate(prev);
    }
    setSelectedDayDate(null);
  };

  const handleNext = () => {
    if (viewMode === 'month') {
      setCurrentDate(new Date(currentYear, currentMonth + 1, 1));
    } else {
      const next = new Date(currentDate);
      next.setDate(next.getDate() + 7);
      setCurrentDate(next);
    }
    setSelectedDayDate(null);
  };

  const handleToday = () => {
    const today = getClinicToday();
    const [y, m, d] = today.split('-').map(Number);
    setCurrentDate(new Date(y, m - 1, d));
    setSelectedDayDate(today);
  };

  // Month header title
  const monthTitle = new Intl.DateTimeFormat(isAr ? 'ar-EG-u-nu-latn' : 'en-US', {
    month: 'long',
    year: 'numeric',
  }).format(currentDate);

  // Monthly telemetry computations
  const monthStats = useMemo(() => {
    const values = Object.values(dayStatusMap);
    let totalAppointments = 0;
    let availableDays = 0;
    let partialDays = 0;
    let fullDays = 0;
    let offDays = 0;

    values.forEach((v) => {
      totalAppointments += v.totalAppointments;
      if (v.status === 'available') availableDays++;
      else if (v.status === 'partially_reserved') partialDays++;
      else if (v.status === 'fully_reserved') fullDays++;
      else if (v.status === 'no_schedule') offDays++;
    });

    return {
      totalAppointments,
      availableDays,
      partialDays,
      fullDays,
      offDays,
      totalTrackedDays: values.length,
    };
  }, [dayStatusMap]);

  // Compute unique doctors with appointments on the selected day
  const doctorsOnDay = useMemo(() => {
    const map = new Map<string, { id: string; name: string; count: number }>();
    selectedDayAppointments.forEach((apt) => {
      const docId = apt.practitionerId || 'unassigned';
      const docName = apt.practitionerName || (isAr ? 'طبيب العيادة' : 'Clinic Doctor');
      const existing = map.get(docId) || { id: docId, name: docName, count: 0 };
      existing.count += 1;
      map.set(docId, existing);
    });
    return Array.from(map.values());
  }, [selectedDayAppointments, isAr]);

  // Filtered appointments inside the Day Inspector (by status and by inner doctor filter)
  const filteredDayAppointments = useMemo(() => {
    return selectedDayAppointments.filter((a) => {
      const matchesStatus = dayStatusFilter === 'all' || a.status === dayStatusFilter;
      const matchesDoctor =
        innerDoctorFilter === 'all' ||
        a.practitionerId === innerDoctorFilter ||
        (!a.practitionerId && innerDoctorFilter === 'unassigned');
      return matchesStatus && matchesDoctor;
    });
  }, [selectedDayAppointments, dayStatusFilter, innerDoctorFilter]);

  // Optimistic Check-In Action
  const handleCheckIn = async (appointmentId: string) => {
    const prev = selectedDayAppointments;
    const nowTime = new Date().toLocaleTimeString(isAr ? 'ar-EG' : 'en-US', {
      hour: '2-digit',
      minute: '2-digit',
    });
    setSelectedDayAppointments((curr) =>
      curr.map((a) =>
        a.id === appointmentId ? { ...a, status: 'Checked In', checkInTimestamp: nowTime } : a
      )
    );
    try {
      const res = await updateAppointmentStatusAction(appointmentId, 'Checked In');
      if (res.success) {
        setActionNotice({ message: copy.actionNoticeCheckIn, type: 'success' });
        setTimeout(() => setActionNotice(null), 3500);
      } else {
        setSelectedDayAppointments(prev);
        setActionNotice({ message: res.error || copy.actionNoticeError, type: 'error' });
        setTimeout(() => setActionNotice(null), 4000);
      }
    } catch {
      setSelectedDayAppointments(prev);
      setActionNotice({ message: copy.actionNoticeError, type: 'error' });
      setTimeout(() => setActionNotice(null), 4000);
    }
  };

  // Optimistic Confirmation Toggle Action
  const handleToggleConfirmation = async (appointmentId: string, currentStatus?: string) => {
    const nextStatus = currentStatus === 'Confirmed' ? 'Unconfirmed' : 'Confirmed';
    const prev = selectedDayAppointments;
    setSelectedDayAppointments((curr) =>
      curr.map((a) => (a.id === appointmentId ? { ...a, confirmationStatus: nextStatus } : a))
    );
    try {
      const res = await updateConfirmationStatusAction(appointmentId, nextStatus);
      if (res.success) {
        setActionNotice({
          message: nextStatus === 'Confirmed' ? copy.actionNoticeConfirm : copy.actionNoticeUnconfirm,
          type: 'success',
        });
        setTimeout(() => setActionNotice(null), 3500);
      } else {
        setSelectedDayAppointments(prev);
        setActionNotice({ message: res.error || copy.actionNoticeError, type: 'error' });
        setTimeout(() => setActionNotice(null), 4000);
      }
    } catch {
      setSelectedDayAppointments(prev);
      setActionNotice({ message: copy.actionNoticeError, type: 'error' });
      setTimeout(() => setActionNotice(null), 4000);
    }
  };

  // Format selected day title
  const selectedDayFormattedTitle = useMemo(() => {
    if (!selectedDayDate) return '';
    try {
      const [y, m, d] = selectedDayDate.split('-').map(Number);
      const dateObj = new Date(y, m - 1, d, 12, 0, 0);
      return new Intl.DateTimeFormat(isAr ? 'ar-EG-u-nu-latn' : 'en-US', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }).format(dateObj);
    } catch {
      return selectedDayDate;
    }
  }, [selectedDayDate, isAr]);

  const selectedDoctor = practitioners.find((p) => p.id === selectedDoctorId);

  // Month grid days computation
  const renderMonthGrid = () => {
    const firstDay = new Date(currentYear, currentMonth, 1);
    const lastDay = new Date(currentYear, currentMonth + 1, 0);
    const startDayIndex = firstDay.getDay(); // 0 is Sunday
    const daysInMonth = lastDay.getDate();

    const todayStr = getClinicToday();
    const gridCells = [];

    // Empty cells before first day of month
    for (let i = 0; i < startDayIndex; i++) {
      gridCells.push(
        <div
          key={`empty-start-${i}`}
          className="min-h-[100px] sm:min-h-[115px] bg-slate-50/50 border border-slate-100 rounded-2xl opacity-40 select-none"
        />
      );
    }

    // Days in current month
    for (let day = 1; day <= daysInMonth; day++) {
      const dayDate = new Date(currentYear, currentMonth, day);
      const isoKey = formatDateISO(dayDate);
      const summary = dayStatusMap[isoKey];
      const isToday = isoKey === todayStr;
      const isSelected = isoKey === selectedDayDate;

      // Legend filter dimming logic
      const isDimmedByFilter =
        activeLegendFilter !== 'all' &&
        summary &&
        summary.status !== activeLegendFilter;

      // Occupancy percentage calculation
      let occupancyPercent = 0;
      if (summary && summary.totalClinicMinutes > 0) {
        occupancyPercent = Math.min(
          Math.round((summary.reservedMinutes / summary.totalClinicMinutes) * 100),
          100
        );
      }

      // Visual styling by status
      let badgeBg = 'bg-slate-100 text-slate-600 border-slate-200/80';
      let progressColor = 'bg-slate-300';
      let dotColor = 'bg-slate-400';

      if (summary) {
        if (summary.status === 'available') {
          badgeBg = 'bg-emerald-50 text-emerald-800 border-emerald-200/90 font-bold';
          progressColor = 'bg-emerald-500';
          dotColor = 'bg-emerald-500';
        } else if (summary.status === 'partially_reserved') {
          badgeBg = 'bg-amber-50 text-amber-900 border-amber-200/90 font-bold';
          progressColor = 'bg-amber-500';
          dotColor = 'bg-amber-500';
        } else if (summary.status === 'fully_reserved') {
          badgeBg = 'bg-rose-50 text-rose-800 border-rose-200/90 font-bold';
          progressColor = 'bg-rose-500';
          dotColor = 'bg-rose-500';
        } else if (summary.status === 'no_schedule') {
          badgeBg = 'bg-slate-100 text-slate-500 border-slate-200/70 font-medium';
          progressColor = 'bg-slate-200';
          dotColor = 'bg-slate-300';
        }
      }

      gridCells.push(
        <DayCapacityTooltip key={isoKey} daySummary={summary} locale={isAr ? 'ar' : 'en'}>
          <div
            onClick={() => setSelectedDayDate(isoKey)}
            className={cn(
              'group relative min-h-[105px] sm:min-h-[120px] p-2.5 rounded-2xl border transition-all duration-200 cursor-pointer flex flex-col justify-between select-none text-right shadow-2xs',
              isDimmedByFilter && 'opacity-30 grayscale-[30%]',
              isSelected
                ? 'bg-gradient-to-b from-amber-50/60 via-white to-white border-[#C59B48] ring-2 ring-[#C59B48]/50 shadow-sm -translate-y-0.5'
                : isToday
                ? 'bg-gradient-to-b from-emerald-50/50 via-white to-white border-emerald-400 ring-1 ring-emerald-300/60 hover:shadow-xs hover:-translate-y-0.5'
                : summary?.status === 'no_schedule'
                ? 'bg-slate-50/60 border-slate-200/60 hover:bg-slate-100/70 hover:border-slate-300'
                : 'bg-white border-slate-200/90 hover:border-emerald-300 hover:shadow-xs hover:-translate-y-0.5'
            )}
          >
            {/* Top row: day number badge and appointment count indicator */}
            <div className="flex items-center justify-between gap-1">
              <span
                className={cn(
                  'w-7 h-7 rounded-xl text-xs font-mono font-bold flex items-center justify-center transition-all',
                  isToday
                    ? 'bg-emerald-600 text-white shadow-2xs'
                    : isSelected
                    ? 'bg-gradient-to-br from-amber-500 to-yellow-600 text-white font-extrabold shadow-2xs'
                    : 'bg-slate-100/90 text-slate-800 group-hover:bg-slate-200/90'
                )}
              >
                {day}
              </span>

              {/* Status pill or count */}
              {summary && summary.status !== 'no_schedule' ? (
                <div className="flex items-center gap-1.5">
                  <span className={cn('w-2 h-2 rounded-full shadow-2xs', dotColor)} />
                  <span className="font-mono text-[11px] font-bold text-slate-700">
                    {summary.totalAppointments > 0 ? (
                      <span>
                        {summary.totalAppointments}{' '}
                        <span className="text-[10px] font-normal text-slate-500">
                          {isAr ? 'موعد' : 'apts'}
                        </span>
                      </span>
                    ) : (
                      <span className="text-[10px] text-emerald-700 font-medium">خالٍ</span>
                    )}
                  </span>
                </div>
              ) : (
                <span className="text-[9px] font-medium text-slate-400 bg-slate-100 px-1.5 py-0.5 rounded-md">
                  {statusCopy.noSchedule}
                </span>
              )}
            </div>

            {/* Middle tier: Subtle Capacity progress bar */}
            {summary && summary.totalClinicMinutes > 0 && (
              <div className="space-y-1 my-1">
                <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden border border-slate-200/60">
                  <div
                    className={cn('h-full transition-all duration-300 rounded-full', progressColor)}
                    style={{ width: `${occupancyPercent}%` }}
                  />
                </div>
              </div>
            )}

            {/* Bottom tier: available time badge or status pill */}
            <div className="pt-1 border-t border-slate-100 flex items-center justify-between text-[10px]">
              {summary ? (
                summary.status === 'no_schedule' ? (
                  <span className="text-[10px] text-slate-400 font-medium block truncate">
                    {copy.offDutyDay}
                  </span>
                ) : summary.status === 'fully_reserved' ? (
                  <span className={cn('px-2 py-0.5 rounded-md border text-[9px] truncate', badgeBg)}>
                    {statusCopy.fullyReserved}
                  </span>
                ) : (
                  <div className="flex items-center justify-between w-full">
                    <span className={cn('px-1.5 py-0.2 rounded-md border text-[9px]', badgeBg)}>
                      {statusCopy[summary.status === 'partially_reserved' ? 'partiallyReserved' : 'available']}
                    </span>
                    {summary.freeMinutes > 0 && (
                      <span className="font-mono text-[10px] text-emerald-700 font-bold truncate mr-1">
                        {statusCopy.hoursMinutesFormat(Math.floor(summary.freeMinutes / 60), summary.freeMinutes % 60)}
                      </span>
                    )}
                  </div>
                )
              ) : (
                <div className="h-4" />
              )}
            </div>
          </div>
        </DayCapacityTooltip>
      );
    }

    return gridCells;
  };

  // Week view days computation
  const renderWeekGrid = () => {
    const dayOfWeek = currentDate.getDay();
    const startOfWeek = new Date(currentDate);
    startOfWeek.setDate(currentDate.getDate() - dayOfWeek);

    const todayStr = getClinicToday();
    const days = [];

    for (let i = 0; i < 7; i++) {
      const d = new Date(startOfWeek);
      d.setDate(startOfWeek.getDate() + i);
      const isoKey = formatDateISO(d);
      const summary = dayStatusMap[isoKey];
      const isToday = isoKey === todayStr;
      const isSelected = isoKey === selectedDayDate;

      let badgeBg = 'bg-slate-100 text-slate-600 border-slate-200';
      if (summary) {
        if (summary.status === 'available') {
          badgeBg = 'bg-emerald-50 text-emerald-800 border-emerald-200/90 font-bold';
        } else if (summary.status === 'partially_reserved') {
          badgeBg = 'bg-amber-50 text-amber-900 border-amber-200/90 font-bold';
        } else if (summary.status === 'fully_reserved') {
          badgeBg = 'bg-rose-50 text-rose-800 border-rose-200/90 font-bold';
        }
      }

      let occupancyPercent = 0;
      if (summary && summary.totalClinicMinutes > 0) {
        occupancyPercent = Math.min(
          Math.round((summary.reservedMinutes / summary.totalClinicMinutes) * 100),
          100
        );
      }

      days.push(
        <DayCapacityTooltip key={isoKey} daySummary={summary} locale={isAr ? 'ar' : 'en'}>
          <div
            onClick={() => setSelectedDayDate(isoKey)}
            className={cn(
              'min-h-[220px] p-3.5 rounded-2xl border transition-all duration-200 cursor-pointer flex flex-col justify-between text-right shadow-2xs',
              isSelected
                ? 'bg-gradient-to-b from-amber-50/60 via-white to-white border-[#C59B48] ring-2 ring-[#C59B48]/50 shadow-sm -translate-y-0.5'
                : isToday
                ? 'bg-gradient-to-b from-emerald-50/40 via-white to-white border-emerald-400 ring-1 ring-emerald-300'
                : 'bg-white border-slate-200/90 hover:border-slate-300 hover:shadow-xs'
            )}
          >
            <div>
              {/* Day header */}
              <div className="flex items-center justify-between border-b border-slate-100 pb-2.5 mb-2.5">
                <span className="text-xs font-bold text-slate-700">{daysOfWeek[i]}</span>
                <span
                  className={cn(
                    'w-7 h-7 rounded-xl text-xs font-mono font-bold flex items-center justify-center',
                    isToday
                      ? 'bg-emerald-600 text-white shadow-2xs'
                      : isSelected
                      ? 'bg-gradient-to-br from-amber-500 to-yellow-600 text-white font-extrabold'
                      : 'bg-slate-100 text-slate-800'
                  )}
                >
                  {d.getDate()}
                </span>
              </div>

              {summary && summary.status !== 'no_schedule' ? (
                <div className="space-y-2 mt-2">
                  <span className={cn('inline-block px-2 py-0.5 rounded-md text-[10px] border', badgeBg)}>
                    {statusCopy[summary.status === 'fully_reserved' ? 'fullyReserved' : summary.status === 'partially_reserved' ? 'partiallyReserved' : 'available']}
                  </span>

                  <div className="text-xs text-slate-700 font-medium flex items-center justify-between">
                    <span>{statusCopy.totalAppointments}: </span>
                    <strong className="font-mono text-emerald-700 text-sm font-extrabold">{summary.totalAppointments}</strong>
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px] text-slate-500 font-mono">
                      <span>{copy.occupancy}:</span>
                      <span className="font-bold text-slate-800">{occupancyPercent}%</span>
                    </div>
                    <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden border border-slate-200">
                      <div
                        className={cn(
                          'h-full rounded-full',
                          occupancyPercent >= 100
                            ? 'bg-rose-500'
                            : occupancyPercent > 60
                            ? 'bg-amber-500'
                            : 'bg-emerald-500'
                        )}
                        style={{ width: `${occupancyPercent}%` }}
                      />
                    </div>
                  </div>

                  {summary.freeMinutes > 0 && (
                    <div className="text-[11px] text-slate-600 font-mono pt-1">
                      <span>{statusCopy.freeTimeLabel}: </span>
                      <span className="text-emerald-700 font-bold">
                        {statusCopy.hoursMinutesFormat(Math.floor(summary.freeMinutes / 60), summary.freeMinutes % 60)}
                      </span>
                    </div>
                  )}
                </div>
              ) : (
                <div className="text-slate-400 text-xs py-6 text-center bg-slate-50/70 rounded-xl border border-slate-100">
                  {statusCopy.noSchedule}
                </div>
              )}
            </div>

            <div className="pt-2.5 border-t border-slate-100 text-[11px] text-emerald-700 font-bold text-center group-hover:text-emerald-800">
              <span>{copy.clickToInspect}</span>
            </div>
          </div>
        </DayCapacityTooltip>
      );
    }

    return days;
  };

  return (
    <div className="space-y-6">
      {/* ── Calendar Main Container ── */}
      <div className="rounded-3xl border border-slate-200/90 bg-white p-5 sm:p-6 shadow-xs space-y-6">
        {/* ── Top Controls Toolbar: Doctor Selector, Date Navigation, View Mode ── */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 p-4 rounded-2xl bg-slate-50/80 border border-slate-200/80">
          {/* Left: Doctor selector and Month navigation */}
          <div className="flex flex-wrap items-center gap-3">
            {/* Doctor Selector Dropdown with Avatar */}
            <div className="flex items-center gap-2 bg-white border border-slate-200/90 rounded-2xl px-3.5 py-1.5 shadow-2xs">
              <div className="w-6 h-6 rounded-lg bg-emerald-100 text-emerald-800 flex items-center justify-center shrink-0">
                <Stethoscope className="w-3.5 h-3.5 text-emerald-700" />
              </div>
              <select
                value={selectedDoctorId}
                onChange={(e) => setSelectedDoctorId(e.target.value)}
                className="bg-transparent text-xs font-bold text-slate-800 outline-none cursor-pointer pr-1"
              >
                {practitioners.map((p) => (
                  <option key={p.id} value={p.id} className="bg-white text-slate-800">
                    {p.name} {p.specialty ? `(${p.specialty})` : ''}
                  </option>
                ))}
              </select>
            </div>

            {/* Month Navigation Controls */}
            <div className="flex items-center gap-1.5 bg-white border border-slate-200/90 rounded-2xl p-1 shadow-2xs">
              <button
                type="button"
                onClick={handlePrev}
                title={copy.previous}
                className="p-1.5 rounded-xl hover:bg-slate-100 text-slate-600 hover:text-slate-900 transition-colors cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleToday}
                className="px-3 py-1 rounded-xl text-xs font-bold text-slate-700 hover:bg-emerald-50 hover:text-emerald-800 transition-colors cursor-pointer"
              >
                {copy.today}
              </button>
              <button
                type="button"
                onClick={handleNext}
                title={copy.next}
                className="p-1.5 rounded-xl hover:bg-slate-100 text-slate-600 hover:text-slate-900 transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
            </div>

            {/* Current Month Title Display */}
            <div className="flex items-center gap-2 px-2">
              <span className="text-sm sm:text-base font-extrabold text-slate-900 font-mono">
                {monthTitle}
              </span>
              {isLoadingStatus && (
                <Loader2 className="w-4 h-4 text-emerald-600 animate-spin" />
              )}
            </div>
          </div>

          {/* Right: Interactive Legend Filter & View Mode Toggle */}
          <div className="flex flex-wrap items-center gap-3">
            {/* Interactive Legend Filters */}
            <div className="flex flex-wrap items-center gap-1.5 text-xs bg-white p-1 rounded-2xl border border-slate-200/90 shadow-2xs">
              <button
                type="button"
                onClick={() => setActiveLegendFilter('all')}
                className={cn(
                  'flex items-center gap-1 px-2.5 py-1 rounded-xl text-[11px] font-bold transition-all cursor-pointer',
                  activeLegendFilter === 'all'
                    ? 'bg-slate-900 text-white shadow-2xs'
                    : 'text-slate-600 hover:bg-slate-100'
                )}
              >
                <span>{copy.filterLegendAll}</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveLegendFilter(activeLegendFilter === 'available' ? 'all' : 'available')}
                className={cn(
                  'flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-[11px] font-bold transition-all cursor-pointer border',
                  activeLegendFilter === 'available'
                    ? 'bg-emerald-50 text-emerald-900 border-emerald-400 ring-2 ring-emerald-200'
                    : 'bg-emerald-50/60 text-emerald-800 border-emerald-200/80 hover:bg-emerald-100'
                )}
              >
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                <span>{statusCopy.available}</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveLegendFilter(activeLegendFilter === 'partially_reserved' ? 'all' : 'partially_reserved')}
                className={cn(
                  'flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-[11px] font-bold transition-all cursor-pointer border',
                  activeLegendFilter === 'partially_reserved'
                    ? 'bg-amber-50 text-amber-900 border-amber-400 ring-2 ring-amber-200'
                    : 'bg-amber-50/60 text-amber-900 border-amber-200/80 hover:bg-amber-100'
                )}
              >
                <span className="w-2 h-2 rounded-full bg-amber-500" />
                <span>{statusCopy.partiallyReserved}</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveLegendFilter(activeLegendFilter === 'fully_reserved' ? 'all' : 'fully_reserved')}
                className={cn(
                  'flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-[11px] font-bold transition-all cursor-pointer border',
                  activeLegendFilter === 'fully_reserved'
                    ? 'bg-rose-50 text-rose-900 border-rose-400 ring-2 ring-rose-200'
                    : 'bg-rose-50/60 text-rose-800 border-rose-200/80 hover:bg-rose-100'
                )}
              >
                <span className="w-2 h-2 rounded-full bg-rose-500" />
                <span>{statusCopy.fullyReserved}</span>
              </button>
            </div>

            {/* View Mode Toggle: Month vs Week */}
            <div className="flex items-center bg-slate-200/70 p-1 rounded-2xl border border-slate-200/90 shadow-2xs">
              <button
                type="button"
                onClick={() => setViewMode('month')}
                className={cn(
                  'px-3.5 py-1 rounded-xl text-xs font-bold transition-all cursor-pointer',
                  viewMode === 'month'
                    ? 'bg-white text-emerald-950 shadow-2xs ring-1 ring-slate-200/60'
                    : 'text-slate-600 hover:text-slate-900'
                )}
              >
                {copy.monthView}
              </button>
              <button
                type="button"
                onClick={() => setViewMode('week')}
                className={cn(
                  'px-3.5 py-1 rounded-xl text-xs font-bold transition-all cursor-pointer',
                  viewMode === 'week'
                    ? 'bg-white text-emerald-950 shadow-2xs ring-1 ring-slate-200/60'
                    : 'text-slate-600 hover:text-slate-900'
                )}
              >
                {copy.weekView}
              </button>
            </div>
          </div>
        </div>

        {/* ── Monthly Telemetry Highlights Strip ── */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div className="flex items-center gap-3 p-3 rounded-2xl bg-slate-50/80 border border-slate-200/80">
            <div className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center shrink-0">
              <CalendarCheck2 className="w-4 h-4 text-emerald-700" />
            </div>
            <div>
              <span className="text-[11px] font-medium text-slate-500 block">
                {copy.monthlyTelemetry.totalAppointments}
              </span>
              <span className="text-base sm:text-lg font-black font-mono text-slate-900">
                {monthStats.totalAppointments}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 p-3 rounded-2xl bg-slate-50/80 border border-slate-200/80">
            <div className="w-8 h-8 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
              <Clock className="w-4 h-4 text-amber-700" />
            </div>
            <div>
              <span className="text-[11px] font-medium text-slate-500 block">
                {copy.monthlyTelemetry.availableSlots}
              </span>
              <span className="text-base sm:text-lg font-black font-mono text-emerald-700">
                {monthStats.availableDays} <span className="text-xs font-normal text-slate-500">أيام متاحة</span>
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 p-3 rounded-2xl bg-slate-50/80 border border-slate-200/80">
            <div className="w-8 h-8 rounded-xl bg-purple-100 text-purple-800 flex items-center justify-center shrink-0">
              <TrendingUp className="w-4 h-4 text-purple-700" />
            </div>
            <div>
              <span className="text-[11px] font-medium text-slate-500 block">
                {copy.monthlyTelemetry.workingDays}
              </span>
              <span className="text-base sm:text-lg font-black font-mono text-slate-900">
                {monthStats.totalTrackedDays - monthStats.offDays}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 p-3 rounded-2xl bg-slate-50/80 border border-slate-200/80">
            <div className="w-8 h-8 rounded-xl bg-rose-100 text-rose-800 flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4 text-rose-700" />
            </div>
            <div>
              <span className="text-[11px] font-medium text-slate-500 block">
                {copy.monthlyTelemetry.busiestDay}
              </span>
              <span className="text-base sm:text-lg font-black font-mono text-rose-700">
                {monthStats.fullDays} <span className="text-xs font-normal text-slate-500">أيام مكتملة</span>
              </span>
            </div>
          </div>
        </div>

        {/* ── Calendar Days Grid ── */}
        <div className="space-y-2">
          {/* Days of Week Header */}
          <div className="grid grid-cols-7 gap-2 text-center pb-1">
            {daysOfWeek.map((dayName, idx) => (
              <div
                key={dayName}
                className={cn(
                  'py-2 text-xs font-extrabold rounded-xl bg-slate-50 border border-slate-100',
                  idx === 5 || idx === 6 ? 'text-amber-800 bg-amber-50/40 border-amber-100' : 'text-slate-700'
                )}
              >
                {dayName}
              </div>
            ))}
          </div>

          {/* Month or Week View Grid Cells */}
          <div className="grid grid-cols-7 gap-2">
            {viewMode === 'month' ? renderMonthGrid() : renderWeekGrid()}
          </div>
        </div>
      </div>

      {/* ── Day Details Inspector Panel (Interactive Drawer) ── */}
      {selectedDayDate && (
        <div
          ref={inspectorRef}
          className="rounded-3xl border border-slate-200/90 bg-white p-5 sm:p-6 shadow-sm space-y-5 animate-in fade-in-50 slide-in-from-bottom-2 duration-300"
        >
          {/* Header Row: Date Title, Doctor info, Top CTAs, Close button */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-emerald-100 text-emerald-800 flex items-center justify-center shrink-0 shadow-2xs">
                <CalendarIcon className="w-5 h-5 text-emerald-700" />
              </div>
              <div>
                <h3 className="text-base sm:text-lg font-extrabold text-slate-900 flex items-center gap-2">
                  <span>{copy.dayScheduleDetails}:</span>
                  <span className="font-mono text-emerald-700">{selectedDayFormattedTitle}</span>
                </h3>
                <div className="flex items-center gap-2 text-xs text-slate-500 mt-0.5">
                  <span className="font-medium text-slate-700">
                    {copy.doctor}: {selectedDoctor?.name || '—'}
                  </span>
                  <span>•</span>
                  <span>{copy.dayAppointmentsCount(selectedDayAppointments.length)}</span>
                </div>
              </div>
            </div>

            {/* Inspector Top Actions: Directory Jump, Book on This Day Button & Close */}
            <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
              {onSwitchToDirectory && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => onSwitchToDirectory(selectedDayDate)}
                  className="flex items-center gap-1.5 h-9 px-3 rounded-xl text-xs font-bold border-emerald-200 text-emerald-800 bg-emerald-50/60 hover:bg-emerald-100/80 shadow-2xs cursor-pointer"
                >
                  <CalendarDays className="w-4 h-4 text-emerald-700" />
                  <span>{copy.viewInFullDirectory}</span>
                </Button>
              )}

              {onBookNewClick && (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => onBookNewClick(selectedDayDate, selectedDoctorId)}
                  className="flex items-center gap-1.5 h-9 px-4 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-2xs cursor-pointer"
                >
                  <CalendarPlus className="w-4 h-4" />
                  <span>{copy.bookOnThisDay}</span>
                </Button>
              )}

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setSelectedDayDate(null)}
                className="h-9 px-3 rounded-xl text-xs border-slate-200 text-slate-600 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
              >
                <X className="w-4 h-4 ml-1" />
                <span>{copy.close}</span>
              </Button>
            </div>
          </div>

          {/* Action Notice Alert */}
          {actionNotice && (
            <div
              className={cn(
                'flex items-center justify-between p-3 rounded-2xl text-xs font-bold border transition-all animate-in fade-in duration-200',
                actionNotice.type === 'success'
                  ? 'bg-emerald-50 text-emerald-900 border-emerald-200'
                  : 'bg-rose-50 text-rose-900 border-rose-200'
              )}
            >
              <div className="flex items-center gap-2">
                {actionNotice.type === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-rose-600" />
                )}
                <span>{actionNotice.message}</span>
              </div>
              <button
                type="button"
                onClick={() => setActionNotice(null)}
                className="p-1 rounded-lg hover:bg-black/5 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Status Filter Chips Ribbon */}
          {selectedDayAppointments.length > 0 && (
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-bold text-slate-500 flex items-center gap-1">
                <Filter className="w-3.5 h-3.5" />
                <span>{copy.filterByStatus}</span>
              </span>

              <div className="flex items-center gap-1.5 flex-wrap">
                {(['all', 'Scheduled', 'Checked In', 'In Examination', 'Closed', 'Cancelled', 'No-Show'] as DayAppointmentFilter[]).map((filterVal) => {
                  const count =
                    filterVal === 'all'
                      ? selectedDayAppointments.length
                      : selectedDayAppointments.filter((a) => a.status === filterVal).length;

                  if (filterVal !== 'all' && count === 0) return null;

                  return (
                    <button
                      key={filterVal}
                      type="button"
                      onClick={() => setDayStatusFilter(filterVal)}
                      className={cn(
                        'px-3 py-1 rounded-xl text-xs font-bold transition-all cursor-pointer border',
                        dayStatusFilter === filterVal
                          ? 'bg-slate-900 text-white border-slate-900 shadow-2xs'
                          : 'bg-slate-50 text-slate-700 border-slate-200/80 hover:bg-slate-100'
                      )}
                    >
                      <span>
                        {filterVal === 'all'
                          ? copy.allStatuses
                          : filterVal === 'Scheduled'
                          ? statusCopy.scheduled
                          : filterVal === 'Checked In'
                          ? statusCopy.checkedIn
                          : filterVal === 'In Examination'
                          ? statusCopy.inExamination
                          : filterVal === 'Closed'
                          ? statusCopy.closed
                          : filterVal === 'No-Show'
                          ? statusCopy.noShow
                          : statusCopy.cancelled}
                      </span>
                      <span className="mr-1.5 font-mono text-[10px] opacity-80 font-normal">
                        ({count})
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Doctor Filter Chips Ribbon (When multiple doctors have appointments on that date) */}
          {doctorsOnDay.length > 1 && (
            <div className="flex items-center gap-2 flex-wrap pt-1 border-t border-slate-100">
              <span className="text-xs font-bold text-slate-500 flex items-center gap-1">
                <Stethoscope className="w-3.5 h-3.5" />
                <span>{copy.filterByDoctor}</span>
              </span>

              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => setInnerDoctorFilterOverride('all')}
                  className={cn(
                    'px-3 py-1 rounded-xl text-xs font-bold transition-all cursor-pointer border',
                    innerDoctorFilter === 'all'
                      ? 'bg-slate-900 text-white border-slate-900 shadow-2xs'
                      : 'bg-slate-50 text-slate-700 border-slate-200/80 hover:bg-slate-100'
                  )}
                >
                  <span>{copy.allDoctorsToday}</span>
                  <span className="mr-1.5 font-mono text-[10px] opacity-80 font-normal">
                    ({selectedDayAppointments.length})
                  </span>
                </button>

                {doctorsOnDay.map((doc) => (
                  <button
                    key={doc.id}
                    type="button"
                    onClick={() => setInnerDoctorFilterOverride(doc.id)}
                    className={cn(
                      'px-3 py-1 rounded-xl text-xs font-bold transition-all cursor-pointer border',
                      innerDoctorFilter === doc.id
                        ? 'bg-emerald-700 text-white border-emerald-700 shadow-2xs'
                        : 'bg-emerald-50/60 text-emerald-900 border-emerald-200/80 hover:bg-emerald-100'
                    )}
                  >
                    <span>{doc.name}</span>
                    <span className="mr-1.5 font-mono text-[10px] opacity-80 font-normal">
                      ({doc.count})
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Appointments Grid or Empty State */}
          {isLoadingAppointments ? (
            <div className="flex items-center justify-center py-12 text-slate-500 gap-2.5">
              <Loader2 className="w-5 h-5 animate-spin text-emerald-600" />
              <span className="text-xs font-medium">جاري تحميل مواعيد اليوم...</span>
            </div>
          ) : filteredDayAppointments.length === 0 ? (
            <div className="text-center py-12 px-4 rounded-2xl bg-slate-50/70 border border-slate-200/80 space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-emerald-100/60 text-emerald-700 flex items-center justify-center mx-auto shadow-2xs">
                <Clock className="w-6 h-6 text-emerald-700" />
              </div>
              <div>
                <p className="text-sm font-bold text-slate-800">{copy.noAppointmentsOnDay}</p>
                <p className="text-xs text-slate-500 mt-0.5">
                  يمكنك استغلال الوقت المتاح لحجز موعد جديد أو إضافة مريض للقائمة
                </p>
              </div>
              {onBookNewClick && (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => onBookNewClick(selectedDayDate, selectedDoctorId)}
                  className="mt-2 h-9 px-4 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-2xs cursor-pointer"
                >
                  <CalendarPlus className="w-4 h-4 ml-1.5" />
                  <span>{copy.bookFirstAppointment}</span>
                </Button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {filteredDayAppointments.map((apt) => {
                const isActionable =
                  apt.status !== 'Closed' &&
                  apt.status !== 'Cancelled' &&
                  apt.status !== 'No-Show';

                let statusBadgeClass = 'bg-slate-100 text-slate-700 border-slate-200';
                if (apt.status === 'Checked In') {
                  statusBadgeClass = 'bg-amber-50 text-amber-900 border-amber-200/80';
                } else if (apt.status === 'Closed') {
                  statusBadgeClass = 'bg-emerald-50 text-emerald-800 border-emerald-200/80';
                } else if (apt.status === 'In Examination') {
                  statusBadgeClass = 'bg-purple-50 text-purple-900 border-purple-200/80';
                } else if (apt.status === 'Scheduled') {
                  statusBadgeClass = 'bg-sky-50 text-sky-800 border-sky-200/80';
                }

                const statusLabel =
                  apt.status === 'Checked In'
                    ? statusCopy.checkedIn
                    : apt.status === 'Closed'
                    ? statusCopy.closed
                    : apt.status === 'Scheduled'
                    ? statusCopy.scheduled
                    : apt.status === 'In Examination'
                    ? statusCopy.inExamination
                    : apt.status === 'No-Show'
                    ? statusCopy.noShow
                    : apt.status === 'Cancelled'
                    ? statusCopy.cancelled
                    : apt.status;

                const cleanPhone = apt.patientPhone ? apt.patientPhone.replace(/\D/g, '') : '';
                const waUrl = buildWhatsAppUrl(apt.patientPhone);

                return (
                  <div
                    key={apt.id}
                    className="p-4 rounded-2xl border border-slate-200/90 bg-white hover:border-slate-300 hover:shadow-xs transition-all space-y-3 text-right shadow-2xs flex flex-col justify-between"
                  >
                    <div className="space-y-3">
                      {/* Patient top row */}
                      <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-2.5">
                        <div>
                          <h4 className="font-extrabold text-slate-900 text-sm flex items-center gap-1.5">
                            <User className="w-3.5 h-3.5 text-slate-400" />
                            <AppointmentPatientTrigger
                              patientId={apt.patientId}
                              patientName={apt.patientName}
                              appointmentId={apt.id}
                              patientPhone={apt.patientPhone}
                              patientEmail={apt.patientEmail}
                              locale={isAr ? 'ar' : 'en'}
                              onOpenQuickCard={(patientId, appointmentId) =>
                                setQuickCardTarget({ patientId, appointmentId })
                              }
                              className="font-extrabold text-slate-900 text-sm"
                            />
                          </h4>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <span className="font-mono text-[11px] text-slate-500 block">
                              {apt.patientId}
                            </span>
                            {apt.queueSequence && (
                              <span className="px-1.5 py-0.2 rounded-md bg-purple-50 text-purple-700 border border-purple-200 text-[10px] font-mono font-bold">
                                #{apt.queueSequence}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-col items-end gap-1 shrink-0">
                          <span
                            className={cn(
                              'px-2.5 py-0.5 rounded-full text-[10px] font-bold border shadow-2xs',
                              statusBadgeClass
                            )}
                          >
                            {statusLabel}
                          </span>

                          {/* Confirmation Status Pill / Toggle Button */}
                          <button
                            type="button"
                            onClick={() => handleToggleConfirmation(apt.id, apt.confirmationStatus)}
                            title="انقر لتغيير حالة التأكيد"
                            className={cn(
                              'text-[10px] font-bold px-2 py-0.5 rounded-full border transition-all cursor-pointer hover:opacity-85',
                              apt.confirmationStatus === 'Confirmed'
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                : 'bg-amber-50 text-amber-900 border-amber-200'
                            )}
                          >
                            {apt.confirmationStatus === 'Confirmed' ? 'مؤكد ✓' : 'قيد التأكيد ⏳'}
                          </button>
                        </div>
                      </div>

                      {/* Patient Phone & Contact Shortcuts */}
                      {apt.patientPhone && (
                        <div className="flex items-center justify-between text-xs bg-slate-50/80 p-2 rounded-xl border border-slate-100">
                          <div className="flex items-center gap-1.5 text-slate-700 font-mono text-[11px] font-bold">
                            <Phone className="w-3.5 h-3.5 text-slate-400" />
                            <span dir="ltr">{apt.patientPhone}</span>
                          </div>
                          <div className="flex items-center gap-1">
                            <a
                              href={`tel:${cleanPhone}`}
                              className="px-2 py-0.5 rounded-lg text-[10px] font-bold bg-white text-slate-700 border border-slate-200 hover:bg-slate-100 transition-colors flex items-center gap-1 shadow-2xs"
                            >
                              <Phone className="w-2.5 h-2.5 text-emerald-600" />
                              <span>{copy.callPatient}</span>
                            </a>
                            {waUrl && (
                              <a
                                href={waUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="px-2 py-0.5 rounded-lg text-[10px] font-bold bg-emerald-600 text-white hover:bg-emerald-700 transition-colors flex items-center gap-1 shadow-2xs"
                              >
                                <MessageSquare className="w-2.5 h-2.5" />
                                <span>{copy.whatsappPatient}</span>
                              </a>
                            )}
                          </div>
                        </div>
                      )}

                      {/* Doctor, Service & Time details */}
                      <div className="text-xs space-y-1.5 pt-1 text-slate-600">
                        <div className="flex items-center justify-between">
                          <span className="text-slate-500 font-medium flex items-center gap-1">
                            <Stethoscope className="w-3 h-3 text-slate-400" />
                            <span>{copy.doctor}:</span>
                          </span>
                          <span className="text-slate-800 font-bold truncate max-w-[170px]">
                            {apt.practitionerName || selectedDoctor?.name || '—'}
                          </span>
                        </div>

                        <div className="flex items-center justify-between">
                          <span className="text-slate-500 font-medium">{copy.service}:</span>
                          <ServiceBadge
                            serviceCode={apt.billingItem}
                            fallbackType={apt.appointmentType}
                          />
                        </div>

                        <div className="flex items-center justify-between">
                          <span className="text-slate-500 font-medium flex items-center gap-1">
                            <Clock className="w-3 h-3 text-slate-400" />
                            <span>{copy.time}:</span>
                          </span>
                          <div className="flex items-center gap-1.5 font-mono text-emerald-700 font-extrabold text-xs">
                            <span>{formatTime12h(apt.appointmentTime, { locale: isAr ? 'ar' : 'en' })}</span>
                          </div>
                        </div>

                        {apt.checkInTimestamp && (
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="text-slate-500 font-medium">{copy.checkInTime}:</span>
                            <span className="font-mono text-slate-700 font-bold">{apt.checkInTimestamp}</span>
                          </div>
                        )}

                        {/* Financial Details */}
                        <div className="flex items-center justify-between pt-1 border-t border-slate-100">
                          <span className="text-slate-500 font-medium flex items-center gap-1">
                            <Coins className="w-3 h-3 text-slate-400" />
                            <span>{copy.financialStatus}:</span>
                          </span>
                          <div className="flex items-center gap-1.5 flex-wrap justify-end">
                            <AppointmentPaymentStatusBadge
                              status={apt.paymentStatus}
                              locale={isAr ? 'ar' : 'en'}
                              variant="compact"
                              labelOverride={
                                apt.paymentStatus === 'Partially Paid'
                                  ? `${copy.partiallyPaid} (${apt.paidAmount ?? 0} / ${apt.netAmount ?? 0} ج.م)`
                                  : undefined
                              }
                              className="text-[10px] px-2 py-0.5 rounded-full"
                            />
                            {apt.paymentStatus !== 'Free' && apt.paymentStatus !== 'Partially Paid' && (
                              <AppointmentFeeDisplay
                                grossFee={apt.grossFee}
                                discountAmount={apt.discountAmount}
                                netAmount={apt.netAmount}
                                paidAmount={apt.paidAmount}
                                paymentStatus={apt.paymentStatus}
                                locale={isAr ? 'ar' : 'en'}
                                size="xs"
                                netClassName="text-slate-700"
                              />
                            )}
                            {apt.paymentMode && (
                              <span className="text-[10px] text-slate-500 bg-slate-100 px-1.5 py-0.2 rounded">
                                {apt.paymentMode}
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Notes Callout */}
                        {apt.notes && apt.notes !== '$undefined' && apt.notes.trim() !== '' && (
                          <div className="p-2 rounded-xl bg-amber-50/70 border border-amber-200/80 text-amber-950 text-[11px] leading-relaxed flex items-start gap-1.5">
                            <FileText className="w-3.5 h-3.5 text-amber-700 shrink-0 mt-0.5" />
                            <span className="break-words line-clamp-2">{apt.notes}</span>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Action buttons (Check-In & Start Visit) */}
                    <div className="pt-2 border-t border-slate-100 space-y-1.5">
                      {apt.status === 'Scheduled' && (
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => handleCheckIn(apt.id)}
                          className="w-full h-8 text-xs font-bold bg-amber-500 hover:bg-amber-600 text-white cursor-pointer rounded-xl shadow-2xs flex items-center justify-center gap-1"
                        >
                          <UserCheck className="w-3.5 h-3.5" />
                          <span>{copy.checkInAction}</span>
                        </Button>
                      )}

                      {onStartVisit && isActionable && (
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => onStartVisit(apt.id)}
                          className="w-full h-8 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer rounded-xl shadow-2xs flex items-center justify-center gap-1"
                        >
                          <Stethoscope className="w-3.5 h-3.5 ml-1" />
                          <span>{copy.startVisitNow}</span>
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
      {/* Patient Quick Card Modal (opened on clicking patient name in day inspector) */}
      <PatientQuickCardModal
        open={Boolean(quickCardTarget)}
        onOpenChange={(open) => !open && setQuickCardTarget(null)}
        patientId={quickCardTarget?.patientId || null}
        appointmentId={quickCardTarget?.appointmentId || null}
        onStatusUpdated={() => setDayReloadToken((n) => n + 1)}
      />
    </div>
  );
}
