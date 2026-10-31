'use client';

import React, { useState, useTransition, useMemo } from 'react';
import {
  Calendar,
  Clock,
  User,
  Phone,
  Search,
  CheckCircle2,
  AlertCircle,
  Plus,
  RefreshCw,
  X,
  Stethoscope,
  Ticket,
  CalendarDays,
  UserCheck,
  UserX,
  Filter,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Table, TableHeader, TableBody, TableHead, TableRow, TableCell } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { getClinicToday } from '@/lib/timezone';
import { AppointmentStatusBtn } from './AppointmentStatusBtn';
import { getAppointmentsListAction } from '@/actions/admin';
import type { TodayAppointmentItem } from '@/modules/admin/appointment-desk';
import type { ClinicDefaults } from '@/modules/admin/clinic-settings';

interface Props {
  initialAppointments: TodayAppointmentItem[];
  defaults: ClinicDefaults;
  onBookNewClick?: () => void;
}

type DatePreset = 'today' | 'tomorrow' | 'week' | 'all' | 'custom';
type StatusFilter = 'all' | 'Scheduled' | 'Checked In' | 'Closed' | 'Cancelled' | 'No-Show';

export function AppointmentsDirectory({ initialAppointments, defaults, onBookNewClick }: Props) {
  const [isPending, startTransition] = useTransition();
  const [appointments, setAppointments] = useState<TodayAppointmentItem[]>(initialAppointments);
  
  // Filter States
  const [searchQuery, setSearchQuery] = useState('');
  const [datePreset, setDatePreset] = useState<DatePreset>('today');
  const [customDate, setCustomDate] = useState(() => getClinicToday());
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [selectedDoctor, setSelectedDoctor] = useState<string>('all');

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

      return true;
    });
  }, [appointments, searchQuery, statusFilter, selectedDoctor]);

  // Live KPI counts
  const totalCount = appointments.length;
  const checkedInCount = appointments.filter((a) => a.status === 'Checked In').length;
  const waitingCount = appointments.filter((a) => a.status === 'Scheduled' || a.status === 'Open').length;
  const completedCount = appointments.filter((a) => a.status === 'Closed').length;
  const noShowCount = appointments.filter((a) => a.status === 'No-Show').length;
  const cancelledCount = appointments.filter((a) => a.status === 'Cancelled').length;

  return (
    <div className="space-y-6">
      {/* ── Top KPI Bar ── */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
        <div className="bg-white rounded-2xl p-4.5 border border-slate-200/90 shadow-2xs flex items-center justify-between">
          <div className="space-y-1">
            <div className="text-xs font-semibold text-slate-500 leading-normal">إجمالي المواعيد</div>
            <div className="text-2xl font-bold font-mono text-slate-900 leading-none">{totalCount}</div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
            <CalendarDays className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-emerald-50/70 rounded-2xl p-4.5 border border-emerald-200/80 shadow-2xs flex items-center justify-between">
          <div className="space-y-1">
            <div className="text-xs font-semibold text-emerald-800 leading-normal">تم الحضور (بالعيادة)</div>
            <div className="text-2xl font-bold font-mono text-emerald-950 leading-none">{checkedInCount}</div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-xs">
            <UserCheck className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-amber-50/70 rounded-2xl p-4.5 border border-amber-200/80 shadow-2xs flex items-center justify-between">
          <div className="space-y-1">
            <div className="text-xs font-semibold text-amber-800 leading-normal">في الانتظار</div>
            <div className="text-2xl font-bold font-mono text-amber-950 leading-none">{waitingCount}</div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0 shadow-xs">
            <Clock className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-blue-50/70 rounded-2xl p-4.5 border border-blue-200/80 shadow-2xs flex items-center justify-between">
          <div className="space-y-1">
            <div className="text-xs font-semibold text-blue-800 leading-normal">الكشوفات المكتملة</div>
            <div className="text-2xl font-bold font-mono text-blue-950 leading-none">{completedCount}</div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-xs">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-rose-50/70 rounded-2xl p-4.5 border border-rose-200/80 shadow-2xs flex items-center justify-between col-span-2 sm:col-span-1">
          <div className="space-y-1">
            <div className="text-xs font-semibold text-rose-800 leading-normal">غياب / لم يحضر</div>
            <div className="text-2xl font-bold font-mono text-rose-950 leading-none">{noShowCount}</div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-rose-500 text-white flex items-center justify-center shrink-0 shadow-xs">
            <UserX className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* ── Main Filter & Search Control Center ── */}
      <Card className="bg-white border-slate-200/90 shadow-xs">
        <CardContent className="p-5 sm:p-6 space-y-4.5">
          {/* Row 1: Search & Date Chips & Action */}
          <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3.5">
            {/* Search Input */}
            <div className="relative flex-1 min-w-[260px]">
              <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-3.5 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ابحث باسم المريض، كود PAT، أو رقم الهاتف..."
                className="w-full h-11 pr-11 pl-10 rounded-xl bg-slate-50/80 border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20 transition-all font-sans leading-normal"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute left-3.5 top-3.5 text-slate-400 hover:text-slate-600 transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Date Preset Buttons */}
            <div className="flex items-center gap-1.5 flex-wrap bg-slate-100/80 p-1.5 rounded-xl border border-slate-200/60">
              <button
                type="button"
                onClick={() => handleDatePreset('today')}
                className={cn(
                  'px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all leading-normal',
                  datePreset === 'today'
                    ? 'bg-white text-emerald-800 shadow-2xs font-bold'
                    : 'text-slate-600 hover:text-slate-900'
                )}
              >
                اليوم
              </button>
              <button
                type="button"
                onClick={() => handleDatePreset('tomorrow')}
                className={cn(
                  'px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all leading-normal',
                  datePreset === 'tomorrow'
                    ? 'bg-white text-emerald-800 shadow-2xs font-bold'
                    : 'text-slate-600 hover:text-slate-900'
                )}
              >
                غداً
              </button>
              <button
                type="button"
                onClick={() => handleDatePreset('week')}
                className={cn(
                  'px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all leading-normal',
                  datePreset === 'week'
                    ? 'bg-white text-emerald-800 shadow-2xs font-bold'
                    : 'text-slate-600 hover:text-slate-900'
                )}
              >
                هذا الأسبوع
              </button>
              <button
                type="button"
                onClick={() => handleDatePreset('all')}
                className={cn(
                  'px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all leading-normal',
                  datePreset === 'all'
                    ? 'bg-white text-emerald-800 shadow-2xs font-bold'
                    : 'text-slate-600 hover:text-slate-900'
                )}
              >
                كل التواريخ
              </button>
            </div>

            {/* Custom Date Input */}
            <div className="flex items-center gap-2">
              <input
                type="date"
                value={customDate}
                onChange={handleCustomDateChange}
                className="h-11 px-3.5 rounded-xl border border-slate-200 bg-white text-xs font-mono text-slate-800 focus:outline-none focus:border-emerald-600 focus:ring-1 focus:ring-emerald-500"
              />

              {/* Refresh Button */}
              <Button
                variant="outline"
                size="sm"
                onClick={() => fetchFilteredAppointments(customDate, datePreset)}
                disabled={isPending}
                className="h-11 px-3.5 rounded-xl text-slate-700 gap-2 font-medium"
                title="تحديث القائمة"
              >
                <RefreshCw className={cn('w-4 h-4', isPending && 'animate-spin text-emerald-600')} />
                <span className="hidden sm:inline text-xs leading-normal">تحديث</span>
              </Button>

              {/* New Appointment CTA */}
              {onBookNewClick && (
                <Button
                  variant="default"
                  size="sm"
                  onClick={onBookNewClick}
                  className="h-11 px-4.5 rounded-xl text-xs font-bold gap-2 shadow-xs transition-all"
                >
                  <Plus className="w-4 h-4" />
                  <span className="leading-normal">حجز موعد جديد</span>
                </Button>
              )}
            </div>
          </div>

          {/* Row 2: Status Chips & Doctor Dropdown */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pt-4.5 border-t border-slate-100">
            {/* Status Filter Tabs */}
            <div className="flex items-center gap-2.5 flex-wrap text-xs">
              <span className="text-slate-600 font-bold text-xs ms-1">الحالة:</span>
              {(
                [
                  { key: 'all', label: 'الكل' },
                  { key: 'Scheduled', label: 'في الانتظار' },
                  { key: 'Checked In', label: 'تم الحضور' },
                  { key: 'Closed', label: 'مكتمل' },
                  { key: 'No-Show', label: 'لم يحضر' },
                  { key: 'Cancelled', label: 'ملغي' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setStatusFilter(tab.key)}
                  className={cn(
                    'px-3 py-1.5 rounded-lg transition-all text-xs font-medium leading-normal',
                    statusFilter === tab.key
                      ? 'bg-slate-900 text-white font-bold shadow-2xs'
                      : 'bg-slate-100/80 text-slate-600 hover:bg-slate-200/80'
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Doctor Filter Select */}
            <div className="flex items-center gap-2.5 text-xs w-full sm:w-auto">
              <span className="text-slate-600 font-bold text-xs shrink-0">الطبيب:</span>
              <select
                value={selectedDoctor}
                onChange={(e) => setSelectedDoctor(e.target.value)}
                className="h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs text-slate-800 focus:outline-none focus:border-emerald-600 transition-colors cursor-pointer leading-normal font-medium"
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
                    const isClosed = appt.status === 'Closed';
                    const isNoShow = appt.status === 'No-Show';
                    const isCancelled = appt.status === 'Cancelled';

                    return (
                      <TableRow
                        key={appt.id}
                        className={cn(
                          'hover:bg-slate-50/80 transition-colors',
                          isCheckedIn && 'bg-emerald-50/30'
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
                            <span>{appt.appointmentTime || '--:--'}</span>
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
                          <div className="text-xs font-mono font-bold text-emerald-700 mt-1 leading-normal">
                            {appt.paidAmount !== undefined ? `${appt.paidAmount} EGP` : '—'}
                          </div>
                        </TableCell>

                        {/* Status Badge */}
                        <TableCell className="py-4.5 px-4">
                          <Badge
                            variant={isCheckedIn ? 'default' : isClosed ? 'secondary' : 'outline'}
                            className={cn(
                              'text-xs font-semibold px-3 py-1 rounded-lg shadow-2xs leading-normal',
                              isCheckedIn && 'bg-emerald-600 text-white border-transparent',
                              isClosed && 'bg-slate-100 text-slate-700 border-slate-300',
                              (appt.status === 'Scheduled' || appt.status === 'Open') &&
                                'bg-amber-50 text-amber-800 border-amber-300',
                              isNoShow && 'bg-rose-50 text-rose-800 border-rose-300',
                              isCancelled && 'bg-red-50 text-red-700 border-red-300'
                            )}
                          >
                            {isCheckedIn
                              ? 'تم الحضور'
                              : appt.status === 'Scheduled' || appt.status === 'Open'
                              ? 'في الانتظار'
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
    </div>
  );
}
