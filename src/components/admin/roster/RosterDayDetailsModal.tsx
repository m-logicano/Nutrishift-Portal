'use client';

import React from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import {
  Calendar,
  X,
  Clock,
  Coffee,
  Moon,
  Palmtree,
  Edit3,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ROSTER_COPY_AR } from '@/copy/roster.ar';
import { formatTimeRange12h, formatTime12h } from '@/lib/formatters/time';
import { formatStaffDisplayName } from '@/modules/roster/domain/schedule-formatter';
import type {
  RosterStaff,
  StaffWeeklySchedule,
  HolidayListDoc,
  LeaveApplication,
  DelayPermission,
  WorkingPeriod,
} from '@/modules/roster/domain/roster.types';

export interface RosterDayDetailsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  dateStr: string; // 'YYYY-MM-DD'
  staffList: RosterStaff[];
  schedulesMap: Record<string, StaffWeeklySchedule>;
  holidayLists: HolidayListDoc[];
  leaveApplications: LeaveApplication[];
  delayPermissions: DelayPermission[];
  onDefineSchedule?: (staff: RosterStaff) => void;
}

export function RosterDayDetailsModal({
  open,
  onOpenChange,
  dateStr,
  staffList,
  schedulesMap,
  holidayLists,
  leaveApplications,
  delayPermissions,
  onDefineSchedule,
}: RosterDayDetailsModalProps) {
  if (!dateStr) return null;

  const dateObj = new Date(dateStr);
  const dayOfWeekIndex = dateObj.getDay(); // 0 = Sun, 1 = Mon, ..., 6 = Sat
  const dayNames = [
    'الأحد',
    'الإثنين',
    'الثلاثاء',
    'الأربعاء',
    'الخميس',
    'الجمعة',
    'السبت',
  ];
  const dayNameAr = dayNames[dayOfWeekIndex] || '';

  // 1. Resolve holiday status for date
  let isHoliday = false;
  let holidayName = '';
  for (const list of holidayLists) {
    const item = list.holidays.find((h) => h.date === dateStr);
    if (item) {
      isHoliday = true;
      holidayName = item.description;
      break;
    }
  }

  // 2. Build roster status item for each staff member
  const staffBreakdown = staffList.map((staff) => {
    // Check approved leave
    const leave = leaveApplications.find(
      (l) =>
        l.employeeId === staff.id &&
        l.status === 'approved' &&
        dateStr >= l.fromDate &&
        dateStr <= l.toDate
    );

    // Check delay permission
    const delay = delayPermissions.find(
      (d) => d.employeeId === staff.id && d.date === dateStr && d.status === 'approved'
    );

    // Check schedule
    const sched = schedulesMap[staff.id];
    const dayConfig = sched?.days.find((d) => d.dayNumber === dayOfWeekIndex);
    const isScheduledWorking = dayConfig?.isWorkingDay ?? dayOfWeekIndex !== 5; // Friday default off

    let periods: WorkingPeriod[] = [];
    if (isScheduledWorking) {
      if (dayConfig?.periods && dayConfig.periods.length > 0) {
        periods = dayConfig.periods;
      } else {
        periods = [
          {
            id: 'p-def',
            periodName: 'فترة رئيسية',
            fromTime: dayConfig?.fromTime || '09:00',
            toTime: dayConfig?.toTime || '17:00',
            slotDurationMinutes: dayConfig?.slotDurationMinutes || 30,
            breaks: [],
            bookingMode: 'time_slotted',
            onlineAccess: 'all_hours',
          },
        ];
      }
    }

    // Determine status
    let status: 'on_duty' | 'on_leave' | 'holiday' | 'off_duty' | 'delayed_start' = 'on_duty';
    if (isHoliday) {
      status = 'holiday';
    } else if (leave) {
      status = 'on_leave';
    } else if (!isScheduledWorking) {
      status = 'off_duty';
    } else if (delay && delay.type === 'late_entry') {
      status = 'delayed_start';
    }

    return {
      staff,
      status,
      leave,
      delay,
      periods,
      isScheduledWorking,
    };
  });

  const onDutyCount = staffBreakdown.filter(
    (b) => b.status === 'on_duty' || b.status === 'delayed_start'
  ).length;
  const onLeaveCount = staffBreakdown.filter((b) => b.status === 'on_leave').length;
  const offDutyCount = staffBreakdown.filter((b) => b.status === 'off_duty').length;

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm animate-in fade-in" />
        <Dialog.Content
          className="fixed left-1/2 top-1/2 z-50 w-full max-w-2xl -translate-x-1/2 -translate-y-1/2 rounded-2xl bg-white p-6 shadow-2xl border border-slate-100 max-h-[90vh] overflow-y-auto"
          dir="rtl"
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-purple-50 border border-purple-200 flex items-center justify-center text-purple-600">
                <Calendar className="w-5 h-5" />
              </div>
              <div>
                <Dialog.Title className="text-base font-bold text-slate-800 flex items-center gap-2">
                  <span>{dayNameAr}</span>
                  <span className="font-mono text-purple-700 font-semibold">{dateStr}</span>
                </Dialog.Title>
                <Dialog.Description className="text-xs text-slate-500">
                  {ROSTER_COPY_AR.schedule.dayDetailsModalSubtitle}
                </Dialog.Description>
              </div>
            </div>

            <Dialog.Close asChild>
              <Button
                variant="ghost"
                size="sm"
                className="w-8 h-8 p-0 rounded-full text-slate-400"
              >
                <X className="w-4 h-4" />
              </Button>
            </Dialog.Close>
          </div>

          {/* Holiday Notice if applicable */}
          {isHoliday && (
            <div className="mt-4 p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 flex items-center gap-2.5 text-xs">
              <Palmtree className="w-4 h-4 text-amber-600 shrink-0" />
              <div>
                <span className="font-bold">عطلة رسمية: </span>
                <span>{holidayName}</span>
              </div>
            </div>
          )}

          {/* KPI Summary Strip */}
          <div className="mt-4 grid grid-cols-3 gap-2 text-center text-xs">
            <div className="p-2.5 rounded-xl bg-emerald-50/70 border border-emerald-100">
              <div className="font-bold text-emerald-800 text-base">{onDutyCount}</div>
              <div className="text-[11px] text-emerald-700">على رأس العمل</div>
            </div>
            <div className="p-2.5 rounded-xl bg-purple-50/70 border border-purple-100">
              <div className="font-bold text-purple-800 text-base">{onLeaveCount}</div>
              <div className="text-[11px] text-purple-700">في إجازات معتمدة</div>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
              <div className="font-bold text-slate-700 text-base">{offDutyCount}</div>
              <div className="text-[11px] text-slate-500">عطلة أسبوعية</div>
            </div>
          </div>

          {/* Staff Roster List */}
          <div className="mt-5 space-y-2.5">
            <h4 className="text-xs font-bold text-slate-800 flex items-center justify-between">
              <span>طاقم العيادة المناوب والمسجل</span>
              <span className="text-[11px] text-slate-400 font-normal">
                {staffBreakdown.length} عضو طاقم
              </span>
            </h4>

            <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 overflow-hidden bg-white">
              {staffBreakdown.map((item) => {
                const displayName = formatStaffDisplayName(item.staff.fullName);

                return (
                  <div
                    key={item.staff.id}
                    className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 transition-colors hover:bg-slate-50/60"
                  >
                    {/* Staff Name & Role */}
                    <div className="flex items-center gap-2.5 min-w-[170px]">
                      <div className="w-7 h-7 rounded-lg bg-purple-50 border border-purple-200 flex items-center justify-center text-purple-700 font-bold text-xs">
                        {displayName.charAt(0)}
                      </div>
                      <div>
                        <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                          <span>{displayName}</span>
                          <Badge
                            variant="outline"
                            className="text-[9px] py-0 px-1 border-purple-200 text-purple-700 bg-purple-50/60"
                          >
                            {item.staff.role}
                          </Badge>
                        </div>
                        <div className="text-[10px] text-slate-400 font-mono">
                          {item.staff.email}
                        </div>
                      </div>
                    </div>

                    {/* Schedule status & periods */}
                    <div className="flex-1 flex flex-wrap items-center justify-end gap-2">
                      {item.status === 'on_duty' && (
                        <div className="space-y-1 text-left">
                          {item.periods.map((p) => (
                            <div
                              key={p.id}
                              className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs ml-1"
                            >
                              <Clock className="w-3 h-3 text-emerald-600 shrink-0" />
                              <span className="font-sans font-semibold">
                                {formatTimeRange12h(p.fromTime, p.toTime, {
                                  locale: 'ar',
                                  padZero: true,
                                })}
                              </span>
                              {p.breaks && p.breaks.length > 0 && (
                                <span className="text-[10px] text-amber-700 bg-amber-50 px-1 rounded flex items-center gap-0.5">
                                  <Coffee className="w-2.5 h-2.5 text-amber-600" />
                                  <span>{p.breaks.length} استراحة</span>
                                </span>
                              )}
                            </div>
                          ))}
                        </div>
                      )}

                      {onDefineSchedule && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => onDefineSchedule(item.staff)}
                          className="h-7 w-7 p-0 text-slate-400 hover:text-purple-600 rounded-md"
                          title="تعديل جدول الدوام"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </Button>
                      )}

                      {item.status === 'delayed_start' && (
                        <Badge
                          variant="outline"
                          className="text-[10px] py-0.5 px-2 border-amber-300 text-amber-800 bg-amber-50 flex items-center gap-1 font-sans"
                        >
                          <Clock className="w-3 h-3 text-amber-600" />
                          <span>
                            إذن تأخير حتى{' '}
                            {item.delay?.expectedTime
                              ? formatTime12h(item.delay.expectedTime, {
                                  locale: 'ar',
                                  padZero: true,
                                })
                              : ''}
                          </span>
                        </Badge>
                      )}

                      {item.status === 'on_leave' && (
                        <Badge
                          variant="outline"
                          className="text-[10px] py-0.5 px-2 border-purple-300 text-purple-800 bg-purple-50 flex items-center gap-1"
                        >
                          <Palmtree className="w-3 h-3 text-purple-600" />
                          <span>
                            إجازة ({item.leave?.leaveTypeName || 'معتمدة'}): {item.leave?.reason}
                          </span>
                        </Badge>
                      )}

                      {item.status === 'off_duty' && (
                        <Badge
                          variant="outline"
                          className="text-[10px] py-0.5 px-2 border-slate-200 text-slate-500 bg-slate-100 flex items-center gap-1"
                        >
                          <Moon className="w-3 h-3 text-slate-400" />
                          <span>عطلة أسبوعية</span>
                        </Badge>
                      )}

                      {item.status === 'holiday' && (
                        <Badge
                          variant="outline"
                          className="text-[10px] py-0.5 px-2 border-amber-200 text-amber-700 bg-amber-50"
                        >
                          عطلة رسمية
                        </Badge>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Footer */}
          <div className="mt-6 pt-3 border-t border-slate-100 flex items-center justify-end">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onOpenChange(false)}
              className="text-xs"
            >
              إغلاق
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
