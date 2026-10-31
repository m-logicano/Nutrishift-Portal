'use client';

import React, { useState, useEffect, useTransition, useCallback } from 'react';
import { Calendar, Clock, Loader2, RefreshCw, Sparkles } from 'lucide-react';
import { getAvailableSlotsAction } from '@/actions/appointments';
import type { Slot } from '@/modules/appointments/types';
import type { WorkingWindow } from '@/modules/appointments/infrastructure/schedule.repo';
import { formatWorkingWindows } from '@/modules/appointments/domain/schedule-formatter';
import { useSafeLocale } from '@/lib/i18n/LocaleContext';
import { cn } from '@/lib/utils';
import { getClinicToday } from '@/lib/timezone';

interface Props {
  practitionerId: string;
  durationMinutes: number;
  selectedDate: string;
  onDateChange: (date: string) => void;
  selectedSlot: string | null; // HH:mm
  onSlotSelect: (slot: string | null) => void;
}

export function formatSlotTime(isoOrHHmm: string, locale: string = 'ar'): string {
  // accepts "YYYY-MM-DDTHH:mm:ss" or "HH:mm"
  const timePart = isoOrHHmm.includes('T')
    ? isoOrHHmm.split('T')[1]?.slice(0, 5) ?? isoOrHHmm
    : isoOrHHmm.slice(0, 5);
  const [h, m] = timePart.split(':').map(Number);
  const hours = h ?? 0;
  const minutes = String(m ?? 0).padStart(2, '0');
  const isAr = locale.startsWith('ar') || ['sa', 'eg', 'ae', 'ar'].includes(locale);
  const period = isAr ? (hours < 12 ? 'ص' : 'م') : (hours < 12 ? 'AM' : 'PM');
  const displayH = hours % 12 || 12;
  return `${displayH}:${minutes} ${period}`;
}

export function ReceptionSlotGrid({
  practitionerId,
  durationMinutes,
  selectedDate,
  onDateChange,
  selectedSlot,
  onSlotSelect,
}: Props) {
  const { t, locale } = useSafeLocale();
  const [slots, setSlots] = useState<Slot[]>([]);
  const [workingWindows, setWorkingWindows] = useState<WorkingWindow[]>([]);
  const [isDayOff, setIsDayOff] = useState<boolean>(false);
  const [scheduleSummary, setScheduleSummary] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const today = getClinicToday();

  const loadSlots = useCallback(() => {
    if (!practitionerId || !selectedDate) return;
    setError(null);
    setLoading(true);
    startTransition(async () => {
      const res = await getAvailableSlotsAction(practitionerId, selectedDate, durationMinutes, locale);
      if (res.success) {
        setSlots(res.slots);
        setWorkingWindows(res.workingWindows ?? []);
        setIsDayOff(res.isDayOff ?? (res.workingWindows?.length === 0));
        setScheduleSummary(res.scheduleSummary ?? null);
      } else {
        setError(res.error || (t.reception?.failedToLoadSlots ?? 'تعذر تحميل المواعيد المتاحة لهذا الطبيب.'));
        setSlots([]);
        setIsDayOff(false);
        setWorkingWindows([]);
        setScheduleSummary(null);
      }
      setLoading(false);
    });
  }, [practitionerId, selectedDate, durationMinutes, locale, t.reception?.failedToLoadSlots]);

  useEffect(() => {
    loadSlots();
    // Reset selected slot on practitioner/date/duration change
    onSlotSelect(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [practitionerId, selectedDate, durationMinutes]);

  const handleSlotClick = (slot: Slot) => {
    if (!slot.isAvailable) return;
    const timeHHmm = slot.startTime.includes('T')
      ? slot.startTime.split('T')[1]?.slice(0, 5) ?? ''
      : slot.startTime.slice(0, 5);
    onSlotSelect(timeHHmm === selectedSlot ? null : timeHHmm);
  };

  const isLoading = loading || isPending;

  return (
    <div className="space-y-6 pt-1.5">
      {/* Date & Doctor Schedule header */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
        <div className="space-y-2.5">
          <label className="text-xs font-bold text-slate-800 flex items-center gap-2 mb-2 leading-normal">
            <Calendar className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{t.reception?.appointmentDateLabel ?? 'تاريخ الموعد *'}</span>
          </label>
          <input
            type="date"
            value={selectedDate}
            min={today}
            onChange={(e) => onDateChange(e.target.value)}
            className="w-full h-11 px-3.5 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20 transition-all font-mono"
          />
        </div>

        <div className="space-y-2.5">
          <label className="text-xs font-bold text-slate-800 flex items-center gap-2 mb-2 leading-normal">
            <Clock className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{t.reception?.doctorScheduleToday ?? 'جدول دوام الطبيب اليوم'}</span>
          </label>
          <div className="h-11 px-3.5 rounded-xl border border-slate-200 bg-slate-50 flex items-center text-xs font-medium text-slate-800">
            {isLoading ? (
              <span className="text-slate-400 font-sans font-normal text-xs flex items-center gap-1.5">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-600" />
                {t.reception?.checkingSchedule ?? 'جاري فحص جدول الطبيب...'}
              </span>
            ) : !isDayOff && workingWindows.length > 0 ? (
              <span className="text-emerald-800 font-mono font-semibold flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block shrink-0" />
                {scheduleSummary || formatWorkingWindows(workingWindows, locale)}
              </span>
            ) : (
              <span className="text-amber-700 font-sans font-normal text-xs flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-amber-500 inline-block shrink-0" />
                {t.reception?.noWorkingHours ?? (locale === 'en' ? 'No working hours on this day' : 'لا يوجد دوام مسجل في هذا اليوم')}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Slot grid header */}
      <div className="pt-5 mt-4 border-t border-slate-200/80 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Sparkles className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
          <span className="text-xs font-bold text-slate-800 leading-normal">
            {t.reception?.availableSlots ?? 'الأوقات المتاحة'}
          </span>
        </div>
        <button
          type="button"
          onClick={loadSlots}
          disabled={isLoading}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-emerald-700 hover:text-emerald-900 hover:bg-emerald-50 transition-colors disabled:opacity-40"
        >
          <RefreshCw className={cn('w-3.5 h-3.5', isLoading && 'animate-spin')} />
          <span>{t.reception?.refresh ?? 'تحديث'}</span>
        </button>
      </div>

      {/* Slot grid body */}
      {isLoading ? (
        <div className="h-28 flex items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 mt-2">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <Loader2 className="w-4 h-4 animate-spin text-emerald-500" />
            <span>{t.reception?.loadingSlots ?? 'جاري تحميل الأوقات المتاحة...'}</span>
          </div>
        </div>
      ) : error ? (
        <div className="min-h-[88px] p-5 flex items-center justify-center rounded-xl border border-dashed border-red-200 bg-red-50 text-xs text-red-700 text-center leading-relaxed font-medium mt-2">
          {error}
        </div>
      ) : slots.length === 0 ? (
        <div className="min-h-[88px] p-5 flex items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50 text-xs text-slate-500 text-center leading-relaxed font-medium mt-2">
          {isDayOff
            ? (t.reception?.doctorOffDay ?? (locale === 'en' ? 'No slots available (Practitioner off duty)' : 'لا توجد أوقات متاحة (اليوم عطلة للطبيب المختار)'))
            : (t.reception?.noSlotsAvailable ?? (locale === 'en' ? 'No slots available on this day for the selected practitioner' : 'لا توجد أوقات متاحة في هذا اليوم للطبيب المختار'))}
        </div>
      ) : (
        <div className="space-y-3.5 mt-2">
          {/* Legend */}
          <div className="flex items-center gap-3.5 text-xs text-slate-500 pt-1 pb-1">
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded bg-emerald-400 inline-block" />{t.reception?.available ?? 'متاح'}</span>
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded bg-amber-300 inline-block" />{t.reception?.held ?? 'محجوز مؤقتاً'}</span>
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded bg-slate-200 inline-block" />{t.reception?.unavailable ?? 'غير متاح'}</span>
          </div>

          {(() => {
            const morningSlots = slots.filter((slot) => {
              const timeHHmm = slot.startTime.includes('T')
                ? slot.startTime.split('T')[1]?.slice(0, 5) ?? ''
                : slot.startTime.slice(0, 5);
              return timeHHmm < '13:00';
            });
            const eveningSlots = slots.filter((slot) => {
              const timeHHmm = slot.startTime.includes('T')
                ? slot.startTime.split('T')[1]?.slice(0, 5) ?? ''
                : slot.startTime.slice(0, 5);
              return timeHHmm >= '13:00';
            });

            const renderSlotBtn = (slot: Slot) => {
              const timeHHmm = slot.startTime.includes('T')
                ? slot.startTime.split('T')[1]?.slice(0, 5) ?? ''
                : slot.startTime.slice(0, 5);
              const isSelected = timeHHmm === selectedSlot;
              const isHeld = !slot.isAvailable && !!slot.holdExpiresAt;
              const isBooked = !slot.isAvailable && !slot.holdExpiresAt;

              return (
                <button
                  key={slot.startTime}
                  type="button"
                  disabled={!slot.isAvailable}
                  onClick={() => handleSlotClick(slot)}
                  title={
                    isHeld ? (t.reception?.held ?? 'محجوز مؤقتاً') :
                    isBooked ? (t.reception?.alreadyBooked ?? 'مشغول بالفعل') :
                    `${t.reception?.bookAtTime ?? 'حجز عند'} ${formatSlotTime(timeHHmm, locale)}`
                  }
                  className={cn(
                    'min-h-[50px] py-1.5 px-2 flex flex-col items-center justify-center rounded-xl text-xs font-mono font-semibold transition-all border',
                    isSelected
                      ? 'bg-emerald-600 text-white border-emerald-700 shadow-sm ring-2 ring-emerald-400/40'
                      : slot.isAvailable
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100 hover:border-emerald-400 cursor-pointer'
                      : isHeld
                      ? 'bg-amber-50 text-amber-700 border-amber-200 cursor-not-allowed opacity-70'
                      : 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed'
                  )}
                >
                  <span>{formatSlotTime(timeHHmm, locale)}</span>
                  <span className={cn(
                    'text-[10px] font-sans font-normal mt-0.5',
                    isSelected ? 'text-emerald-100' : isHeld ? 'text-amber-600' : 'text-slate-500'
                  )}>
                    {locale === 'en' ? `${durationMinutes}m` : `د${durationMinutes}`}
                  </span>
                </button>
              );
            };

            return (
              <div className="space-y-4 pt-1.5">
                {morningSlots.length > 0 && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs font-bold text-slate-700 border-b border-slate-200/80 pb-1.5">
                      <span>{locale === 'en' ? 'Morning Slots (Before 1:00 PM)' : 'الفترة الصباحية (قبل 1:00 م)'}</span>
                      <span className="text-[11px] font-mono font-medium text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200/60">
                        {morningSlots.filter(s => s.isAvailable).length} {locale === 'en' ? 'available' : 'متاح'}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2.5">
                      {morningSlots.map(renderSlotBtn)}
                    </div>
                  </div>
                )}

                {eveningSlots.length > 0 && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs font-bold text-slate-700 border-b border-slate-200/80 pb-1.5">
                      <span>{locale === 'en' ? 'Evening Slots (After 1:00 PM)' : 'الفترة المسائية (بعد 1:00 م)'}</span>
                      <span className="text-[11px] font-mono font-medium text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200/60">
                        {eveningSlots.filter(s => s.isAvailable).length} {locale === 'en' ? 'available' : 'متاح'}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2.5">
                      {eveningSlots.map(renderSlotBtn)}
                    </div>
                  </div>
                )}
              </div>
            );
          })()}
        </div>
      )}
    </div>
  );
}
