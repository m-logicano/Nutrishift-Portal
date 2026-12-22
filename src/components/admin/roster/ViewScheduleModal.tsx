'use client';

import React, { useState, useEffect } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Calendar, X, Coffee, Edit3, User, CheckCircle2, Moon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ROSTER_COPY_AR } from '@/copy/roster.ar';
import { formatTimeRange12h } from '@/lib/formatters/time';
import { getStaffScheduleAction } from '@/modules/roster/application/staff-schedule.action';
import { getDoctorBreaksAction } from '@/modules/roster/application/doctor-break.action';
import type { StaffWeeklySchedule, DoctorBreak, WorkingPeriod } from '@/modules/roster/domain/roster.types';

interface ViewScheduleModalProps {
  userId: string;
  employeeId: string;
  employeeName: string;
  email: string;
  role: string;
  practitionerId?: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onEditRequested?: () => void;
}

export function ViewScheduleModal({
  userId,
  employeeId,
  employeeName,
  email,
  role,
  practitionerId,
  open,
  onOpenChange,
  onEditRequested,
}: ViewScheduleModalProps) {
  const [schedule, setSchedule] = useState<StaffWeeklySchedule | null>(null);
  const [breaks, setBreaks] = useState<DoctorBreak[]>([]);

  useEffect(() => {
    let ignore = false;
    if (open && userId) {
      Promise.all([
        getStaffScheduleAction({ userId, employeeId, practitionerId }),
        practitionerId ? getDoctorBreaksAction({ practitionerId }) : Promise.resolve({ success: true, breaks: [] }),
      ]).then(([schedRes, breaksRes]) => {
        if (!ignore) {
          if (schedRes.success && schedRes.schedule) {
            setSchedule(schedRes.schedule);
          }
          if (breaksRes.success && breaksRes.breaks) {
            setBreaks(breaksRes.breaks as DoctorBreak[]);
          }
        }
      });
    }
    return () => {
      ignore = true;
    };
  }, [open, userId, employeeId, practitionerId]);

  const handleOpenChange = (newOpen: boolean) => {
    if (!newOpen) {
      setSchedule(null);
      setBreaks([]);
    }
    onOpenChange(newOpen);
  };

  const dayNames = ROSTER_COPY_AR.schedule.daysNames as Record<string, string>;
  const isDoctor = role === 'dietitian' || Boolean(practitionerId);

  return (
    <Dialog.Root open={open} onOpenChange={handleOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm animate-in fade-in" />
        <Dialog.Content
          className="fixed left-1/2 top-1/2 z-50 w-full max-w-xl -translate-x-1/2 -translate-y-1/2 rounded-2xl bg-white p-6 shadow-2xl border border-slate-100 max-h-[90vh] overflow-y-auto"
          dir="rtl"
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-700 border border-purple-100 flex items-center justify-center font-bold text-sm">
                {employeeName.slice(0, 1) || <User className="w-5 h-5" />}
              </div>
              <div>
                <Dialog.Title className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <span>{employeeName}</span>
                  <Badge variant="outline" className="text-[10px] px-2 py-0 border-purple-200 text-purple-700 bg-purple-50 font-bold">
                    {role}
                  </Badge>
                </Dialog.Title>
                <Dialog.Description className="text-xs text-slate-500 font-mono">
                  {email} — جدول مواعيد العمل المعتمد
                </Dialog.Description>
              </div>
            </div>

            <Dialog.Close asChild>
              <Button variant="ghost" size="sm" className="w-8 h-8 p-0 rounded-full text-slate-400">
                <X className="w-4 h-4" />
              </Button>
            </Dialog.Close>
          </div>

          {!schedule ? (
            <div className="py-12 text-center text-xs text-slate-400">
              جاري تحميل جدول العمل...
            </div>
          ) : (
            <div className="mt-4 space-y-4">
              {/* 7-Days Schedule Grid */}
              <div className="space-y-2">
                <h4 className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-purple-600" />
                  <span>جدول الأيام وساعات العمل الأسبوعية</span>
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {schedule?.days.map((day) => {
                    const label = dayNames[day.dayOfWeek] || day.dayOfWeek;
                    const periods: WorkingPeriod[] =
                      day.periods && day.periods.length > 0
                        ? day.periods
                        : day.isWorkingDay
                        ? [
                            {
                              id: 'p-default',
                              periodName: 'فترة رئيسية',
                              fromTime: day.fromTime || '09:00',
                              toTime: day.toTime || '17:00',
                              slotDurationMinutes: day.slotDurationMinutes || 30,
                              breaks: [],
                              bookingMode: 'time_slotted',
                              onlineAccess: 'all_hours',
                            },
                          ]
                        : [];

                    return (
                      <div
                        key={day.dayOfWeek}
                        className={`p-2.5 rounded-xl border flex flex-col justify-between gap-2 ${
                          day.isWorkingDay
                            ? 'bg-emerald-50/40 border-emerald-200/80'
                            : 'bg-slate-50 border-slate-200/70 text-slate-400'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            {day.isWorkingDay ? (
                              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                            ) : (
                              <Moon className="w-4 h-4 text-slate-400 shrink-0" />
                            )}
                            <span
                              className={`text-xs font-bold ${
                                day.isWorkingDay ? 'text-slate-800' : 'text-slate-500'
                              }`}
                            >
                              {label}
                            </span>
                          </div>

                          {!day.isWorkingDay && (
                            <Badge
                              variant="outline"
                              className="text-[10px] py-0 px-1.5 border-slate-200 text-slate-500 bg-slate-100"
                            >
                              {ROSTER_COPY_AR.schedule.dayOff}
                            </Badge>
                          )}
                        </div>

                        {day.isWorkingDay && (
                          <div className="space-y-1.5">
                            {periods.map((p, pIdx) => (
                              <div
                                key={p.id}
                                className="flex flex-col gap-1 text-xs bg-white/80 p-1.5 rounded-lg border border-emerald-100"
                              >
                                <div className="flex items-center justify-between gap-1.5 text-slate-700">
                                  <span className="text-[10px] text-emerald-700 font-sans font-semibold">
                                    فترة {pIdx + 1}
                                  </span>
                                  <span className="font-sans font-semibold text-slate-800 text-[11px]">
                                    {formatTimeRange12h(p.fromTime, p.toTime, {
                                      locale: 'ar',
                                      padZero: true,
                                    })}
                                  </span>
                                </div>

                                {/* Booking Mode & Online Visibility Badges */}
                                {(p.bookingMode === 'sequential' || (p.onlineAccess && p.onlineAccess !== 'all_hours')) && (
                                  <div className="flex flex-wrap gap-1 mt-0.5">
                                    {p.bookingMode === 'sequential' && (
                                      <span className="text-[10px] text-purple-800 bg-purple-50 px-1.5 py-0.5 rounded border border-purple-200 font-sans font-semibold">
                                        {ROSTER_COPY_AR.schedule.bookingMode.sequential}
                                        {p.maxSequentialCapacity
                                          ? ` (${ROSTER_COPY_AR.schedule.bookingMode.capacityBadge.replace('{count}', String(p.maxSequentialCapacity))})`
                                          : ''}
                                      </span>
                                    )}
                                    {p.onlineAccess === 'staff_only' && (
                                      <span className="text-[10px] text-slate-700 bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200 font-sans">
                                        {ROSTER_COPY_AR.schedule.bookingMode.staffOnly}
                                      </span>
                                    )}
                                    {p.onlineAccess === 'custom_window' && p.onlineFromTime && p.onlineToTime && (
                                      <span className="text-[10px] text-emerald-800 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200 font-sans">
                                        {ROSTER_COPY_AR.schedule.bookingMode.onlineWindowBadge
                                          .replace('{from}', formatTimeRange12h(p.onlineFromTime, p.onlineToTime, { locale: 'ar', padZero: true }))
                                          .replace(' - {to}', '')}
                                      </span>
                                    )}
                                    {p.bookingMode === 'sequential' && p.onlineMaxCapacity && (
                                      <span className="text-[10px] text-teal-800 bg-teal-50 px-1.5 py-0.5 rounded border border-teal-200 font-sans">
                                        {ROSTER_COPY_AR.schedule.bookingMode.onlineQuotaBadge.replace('{count}', String(p.onlineMaxCapacity))}
                                      </span>
                                    )}
                                  </div>
                                )}

                                {p.breaks && p.breaks.length > 0 && (
                                  <div className="flex flex-wrap gap-1 mt-0.5">
                                    {p.breaks.map((brk) => (
                                      <span
                                        key={brk.id}
                                        className="text-[10px] text-amber-800 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200 flex items-center gap-1 font-sans"
                                      >
                                        <Coffee className="w-2.5 h-2.5 text-amber-600 shrink-0" />
                                        <span>{brk.reason}:</span>
                                        <span className="font-sans font-semibold">
                                          {formatTimeRange12h(brk.fromTime, brk.toTime, {
                                            locale: 'ar',
                                            padZero: true,
                                          })}
                                        </span>
                                      </span>
                                    ))}
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Breaks Section if Doctor */}
              {isDoctor && (
                <div className="mt-4 pt-3 border-t border-slate-100 space-y-2">
                  <h4 className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                    <Coffee className="w-3.5 h-3.5 text-amber-600" />
                    <span>فترات الاستراحة اليومية المعتمدة</span>
                  </h4>

                  {breaks.length > 0 ? (
                    <div className="space-y-1.5">
                      {breaks.map((b) => (
                        <div
                          key={b.id}
                          className="p-2 rounded-xl bg-amber-50/50 border border-amber-200/70 flex items-center justify-between text-xs"
                        >
                          <span className="font-medium text-slate-700">{b.reason}</span>
                          <span className="font-sans text-amber-800 font-bold">
                            {formatTimeRange12h(b.breakFrom, b.breakTo, {
                              locale: 'ar',
                              padZero: true,
                            })}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-400 italic">
                      لم يتم تسجيل فترات استراحة خاصة بعد (يتم حجب المواعيد خلال فترات الاستراحة فقط).
                    </p>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Footer */}
          <div className="mt-6 pt-3 border-t border-slate-100 flex items-center justify-between">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onOpenChange(false)}
              className="text-xs"
            >
              إغلاق
            </Button>

            <Button
              type="button"
              size="sm"
              onClick={() => {
                onOpenChange(false);
                onEditRequested?.();
              }}
              className="bg-purple-600 hover:bg-purple-700 text-white text-xs gap-1.5"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>{ROSTER_COPY_AR.schedule.defineBtn}</span>
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
