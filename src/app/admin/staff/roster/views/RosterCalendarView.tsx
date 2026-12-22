'use client';

import React, { useState, useMemo, useCallback } from 'react';
import {
  Calendar as CalendarIcon,
  Coffee,
  Clock,
  User,
  Sparkles,
  ChevronRight,
  ChevronLeft,
  Layers,
  Edit3,
  Eye,
  CheckCircle2,
  CalendarDays,
  Search,
  Palmtree,
  Maximize2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ROSTER_COPY_AR } from '@/copy/roster.ar';
import { BreakTimeModal } from '@/components/admin/roster/BreakTimeModal';
import { BulkHolidayAssignModal } from '@/components/admin/roster/BulkHolidayAssignModal';
import { DefineScheduleModal } from '@/components/admin/roster/DefineScheduleModal';
import { ViewScheduleModal } from '@/components/admin/roster/ViewScheduleModal';
import { RosterDayDetailsModal } from '@/components/admin/roster/RosterDayDetailsModal';
import { resolveHolidayForDate } from '@/modules/roster/domain/holiday-resolver';
import { formatStaffDisplayName } from '@/modules/roster/domain/schedule-formatter';
import { formatTimeRange12h } from '@/lib/formatters/time';
import { resolvePractitionerFromStaff } from '@/modules/roster/domain/practitioner-staff-mapper';
import { getAllStaffSchedulesAction } from '@/modules/roster/application/staff-schedule.action';
import type { StaffUserItem } from '@/modules/auth/domain/staff-directory.types';
import type {
  HolidayListDoc,
  LeaveApplication,
  DelayPermission,
  RosterStaff,
  StaffWeeklySchedule,
} from '@/modules/roster/domain/roster.types';

interface RosterCalendarViewProps {
  staffList: StaffUserItem[];
  holidayLists: HolidayListDoc[];
  leaveApplications?: LeaveApplication[];
  delayPermissions?: DelayPermission[];
  initialSchedulesMap?: Record<string, StaffWeeklySchedule>;
}

type RosterViewMode = 'calendar' | 'runningInstance' | 'directory';
type CalendarResolution = 'month' | 'week' | 'day';

const DAYS_AR = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

const MONTH_NAMES_AR = [
  'يناير',
  'فبراير',
  'مارس',
  'أبريل',
  'مايو',
  'يونيو',
  'يوليو',
  'أغسطس',
  'سبتمبر',
  'أكتوبر',
  'نوفمبر',
  'ديسمبر',
];

export function RosterCalendarView({
  staffList,
  holidayLists,
  leaveApplications = [],
  delayPermissions = [],
  initialSchedulesMap = {},
}: RosterCalendarViewProps) {
  const [viewMode, setViewMode] = useState<RosterViewMode>('calendar');
  const [calendarResolution, setCalendarResolution] = useState<CalendarResolution>('month');
  const [schedulesMap, setSchedulesMap] = useState<Record<string, StaffWeeklySchedule>>(initialSchedulesMap);

  const refreshSchedules = useCallback(async () => {
    const res = await getAllStaffSchedulesAction(staffList.map((s) => s.userId));
    if (res.success && res.schedulesMap) {
      setSchedulesMap(res.schedulesMap);
    }
  }, [staffList]);

  // Filters
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [staffFilter, setStaffFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Modals state
  const [selectedDoctorForBreak, setSelectedDoctorForBreak] = useState<{
    id: string;
    name: string;
  } | null>(null);
  const [scheduleModalTarget, setScheduleModalTarget] = useState<StaffUserItem | null>(null);
  const [viewScheduleTarget, setViewScheduleTarget] = useState<StaffUserItem | null>(null);
  const [isBulkHolidayOpen, setIsBulkHolidayOpen] = useState(false);
  const [selectedDateForDetails, setSelectedDateForDetails] = useState<string | null>(null);

  // Calendar date cursor
  const [currentDate, setCurrentDate] = useState(() => new Date());

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth(); // 0-indexed

  // Filtered staff list based on role, individual staff, and search query
  const filteredStaff = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return staffList.filter((s) => {
      const matchRole = roleFilter === 'all' || s.roleId === roleFilter;
      const matchStaff = staffFilter === 'all' || s.userId === staffFilter;
      const matchSearch =
        !q ||
        s.fullName.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q) ||
        s.roleId.toLowerCase().includes(q);
      return matchRole && matchStaff && matchSearch;
    });
  }, [staffList, roleFilter, staffFilter, searchQuery]);

  // Convert StaffUserItem to RosterStaff for modals
  const rosterStaffList: RosterStaff[] = useMemo(() => {
    return staffList.map((s) => ({
      id: s.userId,
      email: s.email,
      fullName: s.fullName,
      role: (s.roleId as RosterStaff['role']) || 'staff',
      practitionerId: s.practitionerId || resolvePractitionerFromStaff(s.userId, staffList) || null,
      active: s.active,
    }));
  }, [staffList]);

  // Month days calculation
  const calendarMonthDays = useMemo(() => {
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const startingDayOfWeek = firstDay.getDay(); // 0 = Sunday
    const totalDays = lastDay.getDate();

    const days: Array<{
      dateStr: string;
      dayNum: number;
      isCurrentMonth: boolean;
      isToday: boolean;
      dayOfWeek: number;
    }> = [];

    const today = new Date();
    const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

    // Previous month padding
    const prevMonthLastDay = new Date(year, month, 0).getDate();
    for (let i = startingDayOfWeek - 1; i >= 0; i--) {
      const day = prevMonthLastDay - i;
      const prevDate = new Date(year, month - 1, day);
      const iso = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      days.push({
        dateStr: iso,
        dayNum: day,
        isCurrentMonth: false,
        isToday: iso === todayStr,
        dayOfWeek: prevDate.getDay(),
      });
    }

    // Current month days
    for (let day = 1; day <= totalDays; day++) {
      const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const d = new Date(year, month, day);
      days.push({
        dateStr: iso,
        dayNum: day,
        isCurrentMonth: true,
        isToday: iso === todayStr,
        dayOfWeek: d.getDay(),
      });
    }

    // Next month padding to complete 35 or 42 grid
    const remaining = (7 - (days.length % 7)) % 7;
    for (let i = 1; i <= remaining; i++) {
      const nextDate = new Date(year, month + 1, i);
      const iso = `${nextDate.getFullYear()}-${String(nextDate.getMonth() + 1).padStart(2, '0')}-${String(i).padStart(2, '0')}`;
      days.push({
        dateStr: iso,
        dayNum: i,
        isCurrentMonth: false,
        isToday: iso === todayStr,
        dayOfWeek: nextDate.getDay(),
      });
    }

    return days;
  }, [year, month]);

  // Week days calculation around currentDate
  const calendarWeekDays = useMemo(() => {
    const d = new Date(currentDate);
    const dayOfWeek = d.getDay(); // 0 = Sun
    // Set to start of week (Sunday)
    d.setDate(d.getDate() - dayOfWeek);

    const week: Array<{
      dateStr: string;
      dayNum: number;
      dayName: string;
      isToday: boolean;
      dayOfWeek: number;
    }> = [];

    const today = new Date();
    const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

    for (let i = 0; i < 7; i++) {
      const current = new Date(d);
      current.setDate(d.getDate() + i);
      const iso = `${current.getFullYear()}-${String(current.getMonth() + 1).padStart(2, '0')}-${String(current.getDate()).padStart(2, '0')}`;
      week.push({
        dateStr: iso,
        dayNum: current.getDate(),
        dayName: DAYS_AR[i] || '',
        isToday: iso === todayStr,
        dayOfWeek: i,
      });
    }
    return week;
  }, [currentDate]);

  // Navigate calendar
  const handlePrev = () => {
    if (calendarResolution === 'month') {
      setCurrentDate(new Date(year, month - 1, 1));
    } else if (calendarResolution === 'week') {
      const d = new Date(currentDate);
      d.setDate(d.getDate() - 7);
      setCurrentDate(d);
    } else {
      const d = new Date(currentDate);
      d.setDate(d.getDate() - 1);
      setCurrentDate(d);
    }
  };

  const handleNext = () => {
    if (calendarResolution === 'month') {
      setCurrentDate(new Date(year, month + 1, 1));
    } else if (calendarResolution === 'week') {
      const d = new Date(currentDate);
      d.setDate(d.getDate() + 7);
      setCurrentDate(d);
    } else {
      const d = new Date(currentDate);
      d.setDate(d.getDate() + 1);
      setCurrentDate(d);
    }
  };

  const handleToday = () => {
    setCurrentDate(new Date());
  };

  const selectedDayIso = `${currentDate.getFullYear()}-${String(currentDate.getMonth() + 1).padStart(2, '0')}-${String(currentDate.getDate()).padStart(2, '0')}`;

  return (
    <div className="space-y-4" dir="rtl">
      {/* Top Controls & View Mode Tabs */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 p-3.5 rounded-2xl bg-white border border-slate-200/80 shadow-2xs">
        {/* View Mode Switcher (Renamed as requested) */}
        <div className="flex items-center gap-1.5 p-1 rounded-xl bg-slate-100 border border-slate-200/60">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setViewMode('calendar')}
            className={`h-8 px-3 text-xs font-bold gap-1.5 rounded-lg transition-all ${
              viewMode === 'calendar'
                ? 'bg-white text-purple-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <CalendarDays className="w-3.5 h-3.5 text-purple-600" />
            <span>{ROSTER_COPY_AR.calendarView.modes.calendar}</span>
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setViewMode('runningInstance')}
            className={`h-8 px-3 text-xs font-bold gap-1.5 rounded-lg transition-all ${
              viewMode === 'runningInstance'
                ? 'bg-white text-purple-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Clock className="w-3.5 h-3.5 text-emerald-600" />
            <span>{ROSTER_COPY_AR.calendarView.modes.runningInstance}</span>
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setViewMode('directory')}
            className={`h-8 px-3 text-xs font-bold gap-1.5 rounded-lg transition-all ${
              viewMode === 'directory'
                ? 'bg-white text-purple-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Layers className="w-3.5 h-3.5 text-slate-600" />
            <span>{ROSTER_COPY_AR.calendarView.modes.directory}</span>
          </Button>
        </div>

        {/* Filters Toolbar */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Live Search Input */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute right-2.5 top-2.5 text-slate-400 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={ROSTER_COPY_AR.calendarView.searchPlaceholder}
              className="h-8 pr-8 pl-3 rounded-xl border border-slate-200 text-xs bg-white text-slate-700 focus:outline-none focus:ring-1 focus:ring-purple-500 font-medium w-[150px] sm:w-[180px]"
            />
          </div>

          {/* Role Filter */}
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="h-8 px-2.5 rounded-xl border border-slate-200 text-xs bg-white text-slate-700 focus:outline-none focus:ring-1 focus:ring-purple-500 font-medium max-w-[150px]"
          >
            <option value="all">{ROSTER_COPY_AR.calendarView.roleOptions.all}</option>
            <option value="dietitian">{ROSTER_COPY_AR.calendarView.roleOptions.dietitian}</option>
            <option value="receptionist">{ROSTER_COPY_AR.calendarView.roleOptions.receptionist}</option>
            <option value="nurse">{ROSTER_COPY_AR.calendarView.roleOptions.nurse}</option>
            <option value="accountant">{ROSTER_COPY_AR.calendarView.roleOptions.accountant}</option>
          </select>

          {/* Individual Staff Filter */}
          <select
            value={staffFilter}
            onChange={(e) => setStaffFilter(e.target.value)}
            className="h-8 px-2.5 rounded-xl border border-slate-200 text-xs bg-white text-slate-700 focus:outline-none focus:ring-1 focus:ring-purple-500 font-medium max-w-[150px]"
          >
            <option value="all">جميع الموظفين</option>
            {staffList.map((s) => (
              <option key={s.userId} value={s.userId}>
                {formatStaffDisplayName(s.fullName)}
              </option>
            ))}
          </select>

          {/* Bulk Holiday Assign Button */}
          <Button
            type="button"
            size="sm"
            onClick={() => setIsBulkHolidayOpen(true)}
            className="bg-purple-600 hover:bg-purple-700 text-white text-xs gap-1.5 h-8 px-3 rounded-xl"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{ROSTER_COPY_AR.holidays.bulkApplyBtn}</span>
          </Button>
        </div>
      </div>

      {/* ======================================================== */}
      {/* MODE 1: MULTI-SCALE CALENDAR PLANNER (مخطط التقويم)     */}
      {/* ======================================================== */}
      {viewMode === 'calendar' && (
        <div className="p-4 rounded-2xl bg-white border border-slate-200/80 shadow-2xs space-y-4">
          {/* Calendar Toolbar with Sub-View Switcher (شهري / أسبوعي / يومي) */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handlePrev}
                className="h-8 w-8 p-0 rounded-lg"
              >
                <ChevronRight className="w-4 h-4" />
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleNext}
                className="h-8 w-8 p-0 rounded-lg"
              >
                <ChevronLeft className="w-4 h-4" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleToday}
                className="h-8 px-2.5 text-xs text-purple-700 hover:bg-purple-50 rounded-lg font-bold"
              >
                اليوم
              </Button>

              <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2 mr-2">
                <CalendarIcon className="w-4 h-4 text-purple-600" />
                <span>
                  {calendarResolution === 'day'
                    ? `${DAYS_AR[currentDate.getDay()]}، ${selectedDayIso}`
                    : `${MONTH_NAMES_AR[month]} ${year}`}
                </span>
              </h3>
            </div>

            {/* Resolution Switcher (شهري / أسبوعي / يومي) */}
            <div className="flex items-center gap-1 p-0.5 rounded-lg bg-slate-100 border border-slate-200/60 self-start sm:self-auto">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setCalendarResolution('month')}
                className={`h-7 px-2.5 text-xs font-bold rounded-md transition-all ${
                  calendarResolution === 'month'
                    ? 'bg-white text-purple-700 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {ROSTER_COPY_AR.calendarView.resolutions.month}
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setCalendarResolution('week')}
                className={`h-7 px-2.5 text-xs font-bold rounded-md transition-all ${
                  calendarResolution === 'week'
                    ? 'bg-white text-purple-700 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {ROSTER_COPY_AR.calendarView.resolutions.week}
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setCalendarResolution('day')}
                className={`h-7 px-2.5 text-xs font-bold rounded-md transition-all ${
                  calendarResolution === 'day'
                    ? 'bg-white text-purple-700 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {ROSTER_COPY_AR.calendarView.resolutions.day}
              </Button>
            </div>
          </div>

          {/* RESOLUTION 1: MONTH VIEW */}
          {calendarResolution === 'month' && (
            <div className="space-y-2">
              {/* Calendar 7-Day Header */}
              <div className="grid grid-cols-7 gap-1 text-center font-bold text-[11px] text-slate-500 pb-1">
                {DAYS_AR.map((dayName) => (
                  <div key={dayName} className="py-1">
                    {dayName}
                  </div>
                ))}
              </div>

              {/* Calendar Month Grid */}
              <div className="grid grid-cols-7 gap-1.5">
                {calendarMonthDays.map((cell) => {
                  const holidayInfo = resolveHolidayForDate(cell.dateStr);

                  const workingStaffForDay = filteredStaff.filter((s) => {
                    const sched = schedulesMap[s.userId];
                    if (!sched) return cell.dayOfWeek !== 5;
                    const dayConf = sched.days.find((d) => d.dayNumber === cell.dayOfWeek);
                    return dayConf ? dayConf.isWorkingDay : cell.dayOfWeek !== 5;
                  });

                  return (
                    <div
                      key={cell.dateStr}
                      onClick={() => setSelectedDateForDetails(cell.dateStr)}
                      className={`min-h-[108px] p-2 rounded-xl border flex flex-col justify-between transition-all cursor-pointer group hover:shadow-xs hover:border-purple-300 ${
                        cell.isToday
                          ? 'border-purple-300 bg-purple-50/30 ring-1 ring-purple-200'
                          : cell.isCurrentMonth
                          ? 'bg-white border-slate-200/70'
                          : 'bg-slate-50/50 border-slate-100 text-slate-400'
                      }`}
                    >
                      {/* Top Header of Cell */}
                      <div className="flex items-center justify-between gap-1">
                        <span
                          className={`text-xs font-mono font-bold ${
                            cell.isToday
                              ? 'w-6 h-6 rounded-full bg-purple-600 text-white flex items-center justify-center shadow-2xs'
                              : cell.isCurrentMonth
                              ? 'text-slate-800'
                              : 'text-slate-400'
                          }`}
                        >
                          {cell.dayNum}
                        </span>

                        {holidayInfo.isHoliday && (
                          <Badge
                            variant="outline"
                            className="text-[9px] py-0 px-1 border-amber-300 text-amber-700 bg-amber-50 truncate max-w-[85px]"
                          >
                            عطلة رسمية
                          </Badge>
                        )}
                      </div>

                      {/* Content / Working Staff */}
                      <div className="mt-1 space-y-1 overflow-hidden">
                        {holidayInfo.isHoliday ? (
                          <div className="text-[10px] text-amber-800 font-medium truncate bg-amber-50/80 p-1 rounded-md border border-amber-100">
                            {holidayInfo.holidayName}
                          </div>
                        ) : workingStaffForDay.length === 0 ? (
                          <div className="text-[10px] text-slate-400 font-medium italic bg-slate-100/70 p-1 rounded-md text-center">
                            عطلة أسبوعية
                          </div>
                        ) : (
                          <div className="space-y-1">
                            {workingStaffForDay.slice(0, 2).map((s) => {
                              const displayName = formatStaffDisplayName(s.fullName);
                              const sched = schedulesMap[s.userId];
                              const dayConf = sched?.days.find((d) => d.dayNumber === cell.dayOfWeek);
                              const sortedPeriods = dayConf?.periods && dayConf.periods.length > 0
                                ? [...dayConf.periods].sort((a, b) => a.fromTime.localeCompare(b.fromTime))
                                : null;
                              const timingLabel =
                                sortedPeriods && sortedPeriods.length > 1
                                  ? sortedPeriods.map((p) => `${p.fromTime.slice(0, 2)}-${p.toTime.slice(0, 2)}`).join(' | ')
                                  : sortedPeriods && sortedPeriods.length === 1
                                  ? `${sortedPeriods[0].fromTime.slice(0, 2)}-${sortedPeriods[0].toTime.slice(0, 2)}`
                                  : `${(dayConf?.fromTime || '09:00').slice(0, 2)}-${(dayConf?.toTime || '17:00').slice(0, 2)}`;

                              return (
                                <div
                                  key={s.userId}
                                  className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-100 truncate flex items-center justify-between gap-1"
                                >
                                  <span className="truncate font-medium">{displayName}</span>
                                  <span
                                    className="font-mono text-[9px] text-emerald-600 shrink-0"
                                    dir="ltr"
                                  >
                                    {timingLabel}
                                  </span>
                                </div>
                              );
                            })}
                            {workingStaffForDay.length > 2 && (
                              <div className="text-[9px] text-purple-600 font-bold text-center group-hover:underline">
                                +{workingStaffForDay.length - 2} آخرين
                              </div>
                            )}
                          </div>
                        )}
                      </div>

                      <div className="text-[9px] text-slate-400 font-mono mt-1 text-left flex items-center justify-between">
                        <span>{cell.dateStr.slice(5)}</span>
                        <Maximize2 className="w-2.5 h-2.5 opacity-0 group-hover:opacity-100 text-purple-600 transition-opacity" />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* RESOLUTION 2: WEEK VIEW (أسبوعي) */}
          {calendarResolution === 'week' && (
            <div className="grid grid-cols-1 md:grid-cols-7 gap-2.5">
              {calendarWeekDays.map((day) => {
                const holidayInfo = resolveHolidayForDate(day.dateStr);
                const isFriday = day.dayOfWeek === 5;

                return (
                  <div
                    key={day.dateStr}
                    onClick={() => setSelectedDateForDetails(day.dateStr)}
                    className={`min-h-[340px] p-3 rounded-xl border flex flex-col justify-between transition-all cursor-pointer hover:shadow-sm hover:border-purple-300 ${
                      day.isToday
                        ? 'bg-purple-50/20 border-purple-300 ring-1 ring-purple-200'
                        : 'bg-white border-slate-200/80'
                    }`}
                  >
                    <div>
                      {/* Day Header */}
                      <div className="flex items-center justify-between border-b border-slate-100 pb-2 mb-2">
                        <div>
                          <h4 className="text-xs font-bold text-slate-900">{day.dayName}</h4>
                          <span className="text-[10px] font-mono text-slate-400">
                            {day.dateStr.slice(5)}
                          </span>
                        </div>
                        <span
                          className={`text-xs font-mono font-bold ${
                            day.isToday
                              ? 'w-6 h-6 rounded-full bg-purple-600 text-white flex items-center justify-center'
                              : 'text-slate-700'
                          }`}
                        >
                          {day.dayNum}
                        </span>
                      </div>

                      {/* Day Content */}
                      {holidayInfo.isHoliday ? (
                        <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-xs">
                          <div className="font-bold flex items-center gap-1">
                            <Palmtree className="w-3.5 h-3.5 text-amber-600" />
                            <span>عطلة رسمية</span>
                          </div>
                          <p className="text-[11px] mt-1 text-amber-800">
                            {holidayInfo.holidayName}
                          </p>
                        </div>
                      ) : isFriday ? (
                        <div className="p-2.5 rounded-lg bg-slate-100/70 border border-slate-200 text-slate-500 text-xs text-center font-medium">
                          عطلة أسبوعية (الجمعة)
                        </div>
                      ) : (
                        <div className="space-y-1.5">
                          {filteredStaff.map((s) => {
                            const displayName = formatStaffDisplayName(s.fullName);
                            const isDoc = s.roleId === 'dietitian';
                            return (
                              <div
                                key={s.userId}
                                className="p-1.5 rounded-lg bg-slate-50 border border-slate-100 text-xs space-y-1 hover:bg-emerald-50/60 transition-colors"
                              >
                                <div className="flex items-center justify-between gap-1">
                                  <span className="font-bold text-slate-800 text-[11px] truncate">
                                    {displayName}
                                  </span>
                                  <Badge
                                    variant="outline"
                                    className="text-[9px] py-0 px-1 border-purple-200 text-purple-700 bg-purple-50"
                                  >
                                    {s.roleId}
                                  </Badge>
                                </div>
                                <div className="text-[10px] font-sans text-emerald-800 font-semibold">
                                  {formatTimeRange12h('09:00', '17:00', {
                                    locale: 'ar',
                                    padZero: true,
                                  })}
                                </div>
                                {isDoc && (
                                  <span className="text-[9px] text-amber-700 flex items-center gap-0.5">
                                    <Coffee className="w-2.5 h-2.5" />
                                    <span>استراحة صلاة</span>
                                  </span>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    <div className="pt-2 border-t border-slate-100 text-[10px] text-purple-600 font-bold text-center">
                      عرض تفاصيل اليوم ↗
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* RESOLUTION 3: DAY VIEW (يومي) */}
          {calendarResolution === 'day' && (
            <div className="space-y-4">
              <div className="p-3 rounded-xl bg-purple-50/50 border border-purple-100 flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-bold text-purple-900">
                    جدول تشغيل يوم {DAYS_AR[currentDate.getDay()]} ({selectedDayIso})
                  </h4>
                  <p className="text-[11px] text-purple-700">
                    عرض تفصيلي لجميع فترات العمل واستراحات الطاقم الطبي والإداري
                  </p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setSelectedDateForDetails(selectedDayIso)}
                  className="text-xs border-purple-200 text-purple-700 bg-white"
                >
                  فتح بطاقة اليوم الكاملة
                </Button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {filteredStaff.map((staff) => {
                  const displayName = formatStaffDisplayName(staff.fullName);
                  const sched = schedulesMap[staff.userId];
                  const dayConf = sched?.days.find((d) => d.dayNumber === currentDate.getDay());
                  const isWorking = dayConf ? dayConf.isWorkingDay : currentDate.getDay() !== 5;
                  const dayBreaks = dayConf?.periods?.flatMap((p) => p.breaks || []) || [];

                  return (
                    <div
                      key={staff.userId}
                      className="p-3.5 rounded-xl border border-slate-200 bg-white shadow-2xs space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <div className="w-8 h-8 rounded-lg bg-purple-50 text-purple-700 font-bold flex items-center justify-center text-xs border border-purple-100">
                            {displayName.charAt(0)}
                          </div>
                          <div>
                            <h5 className="text-xs font-bold text-slate-900">{displayName}</h5>
                            <span className="text-[10px] text-slate-400 font-mono">
                              {staff.email}
                            </span>
                          </div>
                        </div>
                        <Badge
                          variant="outline"
                          className="text-[9px] py-0.5 px-1.5 border-purple-200 text-purple-700 bg-purple-50"
                        >
                          {staff.roleId}
                        </Badge>
                      </div>

                      {isWorking ? (
                        <div className="p-2 rounded-lg bg-emerald-50/60 border border-emerald-100 text-xs space-y-1.5">
                          {(() => {
                            const periods = dayConf?.periods && dayConf.periods.length > 0
                              ? [...dayConf.periods].sort((a, b) => a.fromTime.localeCompare(b.fromTime))
                              : [
                                  {
                                    id: 'def',
                                    periodName: 'وردية العمل',
                                    fromTime: dayConf?.fromTime || '09:00',
                                    toTime: dayConf?.toTime || '17:00',
                                    breaks: dayBreaks,
                                  },
                                ];

                            return periods.map((p, pIdx) => (
                              <div key={p.id || pIdx} className="space-y-1 border-b border-emerald-100/60 pb-1 last:border-b-0 last:pb-0">
                                <div className="flex items-center justify-between font-sans font-semibold text-emerald-900">
                                  <span>{p.periodName || `فترة ${pIdx + 1}`}:</span>
                                  <span className="font-mono text-[11px]" dir="ltr">
                                    {formatTimeRange12h(p.fromTime, p.toTime, { locale: 'ar', padZero: true })}
                                  </span>
                                </div>
                                {p.breaks && p.breaks.length > 0 && (
                                  <div className="space-y-0.5">
                                    {p.breaks.map((b) => (
                                      <div
                                        key={b.id}
                                        className="text-[10px] text-amber-800 flex items-center gap-1 font-sans"
                                      >
                                        <Coffee className="w-3 h-3 text-amber-600 shrink-0" />
                                        <span>
                                          استراحة:{' '}
                                          {formatTimeRange12h(b.fromTime, b.toTime, {
                                            locale: 'ar',
                                            padZero: true,
                                          })}{' '}
                                          ({b.reason || 'صلاة وغداء'})
                                        </span>
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </div>
                            ));
                          })()}
                        </div>
                      ) : (
                        <div className="p-2 rounded-lg bg-slate-50 border border-slate-200 text-xs text-center text-slate-500 font-medium">
                          عطلة أسبوعية في هذا اليوم
                        </div>
                      )}

                      <div className="flex items-center justify-end gap-1.5 pt-1">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setViewScheduleTarget(staff)}
                          className="h-7 text-[10px] gap-1 px-2 border-slate-200"
                        >
                          <Eye className="w-3 h-3 text-slate-500" />
                          <span>الجدول</span>
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setScheduleModalTarget(staff)}
                          className="h-7 text-[10px] gap-1 px-2 border-purple-200 text-purple-700"
                        >
                          <Edit3 className="w-3 h-3" />
                          <span>تعديل</span>
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ======================================================== */}
      {/* MODE 2: TODAY WORKING HOURS (مواعيد العمل)                */}
      {/* ======================================================== */}
      {viewMode === 'runningInstance' && (() => {
        const todayDayIdx = new Date().getDay();
        const onDutyCount = filteredStaff.filter((s) => {
          const sc = schedulesMap[s.userId];
          const conf = sc?.days.find((d) => d.dayNumber === todayDayIdx);
          return conf ? conf.isWorkingDay : todayDayIdx !== 5;
        }).length;
        const offDutyCount = Math.max(0, filteredStaff.length - onDutyCount);

        return (
        <div className="space-y-4">
          {/* Today KPI Gauges */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            <div className="p-3.5 rounded-2xl bg-white border border-emerald-200/80 shadow-2xs flex items-center justify-between">
              <div>
                <p className="text-[11px] text-slate-500">{ROSTER_COPY_AR.calendarView.kpis.onDuty}</p>
                <h4 className="text-xl font-bold text-emerald-700 mt-0.5">
                  {onDutyCount}
                </h4>
              </div>
              <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold">
                <CheckCircle2 className="w-5 h-5" />
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-white border border-amber-200/80 shadow-2xs flex items-center justify-between">
              <div>
                <p className="text-[11px] text-slate-500">{ROSTER_COPY_AR.calendarView.kpis.onBreak}</p>
                <h4 className="text-xl font-bold text-amber-700 mt-0.5">0</h4>
              </div>
              <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center font-bold">
                <Coffee className="w-5 h-5" />
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-white border border-cyan-200/80 shadow-2xs flex items-center justify-between">
              <div>
                <p className="text-[11px] text-slate-500">{ROSTER_COPY_AR.calendarView.kpis.delayed}</p>
                <h4 className="text-xl font-bold text-cyan-700 mt-0.5">0</h4>
              </div>
              <div className="w-9 h-9 rounded-xl bg-cyan-50 text-cyan-600 flex items-center justify-center font-bold">
                <Clock className="w-5 h-5" />
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-white border border-purple-200/80 shadow-2xs flex items-center justify-between">
              <div>
                <p className="text-[11px] text-slate-500">{ROSTER_COPY_AR.calendarView.kpis.onLeave}</p>
                <h4 className="text-xl font-bold text-purple-700 mt-0.5">0</h4>
              </div>
              <div className="w-9 h-9 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center font-bold">
                <CalendarIcon className="w-5 h-5" />
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-white border border-slate-200/80 shadow-2xs flex items-center justify-between">
              <div>
                <p className="text-[11px] text-slate-500">{ROSTER_COPY_AR.calendarView.kpis.offDuty}</p>
                <h4 className="text-xl font-bold text-slate-600 mt-0.5">{offDutyCount}</h4>
              </div>
              <div className="w-9 h-9 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center font-bold">
                <User className="w-5 h-5" />
              </div>
            </div>
          </div>

          {/* Today Timeline Strip (08:00 to 20:00) */}
          <div className="p-4 rounded-2xl bg-white border border-slate-200/80 shadow-2xs space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h4 className="text-xs font-bold text-slate-800 flex items-center gap-2">
                <Clock className="w-4 h-4 text-purple-600" />
                <span>{ROSTER_COPY_AR.calendarView.timelineHourHeader}</span>
              </h4>
              <Badge
                variant="outline"
                className="text-[10px] font-sans border-purple-200 text-purple-700 bg-purple-50 font-semibold"
              >
                {formatTimeRange12h('08:00', '20:00', { locale: 'ar', padZero: true })}
              </Badge>
            </div>

            <div className="space-y-3 pt-2">
              {filteredStaff.map((staff) => {
                const displayName = formatStaffDisplayName(staff.fullName);
                const isDoctor = staff.roleId === 'dietitian' || staff.roleId === 'admin';
                const sched = schedulesMap[staff.userId];
                const todayConfig = sched?.days.find((d) => d.dayNumber === todayDayIdx);
                const isWorkingToday = todayConfig ? todayConfig.isWorkingDay : todayDayIdx !== 5;
                const fromTime = todayConfig?.fromTime || '09:00';
                const toTime = todayConfig?.toTime || '17:00';
                const dutyLabel = isDoctor
                  ? (todayConfig?.periods?.[0]?.periodName || 'دوام العيادة والكشف')
                  : (todayConfig?.periods?.[0]?.periodName || 'وردية صباحية');

                return (
                  <div
                    key={staff.userId}
                    className="p-3 rounded-xl border border-slate-100 bg-slate-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-2.5 min-w-[200px]">
                      <div className="w-8 h-8 rounded-lg bg-purple-100 text-purple-700 flex items-center justify-center font-bold text-xs">
                        {displayName.charAt(0)}
                      </div>
                      <div>
                        <h5 className="text-xs font-bold text-slate-900">{displayName}</h5>
                        <span className="text-[10px] text-slate-400 font-mono block">
                          {staff.roleId}
                        </span>
                      </div>
                    </div>

                    {/* Timeline bar / Periods display */}
                    <div className="flex-1 flex items-center gap-2">
                      {isWorkingToday ? (
                        (() => {
                          const periods = todayConfig?.periods && todayConfig.periods.length > 0
                            ? [...todayConfig.periods].sort((a, b) => a.fromTime.localeCompare(b.fromTime))
                            : [
                                {
                                  id: 'single',
                                  periodName: dutyLabel,
                                  fromTime,
                                  toTime,
                                  breaks: [],
                                },
                              ];

                          return (
                            <div className="flex flex-wrap items-center gap-1.5 w-full">
                              {periods.map((p, pIdx) => (
                                <div
                                  key={p.id || pIdx}
                                  className="px-2 py-0.5 rounded-lg bg-emerald-50 border border-emerald-200/80 text-emerald-800 text-[10px] font-medium flex items-center gap-1 shadow-2xs"
                                >
                                  <span className="font-bold text-emerald-950">{p.periodName || `فترة ${pIdx + 1}`}:</span>
                                  <span className="font-mono font-bold" dir="ltr">
                                    {formatTimeRange12h(p.fromTime, p.toTime, { locale: 'ar', padZero: true })}
                                  </span>
                                  {p.breaks && p.breaks.length > 0 && (
                                    <span className="text-[9px] text-amber-700 bg-amber-50/80 px-1 rounded border border-amber-200/50 font-sans">
                                      (استراحة {p.breaks.map((b) => formatTimeRange12h(b.fromTime, b.toTime, { locale: 'ar', padZero: true })).join(', ')})
                                    </span>
                                  )}
                                </div>
                              ))}
                            </div>
                          );
                        })()
                      ) : (
                        <div className="w-full bg-slate-100 h-6 rounded-lg border border-slate-200/60 flex items-center justify-center text-[10px] text-slate-400 font-medium">
                          <span>عطلة أسبوعية اليوم</span>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setViewScheduleTarget(staff)}
                        className="h-7 text-[10px] gap-1 px-2 border-slate-200 hover:bg-slate-100"
                      >
                        <Eye className="w-3 h-3 text-slate-500" />
                        <span>تفاصيل</span>
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setScheduleModalTarget(staff)}
                        className="h-7 text-[10px] gap-1 px-2 border-purple-200 text-purple-700 hover:bg-purple-50"
                      >
                        <Edit3 className="w-3 h-3" />
                        <span>تعديل</span>
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
        );
      })()}

      {/* ======================================================== */}
      {/* MODE 3: OPERATING SCHEDULES DIRECTORY (جداول التشغيل)    */}
      {/* ======================================================== */}
      {viewMode === 'directory' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {filteredStaff.map((staff) => {
            const displayName = formatStaffDisplayName(staff.fullName);
            const isDoctor = staff.roleId === 'dietitian' || staff.roleId === 'admin';
            const sched = schedulesMap[staff.userId];
            const workingDays = sched ? sched.days.filter((d) => d.isWorkingDay) : [];
            const firstWork = workingDays[0];
            const periodsSummary =
              firstWork?.periods && firstWork.periods.length > 1
                ? firstWork.periods
                    .map((p) => `${p.periodName || 'فترة'}: ${formatTimeRange12h(p.fromTime, p.toTime, { locale: 'ar', padZero: true })}`)
                    .join(' | ')
                : formatTimeRange12h(firstWork?.fromTime || '09:00', firstWork?.toTime || '17:00', {
                    locale: 'ar',
                    padZero: true,
                  });
            const scheduleSummary = firstWork
              ? `${periodsSummary} (${workingDays.length} أيام)`
              : 'دوام افتراضي (09:00 ص - 05:00 م)';
            const detailLabel = isDoctor
              ? `دوام العيادة والكشف • ${scheduleSummary}`
              : scheduleSummary;

            return (
              <div
                key={staff.userId}
                className="p-4 rounded-2xl border border-slate-200 bg-white shadow-2xs hover:shadow-sm transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-xl bg-purple-50 text-purple-700 border border-purple-100 flex items-center justify-center font-bold text-xs">
                        {displayName.charAt(0) || <User className="w-4 h-4" />}
                      </div>
                      <div>
                        <h4 className="text-xs font-bold text-slate-900">{displayName}</h4>
                        <span className="text-[10px] text-slate-400 font-mono block">
                          {staff.email}
                        </span>
                      </div>
                    </div>

                    <Badge
                      variant="outline"
                      className="text-[10px] px-2 py-0 border-purple-200 text-purple-700 bg-purple-50 font-bold"
                    >
                      {staff.roleId}
                    </Badge>
                  </div>

                  <div className="mt-3.5 pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-600">
                    <span className="flex items-center gap-1">
                      <Clock className="w-3 h-3 text-slate-400" />
                      <span>الدوام المعتمد:</span>
                    </span>
                    <span className="font-semibold text-slate-800 text-right">
                      {detailLabel}
                    </span>
                  </div>
                </div>

                {/* Action buttons */}
                <div className="mt-3.5 pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-end gap-1.5">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setViewScheduleTarget(staff)}
                    className="h-7 text-[11px] gap-1 px-2 border-slate-200 text-slate-700 hover:bg-slate-50"
                  >
                    <Eye className="w-3 h-3 text-slate-500" />
                    <span>عرض الجدول</span>
                  </Button>

                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setScheduleModalTarget(staff)}
                    className="h-7 text-[11px] gap-1 px-2 border-purple-200 text-purple-700 hover:bg-purple-50"
                  >
                    <Edit3 className="w-3 h-3" />
                    <span>تعديل الدوام</span>
                  </Button>

                  {isDoctor && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        setSelectedDoctorForBreak({ id: staff.userId, name: staff.fullName })
                      }
                      className="h-7 text-[11px] gap-1 px-2 border-amber-200 text-amber-700 hover:bg-amber-50"
                    >
                      <Coffee className="w-3 h-3 text-amber-600" />
                      <span>الاستراحات</span>
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Break Time Modal */}
      {selectedDoctorForBreak && (
        <BreakTimeModal
          practitionerId={selectedDoctorForBreak.id}
          practitionerName={selectedDoctorForBreak.name}
          open={Boolean(selectedDoctorForBreak)}
          onOpenChange={(open) => {
            if (!open) setSelectedDoctorForBreak(null);
          }}
        />
      )}

      {/* Define Schedule Modal */}
      {scheduleModalTarget && (
        <DefineScheduleModal
          userId={scheduleModalTarget.userId}
          employeeId={scheduleModalTarget.userId}
          employeeName={scheduleModalTarget.fullName}
          role={scheduleModalTarget.roleId}
          practitionerId={
            scheduleModalTarget.practitionerId ||
            resolvePractitionerFromStaff(scheduleModalTarget.userId, staffList) ||
            null
          }
          open={Boolean(scheduleModalTarget)}
          onOpenChange={(open) => {
            if (!open) setScheduleModalTarget(null);
          }}
          onSaved={refreshSchedules}
        />
      )}

      {/* View Schedule Modal */}
      {viewScheduleTarget && (
        <ViewScheduleModal
          userId={viewScheduleTarget.userId}
          employeeId={viewScheduleTarget.userId}
          employeeName={viewScheduleTarget.fullName}
          email={viewScheduleTarget.email}
          role={viewScheduleTarget.roleId}
          practitionerId={
            viewScheduleTarget.practitionerId ||
            resolvePractitionerFromStaff(viewScheduleTarget.userId, staffList) ||
            null
          }
          open={Boolean(viewScheduleTarget)}
          onOpenChange={(open) => {
            if (!open) setViewScheduleTarget(null);
          }}
          onEditRequested={() => {
            const target = viewScheduleTarget;
            setViewScheduleTarget(null);
            setScheduleModalTarget(target);
          }}
        />
      )}

      {/* Day Details Modal (Interactive day click) */}
      {selectedDateForDetails && (
        <RosterDayDetailsModal
          open={Boolean(selectedDateForDetails)}
          onOpenChange={(open) => {
            if (!open) setSelectedDateForDetails(null);
          }}
          dateStr={selectedDateForDetails}
          staffList={rosterStaffList}
          schedulesMap={schedulesMap}
          holidayLists={holidayLists}
          leaveApplications={leaveApplications}
          delayPermissions={delayPermissions}
          onDefineSchedule={(staff) => {
            const found = staffList.find((s) => s.userId === staff.id);
            if (found) {
              setSelectedDateForDetails(null);
              setScheduleModalTarget(found);
            }
          }}
        />
      )}

      {/* Bulk Holiday Assign Modal */}
      <BulkHolidayAssignModal
        availableLists={holidayLists}
        open={isBulkHolidayOpen}
        onOpenChange={setIsBulkHolidayOpen}
      />
    </div>
  );
}
