'use client';

import React, { useState, useTransition, useEffect, useCallback, useMemo } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import {
  Calendar,
  Clock,
  X,
  Check,
  Copy,
  Sparkles,
  Loader2,
  AlertCircle,
  Plus,
  Trash2,
  Coffee,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { ROSTER_COPY_AR } from '@/copy/roster.ar';
import {
  getStaffScheduleAction,
  saveStaffScheduleAction,
} from '@/modules/roster/application/staff-schedule.action';
import {
  validateDayPeriods,
  calculateMidpointBreakTiming,
  formatTime12hArabic,
  type DayValidationResult,
} from '@/modules/roster/domain/schedule-validator';
import type {
  DayWorkingConfig,
  WorkingPeriod,
  InPeriodBreak,
} from '@/modules/roster/domain/roster.types';

interface DefineScheduleModalProps {
  userId: string;
  employeeId: string;
  employeeName: string;
  role: string;
  practitionerId?: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved?: () => void;
}

function generateId(): string {
  return Math.random().toString(36).substring(2, 9);
}

function normalizeDayPeriods(day: DayWorkingConfig): DayWorkingConfig {
  if (day.periods && day.periods.length > 0) {
    return day;
  }
  if (!day.isWorkingDay) {
    return { ...day, periods: [] };
  }
  return {
    ...day,
    periods: [
      {
        id: generateId(),
        periodName: 'فترة رئيسية',
        fromTime: day.fromTime || '09:00',
        toTime: day.toTime || '17:00',
        slotDurationMinutes: day.slotDurationMinutes || 30,
        breaks: [],
      },
    ],
  };
}

const DEFAULT_DAYS_TEMPLATE: DayWorkingConfig[] = [
  {
    dayOfWeek: 'Saturday',
    dayNumber: 6,
    isWorkingDay: true,
    fromTime: '09:00',
    toTime: '17:00',
    slotDurationMinutes: 30,
    periods: [
      {
        id: 'p-sat-1',
        periodName: 'فترة رئيسية',
        fromTime: '09:00',
        toTime: '17:00',
        slotDurationMinutes: 30,
        breaks: [],
      },
    ],
  },
  {
    dayOfWeek: 'Sunday',
    dayNumber: 0,
    isWorkingDay: true,
    fromTime: '09:00',
    toTime: '17:00',
    slotDurationMinutes: 30,
    periods: [
      {
        id: 'p-sun-1',
        periodName: 'فترة رئيسية',
        fromTime: '09:00',
        toTime: '17:00',
        slotDurationMinutes: 30,
        breaks: [],
      },
    ],
  },
  {
    dayOfWeek: 'Monday',
    dayNumber: 1,
    isWorkingDay: true,
    fromTime: '09:00',
    toTime: '17:00',
    slotDurationMinutes: 30,
    periods: [
      {
        id: 'p-mon-1',
        periodName: 'فترة رئيسية',
        fromTime: '09:00',
        toTime: '17:00',
        slotDurationMinutes: 30,
        breaks: [],
      },
    ],
  },
  {
    dayOfWeek: 'Tuesday',
    dayNumber: 2,
    isWorkingDay: true,
    fromTime: '09:00',
    toTime: '17:00',
    slotDurationMinutes: 30,
    periods: [
      {
        id: 'p-tue-1',
        periodName: 'فترة رئيسية',
        fromTime: '09:00',
        toTime: '17:00',
        slotDurationMinutes: 30,
        breaks: [],
      },
    ],
  },
  {
    dayOfWeek: 'Wednesday',
    dayNumber: 3,
    isWorkingDay: true,
    fromTime: '09:00',
    toTime: '17:00',
    slotDurationMinutes: 30,
    periods: [
      {
        id: 'p-wed-1',
        periodName: 'فترة رئيسية',
        fromTime: '09:00',
        toTime: '17:00',
        slotDurationMinutes: 30,
        breaks: [],
      },
    ],
  },
  {
    dayOfWeek: 'Thursday',
    dayNumber: 4,
    isWorkingDay: true,
    fromTime: '09:00',
    toTime: '17:00',
    slotDurationMinutes: 30,
    periods: [
      {
        id: 'p-thu-1',
        periodName: 'فترة رئيسية',
        fromTime: '09:00',
        toTime: '17:00',
        slotDurationMinutes: 30,
        breaks: [],
      },
    ],
  },
  {
    dayOfWeek: 'Friday',
    dayNumber: 5,
    isWorkingDay: false,
    fromTime: '00:00',
    toTime: '00:00',
    slotDurationMinutes: 30,
    periods: [],
  },
];

export function DefineScheduleModal({
  userId,
  employeeId,
  employeeName,
  role,
  practitionerId,
  open,
  onOpenChange,
  onSaved,
}: DefineScheduleModalProps) {
  const [days, setDays] = useState<DayWorkingConfig[]>(DEFAULT_DAYS_TEMPLATE);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );
  const [isPending, startTransition] = useTransition();

  const isDoctor = role === 'dietitian' || Boolean(practitionerId);

  const dayValidations = useMemo<DayValidationResult[]>(() => {
    return days.map((d) => validateDayPeriods(d));
  }, [days]);

  const hasAnyValidationErrors = useMemo(() => {
    return dayValidations.some((v) => !v.isValid);
  }, [dayValidations]);

  const loadSchedule = useCallback(async () => {
    if (!userId) return;
    const res = await getStaffScheduleAction({ userId, employeeId, practitionerId });
    if (res.success && res.schedule?.days) {
      setDays(res.schedule.days.map(normalizeDayPeriods));
    }
  }, [userId, employeeId, practitionerId]);

  useEffect(() => {
    let ignore = false;
    if (open && userId) {
      getStaffScheduleAction({ userId, employeeId, practitionerId }).then((res) => {
        if (!ignore && res.success && res.schedule?.days) {
          setDays(res.schedule.days.map(normalizeDayPeriods));
        }
      });
    }
    return () => {
      ignore = true;
    };
  }, [open, userId, employeeId, practitionerId]);

  const handleToggleDay = (dayIndex: number) => {
    setDays((prev) => {
      const copy = [...prev];
      const target = copy[dayIndex];
      if (target) {
        const nextIsWorking = !target.isWorkingDay;
        copy[dayIndex] = {
          ...target,
          isWorkingDay: nextIsWorking,
          fromTime: nextIsWorking ? '09:00' : '00:00',
          toTime: nextIsWorking ? '17:00' : '00:00',
          periods: nextIsWorking
            ? [
                {
                  id: generateId(),
                  periodName: 'فترة رئيسية',
                  fromTime: '09:00',
                  toTime: '17:00',
                  slotDurationMinutes: 30,
                  breaks: [],
                },
              ]
            : [],
        };
      }
      return copy;
    });
  };

  const handleAddPeriod = (dayIndex: number) => {
    setDays((prev) => {
      const copy = [...prev];
      const target = copy[dayIndex];
      if (target) {
        const currentPeriods = target.periods || [];
        const newPeriod: WorkingPeriod = {
          id: generateId(),
          periodName: `فترة مسائية ${currentPeriods.length + 1}`,
          fromTime: '17:00',
          toTime: '21:00',
          slotDurationMinutes: target.slotDurationMinutes || 30,
          breaks: [],
        };
        copy[dayIndex] = {
          ...target,
          periods: [...currentPeriods, newPeriod],
        };
      }
      return copy;
    });
  };

  const handleRemovePeriod = (dayIndex: number, periodId: string) => {
    setDays((prev) => {
      const copy = [...prev];
      const target = copy[dayIndex];
      if (target) {
        const updatedPeriods = (target.periods || []).filter((p) => p.id !== periodId);
        copy[dayIndex] = {
          ...target,
          periods: updatedPeriods,
        };
      }
      return copy;
    });
  };

  const handlePeriodChange = (
    dayIndex: number,
    periodId: string,
    field: 'fromTime' | 'toTime' | 'slotDurationMinutes',
    value: string | number
  ) => {
    setDays((prev) => {
      const copy = [...prev];
      const target = copy[dayIndex];
      if (target) {
        copy[dayIndex] = {
          ...target,
          periods: (target.periods || []).map((p) =>
            p.id === periodId ? { ...p, [field]: value } : p
          ),
        };
      }
      return copy;
    });
  };

  const handleAddBreak = (dayIndex: number, periodId: string) => {
    setDays((prev) => {
      const copy = [...prev];
      const target = copy[dayIndex];
      if (target) {
        const targetPeriod = (target.periods || []).find((p) => p.id === periodId);
        const timing = targetPeriod
          ? calculateMidpointBreakTiming(targetPeriod.fromTime, targetPeriod.toTime)
          : { fromTime: '12:00', toTime: '12:30' };

        const newBreak: InPeriodBreak = {
          id: generateId(),
          fromTime: timing.fromTime,
          toTime: timing.toTime,
          reason: ROSTER_COPY_AR.schedule.defaultBreakReason,
        };
        copy[dayIndex] = {
          ...target,
          periods: (target.periods || []).map((p) =>
            p.id === periodId ? { ...p, breaks: [...(p.breaks || []), newBreak] } : p
          ),
        };
      }
      return copy;
    });
  };

  const handleRemoveBreak = (dayIndex: number, periodId: string, breakId: string) => {
    setDays((prev) => {
      const copy = [...prev];
      const target = copy[dayIndex];
      if (target) {
        copy[dayIndex] = {
          ...target,
          periods: (target.periods || []).map((p) =>
            p.id === periodId
              ? { ...p, breaks: (p.breaks || []).filter((b) => b.id !== breakId) }
              : p
          ),
        };
      }
      return copy;
    });
  };

  const handleBreakChange = (
    dayIndex: number,
    periodId: string,
    breakId: string,
    field: 'fromTime' | 'toTime' | 'reason',
    value: string
  ) => {
    setDays((prev) => {
      const copy = [...prev];
      const target = copy[dayIndex];
      if (target) {
        copy[dayIndex] = {
          ...target,
          periods: (target.periods || []).map((p) =>
            p.id === periodId
              ? {
                  ...p,
                  breaks: (p.breaks || []).map((b) =>
                    b.id === breakId ? { ...b, [field]: value } : b
                  ),
                }
              : p
          ),
        };
      }
      return copy;
    });
  };

  const handleCopyHoursToAll = () => {
    const firstWorking = days.find((d) => d.isWorkingDay && d.periods && d.periods.length > 0);
    if (!firstWorking) return;

    setDays((prev) =>
      prev.map((d) =>
        d.isWorkingDay
          ? {
              ...d,
              fromTime: firstWorking.periods?.[0]?.fromTime || '09:00',
              toTime:
                firstWorking.periods?.[firstWorking.periods.length - 1]?.toTime || '17:00',
              slotDurationMinutes: firstWorking.slotDurationMinutes,
              periods: (firstWorking.periods || []).map((p) => ({
                ...p,
                id: generateId(),
                breaks: (p.breaks || []).map((b) => ({ ...b, id: generateId() })),
              })),
            }
          : d
      )
    );
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (hasAnyValidationErrors) {
      setFeedback({
        type: 'error',
        message: ROSTER_COPY_AR.schedule.validation.hasErrorsWarning,
      });
      return;
    }

    // Synchronize overall fromTime / toTime for backward compatibility
    const finalizedDays: DayWorkingConfig[] = days.map((day) => {
      const periods = day.periods || [];
      if (!day.isWorkingDay || periods.length === 0) {
        return {
          dayOfWeek: day.dayOfWeek,
          dayNumber: day.dayNumber,
          isWorkingDay: false,
          fromTime: '00:00',
          toTime: '00:00',
          slotDurationMinutes: day.slotDurationMinutes || 30,
          periods: [],
        };
      }
      const earliest = periods.reduce(
        (min, p) => (p.fromTime < min ? p.fromTime : min),
        periods[0]?.fromTime || '09:00'
      );
      const latest = periods.reduce(
        (max, p) => (p.toTime > max ? p.toTime : max),
        periods[0]?.toTime || '17:00'
      );
      return {
        dayOfWeek: day.dayOfWeek,
        dayNumber: day.dayNumber,
        isWorkingDay: true,
        fromTime: earliest,
        toTime: latest,
        slotDurationMinutes: day.slotDurationMinutes || 30,
        periods: periods.map((p) => ({
          ...p,
          slotDurationMinutes: p.slotDurationMinutes || 30,
          breaks: p.breaks || [],
        })),
      };
    });

    startTransition(async () => {
      const res = await saveStaffScheduleAction({
        userId,
        employeeId,
        practitionerId,
        days: finalizedDays,
      });

      if (res.success) {
        setFeedback({ type: 'success', message: ROSTER_COPY_AR.schedule.saveSuccess });
        await loadSchedule();
        onSaved?.();
        setTimeout(() => {
          onOpenChange(false);
        }, 1200);
      } else {
        setFeedback({
          type: 'error',
          message: res.error || ROSTER_COPY_AR.schedule.saveError,
        });
      }
    });
  };

  const handleOpenChange = (newOpen: boolean) => {
    if (!newOpen) {
      setFeedback(null);
    }
    onOpenChange(newOpen);
  };

  const dayNames = ROSTER_COPY_AR.schedule.daysNames as Record<string, string>;

  return (
    <Dialog.Root open={open} onOpenChange={handleOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm animate-in fade-in" />
        <Dialog.Content
          className="fixed left-1/2 top-1/2 z-50 w-full max-w-3xl -translate-x-1/2 -translate-y-1/2 rounded-2xl bg-white p-6 shadow-2xl border border-slate-100 max-h-[90vh] overflow-y-auto"
          dir="rtl"
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-purple-50 border border-purple-200 flex items-center justify-center text-purple-600">
                <Calendar className="w-5 h-5" />
              </div>
              <div>
                <Dialog.Title className="text-base font-bold text-slate-800">
                  {ROSTER_COPY_AR.schedule.title}
                </Dialog.Title>
                <Dialog.Description className="text-xs text-slate-500">
                  {employeeName} ({role}) — {ROSTER_COPY_AR.schedule.subtitle}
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

          {/* Feedback alert */}
          {feedback && (
            <div
              className={`mt-4 p-3 rounded-xl text-xs flex items-center gap-2 ${
                feedback.type === 'success'
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  : 'bg-rose-50 text-rose-700 border border-rose-200'
              }`}
            >
              {feedback.type === 'success' ? (
                <Check className="w-4 h-4" />
              ) : (
                <AlertCircle className="w-4 h-4" />
              )}
              <span>{feedback.message}</span>
            </div>
          )}

          {/* Quick Action toolbar */}
          <div className="mt-4 flex items-center justify-between p-2.5 rounded-xl bg-purple-50/60 border border-purple-100">
            <div className="flex items-center gap-2 text-xs text-purple-900 font-medium">
              <Sparkles className="w-3.5 h-3.5 text-purple-600" />
              <span>تخصيص فترات العمل (الورديات المجزأة) واستراحات الدوام داخل كل فترة</span>
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleCopyHoursToAll}
              className="text-xs h-7 gap-1 border-purple-200 text-purple-700 hover:bg-purple-100/60"
            >
              <Copy className="w-3 h-3" />
              <span>{ROSTER_COPY_AR.schedule.copyToAllDays}</span>
            </Button>
          </div>

          {/* Form */}
          <form onSubmit={handleSave} className="mt-4 space-y-3">
            <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 overflow-hidden bg-white">
              {days.map((day, idx) => {
                const label = dayNames[day.dayOfWeek] || day.dayOfWeek;
                const periods = day.periods || [];
                const dayValidation = dayValidations[idx];

                return (
                  <div
                    key={day.dayOfWeek}
                    className={`p-3.5 transition-colors ${
                      day.isWorkingDay ? 'bg-white' : 'bg-slate-50/70 text-slate-400'
                    }`}
                  >
                    {/* Top Row: Day Name & Toggle */}
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <Switch
                          checked={day.isWorkingDay}
                          onCheckedChange={() => handleToggleDay(idx)}
                        />
                        <span
                          className={`text-xs font-bold ${
                            day.isWorkingDay ? 'text-slate-900' : 'text-slate-400'
                          }`}
                        >
                          {label}
                        </span>
                        {!day.isWorkingDay && (
                          <Badge
                            variant="outline"
                            className="text-[10px] py-0 px-1.5 border-slate-200 text-slate-500 bg-slate-100"
                          >
                            {ROSTER_COPY_AR.schedule.dayOff}
                          </Badge>
                        )}
                      </div>

                      {/* Add Period button */}
                      {day.isWorkingDay && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => handleAddPeriod(idx)}
                          className="h-7 text-[11px] text-purple-600 hover:text-purple-700 hover:bg-purple-50 gap-1 px-2 rounded-lg"
                        >
                          <Plus className="w-3 h-3" />
                          <span>{ROSTER_COPY_AR.schedule.addPeriodBtn}</span>
                        </Button>
                      )}
                    </div>

                    {/* Day-level general errors (e.g. period overlaps) */}
                    {day.isWorkingDay &&
                      dayValidation?.generalErrors &&
                      dayValidation.generalErrors.length > 0 && (
                        <div className="mt-2 space-y-1">
                          {dayValidation.generalErrors.map((errMsg, gIdx) => (
                            <div
                              key={gIdx}
                              className="flex items-center gap-1.5 p-2 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 text-xs"
                            >
                              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                              <span>{errMsg}</span>
                            </div>
                          ))}
                        </div>
                      )}

                    {/* Periods Breakdown */}
                    {day.isWorkingDay && (
                      <div className="mt-2.5 space-y-2.5">
                        {periods.map((period, pIdx) => {
                          const periodError = dayValidation?.periodErrors[period.id];

                          return (
                            <div
                              key={period.id}
                              className={`p-2.5 rounded-xl border space-y-2 ${
                                periodError
                                  ? 'border-rose-200 bg-rose-50/30'
                                  : 'border-slate-100 bg-slate-50/50'
                              }`}
                            >
                              {/* Period timing row */}
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex flex-wrap items-center gap-2">
                                  <Badge
                                    variant="outline"
                                    className="text-[10px] py-0.5 px-2 bg-white text-purple-800 border-purple-200 font-semibold"
                                  >
                                    {ROSTER_COPY_AR.schedule.periodNum.replace(
                                      '{num}',
                                      String(pIdx + 1)
                                    )}
                                  </Badge>

                                  <div className="flex items-center gap-1.5">
                                    <span className="text-[11px] text-slate-500">من:</span>
                                    <input
                                      type="time"
                                      value={period.fromTime}
                                      onChange={(e) =>
                                        handlePeriodChange(idx, period.id, 'fromTime', e.target.value)
                                      }
                                      className={`h-7 px-2 rounded-lg border text-xs font-mono bg-white focus:outline-none focus:ring-1 ${
                                        periodError
                                          ? 'border-rose-300 focus:ring-rose-500'
                                          : 'border-slate-200 focus:ring-purple-500'
                                      }`}
                                      required
                                    />
                                    <Badge
                                      variant="outline"
                                      className="text-[10px] py-0 px-1.5 font-mono font-medium text-purple-700 bg-purple-50/80 border-purple-200 shrink-0"
                                    >
                                      {formatTime12hArabic(period.fromTime)}
                                    </Badge>
                                  </div>

                                  <div className="flex items-center gap-1.5">
                                    <span className="text-[11px] text-slate-500">إلى:</span>
                                    <input
                                      type="time"
                                      value={period.toTime}
                                      onChange={(e) =>
                                        handlePeriodChange(idx, period.id, 'toTime', e.target.value)
                                      }
                                      className={`h-7 px-2 rounded-lg border text-xs font-mono bg-white focus:outline-none focus:ring-1 ${
                                        periodError
                                          ? 'border-rose-300 focus:ring-rose-500'
                                          : 'border-slate-200 focus:ring-purple-500'
                                      }`}
                                      required
                                    />
                                    <Badge
                                      variant="outline"
                                      className="text-[10px] py-0 px-1.5 font-mono font-medium text-purple-700 bg-purple-50/80 border-purple-200 shrink-0"
                                    >
                                      {formatTime12hArabic(period.toTime)}
                                    </Badge>
                                  </div>

                                  {/* Slot duration (doctors) */}
                                  {isDoctor && (
                                    <div className="flex items-center gap-1.5 mr-2">
                                      <Clock className="w-3 h-3 text-slate-400" />
                                      <select
                                        value={period.slotDurationMinutes || 30}
                                        onChange={(e) =>
                                          handlePeriodChange(
                                            idx,
                                            period.id,
                                            'slotDurationMinutes',
                                            Number(e.target.value)
                                          )
                                        }
                                        className="h-7 px-2 rounded-lg border border-slate-200 text-xs bg-white focus:outline-none focus:ring-1 focus:ring-purple-500"
                                      >
                                        <option value={15}>15 د</option>
                                        <option value={20}>20 د</option>
                                        <option value={30}>30 د</option>
                                        <option value={45}>45 د</option>
                                        <option value={60}>60 د</option>
                                      </select>
                                    </div>
                                  )}
                                </div>

                                <div className="flex items-center gap-1">
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => handleAddBreak(idx, period.id)}
                                    className="h-7 text-[10px] text-amber-700 hover:text-amber-800 hover:bg-amber-50 gap-1 px-2 rounded-md border border-amber-200/60"
                                  >
                                    <Coffee className="w-2.5 h-2.5" />
                                    <span>{ROSTER_COPY_AR.schedule.addInPeriodBreakBtn}</span>
                                  </Button>

                                  {periods.length > 1 && (
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="sm"
                                      onClick={() => handleRemovePeriod(idx, period.id)}
                                      className="h-7 w-7 p-0 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-md"
                                      title={ROSTER_COPY_AR.schedule.deletePeriodBtn}
                                    >
                                      <Trash2 className="w-3 h-3" />
                                    </Button>
                                  )}
                                </div>
                              </div>

                              {/* Inline period error alert */}
                              {periodError && (
                                <div className="flex items-center gap-1.5 p-1.5 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 text-[11px]">
                                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                                  <span>{periodError}</span>
                                </div>
                              )}

                              {/* In-Period Breaks Nested List */}
                              {period.breaks && period.breaks.length > 0 && (
                                <div className="pr-3 border-r-2 border-amber-200 space-y-1.5 pt-1">
                                  <span className="text-[10px] font-semibold text-amber-900 block">
                                    {ROSTER_COPY_AR.schedule.inPeriodBreaks}:
                                  </span>
                                  {period.breaks.map((brk) => {
                                    const breakError = dayValidation?.breakErrors[brk.id];

                                    return (
                                      <div
                                        key={brk.id}
                                        className={`flex flex-wrap items-center gap-1.5 p-1.5 rounded-lg border text-[11px] ${
                                          breakError
                                            ? 'bg-rose-50 border-rose-200 text-rose-900'
                                            : 'bg-amber-50/70 border-amber-100 text-slate-800'
                                        }`}
                                      >
                                        <span className="text-amber-800">من:</span>
                                        <input
                                          type="time"
                                          value={brk.fromTime}
                                          onChange={(e) =>
                                            handleBreakChange(
                                              idx,
                                              period.id,
                                              brk.id,
                                              'fromTime',
                                              e.target.value
                                            )
                                          }
                                          className={`h-6 px-1.5 rounded border text-[11px] font-mono bg-white ${
                                            breakError ? 'border-rose-400' : 'border-amber-200'
                                          }`}
                                        />
                                        <Badge
                                          variant="outline"
                                          className="text-[9px] py-0 px-1 font-mono text-amber-900 bg-amber-100/70 border-amber-200 shrink-0"
                                        >
                                          {formatTime12hArabic(brk.fromTime)}
                                        </Badge>

                                        <span className="text-amber-800">إلى:</span>
                                        <input
                                          type="time"
                                          value={brk.toTime}
                                          onChange={(e) =>
                                            handleBreakChange(
                                              idx,
                                              period.id,
                                              brk.id,
                                              'toTime',
                                              e.target.value
                                            )
                                          }
                                          className={`h-6 px-1.5 rounded border text-[11px] font-mono bg-white ${
                                            breakError ? 'border-rose-400' : 'border-amber-200'
                                          }`}
                                        />
                                        <Badge
                                          variant="outline"
                                          className="text-[9px] py-0 px-1 font-mono text-amber-900 bg-amber-100/70 border-amber-200 shrink-0"
                                        >
                                          {formatTime12hArabic(brk.toTime)}
                                        </Badge>

                                        <input
                                          type="text"
                                          value={brk.reason}
                                          placeholder={ROSTER_COPY_AR.schedule.breakReasonPlaceholder}
                                          onChange={(e) =>
                                            handleBreakChange(
                                              idx,
                                              period.id,
                                              brk.id,
                                              'reason',
                                              e.target.value
                                            )
                                          }
                                          className="h-6 px-2 rounded border border-amber-200 text-[11px] bg-white flex-1 min-w-[120px]"
                                        />

                                        <Button
                                          type="button"
                                          variant="ghost"
                                          size="sm"
                                          onClick={() => handleRemoveBreak(idx, period.id, brk.id)}
                                          className="h-6 w-6 p-0 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded"
                                        >
                                          <X className="w-3 h-3" />
                                        </Button>

                                        {/* Inline break error message */}
                                        {breakError && (
                                          <div className="w-full flex items-center gap-1.5 p-1 rounded bg-rose-100/80 text-rose-800 border border-rose-200 text-[10px] mt-1">
                                            <AlertCircle className="w-3 h-3 shrink-0" />
                                            <span>{breakError}</span>
                                          </div>
                                        )}
                                      </div>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Footer */}
            <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2.5">
              {hasAnyValidationErrors ? (
                <div className="flex items-center gap-1.5 text-rose-600 text-xs font-semibold">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{ROSTER_COPY_AR.schedule.validation.hasErrorsWarning}</span>
                </div>
              ) : (
                <div />
              )}

              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => onOpenChange(false)}
                  className="text-xs"
                >
                  إلغاء
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={isPending || hasAnyValidationErrors}
                  className="bg-purple-600 hover:bg-purple-700 text-white text-xs gap-1.5 min-w-[100px] disabled:opacity-50"
                >
                  {isPending ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>جاري الحفظ...</span>
                    </>
                  ) : (
                    <span>حفظ جدول الدوام</span>
                  )}
                </Button>
              </div>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
