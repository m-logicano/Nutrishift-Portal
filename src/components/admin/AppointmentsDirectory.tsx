'use client';

import React, { useState, useTransition, useMemo } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import {
  Clock,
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
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Table, TableHeader, TableBody, TableHead, TableRow, TableCell } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { getClinicToday } from '@/lib/timezone';
import { formatTime12h } from '@/lib/formatters/time';
import { AppointmentStatusBtn } from './AppointmentStatusBtn';
import { getAppointmentsListAction } from '@/actions/admin';
import type { TodayAppointmentItem } from '@/modules/admin/appointment-desk';
import type { ClinicDefaults } from '@/modules/admin/clinic-settings';
import { PatientSearchCombobox, type SelectedPatient } from '@/components/admin/PatientSearchCombobox';
import { FinancialPaymentControl } from './FinancialPaymentControl';

interface Props {
  initialAppointments: TodayAppointmentItem[];
  defaults: ClinicDefaults;
  onBookNewClick?: () => void;
}

type DatePreset = 'today' | 'tomorrow' | 'week' | 'all' | 'custom';
type StatusFilter = 'all' | 'Scheduled' | 'Checked In' | 'Closed' | 'Cancelled' | 'No-Show';
type PaymentFilter = 'all' | 'Paid' | 'Unpaid' | 'Partially Paid' | 'Insurance' | 'Free';

export function AppointmentsDirectory({ initialAppointments, defaults, onBookNewClick }: Props) {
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
  const [datePreset, setDatePreset] = useState<DatePreset>('today');
  const [customDate, setCustomDate] = useState(() => getClinicToday());
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [activeCardFilter, setActiveCardFilter] = useState<StatusFilter | null>('all');
  const [selectedDoctor, setSelectedDoctor] = useState<string>('all');
  const [paymentFilter, setPaymentFilter] = useState<PaymentFilter>('all');

  // In-place payment dialog modal
  const [payingAppointment, setPayingAppointment] = useState<TodayAppointmentItem | null>(null);
  const [paymentSuccessNotice, setPaymentSuccessNotice] = useState<string | null>(null);
  const [statusErrorNotice, setStatusErrorNotice] = useState<string | null>(null);

  const handleCardClick = (status: StatusFilter) => {
    if (activeCardFilter === status) {
      setActiveCardFilter(null);
      setStatusFilter('all');
    } else {
      setActiveCardFilter(status);
      setStatusFilter(status);
    }
  };

  // Trigger search & filter fetch from server when date changes
  const fetchFilteredAppointments = (date?: string, preset: DatePreset = 'today') => {
    startTransition(async () => {
      let filterParam: { date?: string; fromDate?: string; toDate?: string } = {};
      const todayStr = getClinicToday();

      if (preset === 'today') {
        filterParam = { date: todayStr };
      } else if (preset === 'tomorrow') {
        const d = new Date();
        d.setDate(d.getDate() + 1);
        filterParam = { date: d.toISOString().split('T')[0] };
      } else if (preset === 'week') {
        const d = new Date();
        d.setDate(d.getDate() + 7);
        filterParam = { fromDate: todayStr, toDate: d.toISOString().split('T')[0] };
      } else if (preset === 'custom' && date) {
        filterParam = { date };
      }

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
      const parts = customDate.split('-').map(Number);
      const d = new Date(parts[0], parts[1] - 1, parts[2]);
      d.setDate(d.getDate() + days);
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      const nextDate = `${y}-${m}-${day}`;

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
    setSelectedDoctor('all');
    setPaymentFilter('all');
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

      return true;
    });
  }, [appointments, searchQuery, statusFilter, selectedDoctor, paymentFilter]);

  // Live KPI counts
  const totalCount = appointments.length;
  const checkedInCount = appointments.filter((a) => a.status === 'Checked In').length;
  const waitingCount = appointments.filter((a) => a.status === 'Scheduled' || a.status === 'Open').length;
  const completedCount = appointments.filter((a) => a.status === 'Closed').length;
  const noShowCount = appointments.filter((a) => a.status === 'No-Show').length;
  const cancelledCount = appointments.filter((a) => a.status === 'Cancelled').length;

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
                  {defaults.activePractitioners.map((doc) => (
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
                  <input
                    type="date"
                    value={customDate}
                    onChange={handleCustomDateChange}
                    className="h-8 w-[118px] bg-transparent text-xs font-mono font-bold text-slate-800 focus:outline-none cursor-pointer text-center"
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

              {/* New Appointment CTA */}
              {onBookNewClick && (
                <Button
                  variant="default"
                  size="sm"
                  onClick={onBookNewClick}
                  className="h-10 px-3.5 rounded-xl text-xs font-bold gap-1.5 shadow-xs bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  <span>حجز موعد</span>
                </Button>
              )}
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
                ] as const
              ).map((tab) => {
                const isSelected = statusFilter === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => {
                      setStatusFilter(tab.key);
                      setActiveCardFilter(tab.key === 'all' ? null : tab.key);
                    }}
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

          {/* Row 3: Financial Payment Filter Tabs */}
          <div className="flex items-center gap-1.5 flex-wrap text-xs pt-2.5 border-t border-slate-100/80">
            <span className="text-slate-500 font-bold text-xs ms-1 flex items-center gap-1">
              <Coins className="w-3.5 h-3.5 text-emerald-600" />
              <span>حالة السداد:</span>
            </span>
            {(
              [
                { key: 'all', label: 'الكل' },
                { key: 'Paid', label: 'مسدد بالكامل' },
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
        </CardContent>
      </Card>

      {/* ── Appointments Table / View ── */}
      <Card className="bg-white border-slate-200/90 shadow-xs overflow-hidden">
        <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 p-6 sm:p-7 pb-5 sm:pb-6">
          <div className="space-y-1.5">
            <CardTitle className="text-lg font-bold text-slate-900 flex items-center gap-2.5 leading-snug">
              <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 border border-emerald-100/80 flex items-center justify-center shrink-0">
                <CalendarDays className="w-4.5 h-4.5" />
              </div>
              <span>سجل المواعيد والحجوزات</span>
            </CardTitle>
            <CardDescription className="text-xs sm:text-sm text-slate-500 leading-relaxed max-w-xl">
              إدارة تدفق المرضى، تحديث الحالات، ومتابعة الحضور الميداني
            </CardDescription>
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
                    <TableHead className="py-4 px-4 text-xs font-bold text-slate-700 tracking-normal leading-normal">ملاحظات</TableHead>
                    <TableHead className="py-4 pl-6 text-left text-xs font-bold text-slate-700 tracking-normal leading-normal">الإجراء</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody className="divide-y divide-slate-100">
                  {filteredAppointments.map((appt) => {
                    const isCheckedIn = appt.status === 'Checked In';
                    const isInExamination = appt.status === 'In Examination';
                    const isClosed = appt.status === 'Closed';
                    const isNoShow = appt.status === 'No-Show';
                    const isCancelled = appt.status === 'Cancelled';

                    return (
                      <TableRow
                        key={appt.id}
                        className={cn(
                          'hover:bg-slate-50/80 transition-colors',
                          isInExamination && 'bg-blue-50/30',
                          isCheckedIn && 'bg-amber-50/20'
                        )}
                      >
                        {/* Queue Token */}
                        <TableCell className="py-4.5 pr-6">
                          {appt.queueSequence ? (
                            <span className="inline-flex items-center justify-center w-8 h-8 rounded-xl font-mono font-bold text-xs bg-emerald-100 text-emerald-900 border border-emerald-300 shadow-2xs">
                              #{appt.queueSequence}
                            </span>
                          ) : (
                            <span className="inline-flex items-center justify-center w-8 h-8 rounded-xl font-mono text-xs text-slate-400 bg-slate-100 border border-slate-200">
                              —
                            </span>
                          )}
                        </TableCell>

                        {/* Patient Details */}
                        <TableCell className="py-4.5 px-4 font-medium">
                          <div className="font-bold text-sm text-slate-900 leading-snug">{appt.patientName}</div>
                          <div className="text-xs text-slate-500 font-mono mt-1 leading-normal">{appt.patientId}</div>
                        </TableCell>

                        {/* Appointment Time & Date */}
                        <TableCell className="py-4.5 px-4">
                          <div className="flex items-center gap-1.5 font-mono text-emerald-800 font-bold text-xs leading-normal">
                            <Clock className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                            <span>{formatTime12h(appt.appointmentTime, { locale: 'ar', fallback: '--:--' })}</span>
                          </div>
                          <div className="text-xs text-slate-500 font-mono mt-1 leading-normal">
                            {appt.appointmentDate}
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
                          <div className="text-xs font-semibold text-slate-900 leading-snug">
                            {appt.billingItem || appt.appointmentType || 'كشف عيادة'}
                          </div>
                          <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                            <Badge
                              variant="outline"
                              onClick={() => setPayingAppointment(appt)}
                              className={cn(
                                'font-mono text-[10px] font-bold px-2 py-0.5 cursor-pointer transition-transform hover:scale-105',
                                appt.paymentStatus === 'Paid' && 'border-emerald-500 bg-emerald-50 text-emerald-800',
                                appt.paymentStatus === 'Partially Paid' && 'border-blue-500 bg-blue-50 text-blue-800',
                                (appt.paymentStatus === 'Unpaid' || !appt.paymentStatus) && 'border-amber-500 bg-amber-50 text-amber-800',
                                appt.paymentStatus === 'Insurance' && 'border-indigo-500 bg-indigo-50 text-indigo-800',
                                appt.paymentStatus === 'Free' && 'border-purple-500 bg-purple-50 text-purple-800'
                              )}
                              title="اضغط لتفاصيل وسداد الرسوم"
                            >
                              {appt.paymentStatus === 'Paid' && 'مدفوع ✓'}
                              {appt.paymentStatus === 'Partially Paid' && `جزئي (${appt.paidAmount || 0} ج.م)`}
                              {(appt.paymentStatus === 'Unpaid' || !appt.paymentStatus) && 'مستحق السداد'}
                              {appt.paymentStatus === 'Insurance' && 'تأمين طبي'}
                              {appt.paymentStatus === 'Free' && 'مجاني'}
                            </Badge>
                            {appt.paymentStatus !== 'Paid' && appt.paymentStatus !== 'Free' && (
                              <button
                                type="button"
                                onClick={() => setPayingAppointment(appt)}
                                className="p-1 rounded-md text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 transition-colors cursor-pointer"
                                title="تحصيل الرسوم الآن"
                                aria-label={`تحصيل رسوم الموعد للمريض ${appt.patientName}`}
                              >
                                <Coins className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </TableCell>

                        {/* Status Badge */}
                        <TableCell className="py-4.5 px-4">
                          <Badge
                            variant={isInExamination ? 'default' : isCheckedIn ? 'secondary' : 'outline'}
                            className={cn(
                              'text-xs font-semibold px-3 py-1 rounded-lg shadow-2xs leading-normal',
                              isInExamination && 'bg-blue-600 text-white border-transparent',
                              isCheckedIn && 'bg-amber-100 text-amber-900 border-amber-300',
                              isClosed && 'bg-slate-100 text-slate-700 border-slate-300',
                              (appt.status === 'Scheduled' || appt.status === 'Open') &&
                                'bg-slate-50 text-slate-700 border-slate-200',
                              isNoShow && 'bg-rose-50 text-rose-800 border-rose-300',
                              isCancelled && 'bg-red-50 text-red-700 border-red-300'
                            )}
                          >
                            {isInExamination
                              ? 'في الكشف الآن'
                              : isCheckedIn
                              ? 'في صالة الانتظار'
                              : appt.status === 'Scheduled' || appt.status === 'Open'
                              ? 'مجدول'
                              : isClosed
                              ? 'مكتمل'
                              : isNoShow
                              ? 'لم يحضر'
                              : isCancelled
                              ? 'ملغي'
                              : appt.status}
                          </Badge>
                        </TableCell>

                        {/* Notes */}
                        <TableCell className="py-4.5 px-4 text-slate-500 text-xs leading-relaxed max-w-[170px] truncate">
                          {appt.notes || '—'}
                        </TableCell>

                        {/* Quick Action Button */}
                        <TableCell className="py-4.5 pl-6 text-left">
                          <AppointmentStatusBtn
                            appointmentId={appt.id}
                            currentStatus={appt.status}
                            onStatusChange={(newStatus) => {
                              setAppointments((prev) =>
                                prev.map((a) => (a.id === appt.id ? { ...a, status: newStatus } : a))
                              );
                            }}
                            onError={(err) => setStatusErrorNotice(err)}
                          />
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
          <Dialog.Overlay className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-full max-w-lg -translate-x-1/2 -translate-y-1/2 p-4 focus:outline-none">
            {payingAppointment && (
              <FinancialPaymentControl
                mode="collection"
                serviceFeeGross={payingAppointment.grossFee ?? payingAppointment.netAmount ?? 500}
                initialSnapshot={{
                  serviceFeeGross: payingAppointment.grossFee ?? payingAppointment.netAmount ?? 500,
                  discountAmount: payingAppointment.discountAmount ?? 0,
                  netAmount: payingAppointment.netAmount ?? payingAppointment.grossFee ?? 500,
                  paidAmount: payingAppointment.paidAmount ?? 0,
                  paymentStatus: payingAppointment.paymentStatus,
                }}
                appointmentId={payingAppointment.id}
                patientId={payingAppointment.patientId}
                patientName={payingAppointment.patientName}
                onCancel={() => setPayingAppointment(null)}
                onPaymentSuccess={(receipt) => {
                  setAppointments((prev) =>
                    prev.map((a) =>
                      a.id === payingAppointment.id
                        ? {
                            ...a,
                            paidAmount: receipt.paidAmount,
                            paymentStatus: receipt.paymentStatus,
                            paymentMode: receipt.paymentMode,
                          }
                        : a
                    )
                  );
                  const pName = payingAppointment.patientName;
                  setPayingAppointment(null);
                  setPaymentSuccessNotice(`تم تسجيل تحصيل ${receipt.paidAmount} ج.م بنجاح للمريض ${pName}`);
                  setTimeout(() => setPaymentSuccessNotice(null), 5000);
                }}
              />
            )}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
