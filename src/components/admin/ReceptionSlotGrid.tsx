'use client';

import React, { useState, useEffect, useTransition, useCallback, useRef } from 'react';
import { Calendar, Clock, Loader2, RefreshCw, Sparkles } from 'lucide-react';
import { getAvailableSlotsAction } from '@/actions/appointments';
import type { Slot } from '@/modules/appointments/types';
import type { WorkingWindow } from '@/modules/appointments/infrastructure/schedule.repo';
import { formatWorkingWindows } from '@/modules/appointments/domain/schedule-formatter';
import { useSafeLocale } from '@/lib/i18n/LocaleContext';
import { cn } from '@/lib/utils';
import { getClinicToday } from '@/lib/timezone';
import { formatSlotTime, isArabicLocale } from '@/lib/formatters/time';
import { APPOINTMENTS_COPY } from '@/copy/appointments';
import { DateInput } from '@/components/ui/date-input';
import { SlotConflictPopover } from './SlotConflictPopover';
import { SequentialTurnCard } from '@/components/appointments/SequentialTurnCard';

export { formatSlotTime };

interface Props {
  practitionerId: string;
  durationMinutes?: number;
  requiredDurationMinutes?: number;
  selectedDate: string;
  onDateChange: (date: string) => void;
  selectedSlot: string | null; // HH:mm
  onSlotSelect: (slot: string | null) => void;
  onSlotMetaSelect?: (slot: Slot | null) => void;
  isPublic?: boolean;
  fetchSlotsAction?: (
    practitionerId: string,
    date: string,
    durationMinutes: number,
    locale: string
  ) => Promise<
    | {
        success: true;
        slots: Slot[];
        workingWindows?: WorkingWindow[];
        isDayOff: boolean;
        scheduleSummary?: string;
        totalSlots?: number;
        availableSlotsCount?: number;
      }
    | { success: false; error: string }
  >;
}

export function ReceptionSlotGrid({
  practitionerId,
  durationMinutes,
  requiredDurationMinutes,
  selectedDate,
  onDateChange,
  selectedSlot,
  onSlotSelect,
  onSlotMetaSelect,
  isPublic = false,
  fetchSlotsAction,
}: Props) {
  const { t, locale } = useSafeLocale();
  const effectiveDuration = requiredDurationMinutes ?? durationMinutes ?? 30;
  const isAr = isArabicLocale(locale);
  const dict = isAr ? APPOINTMENTS_COPY.ar.slots : APPOINTMENTS_COPY.en.slots;

  const [slots, setSlots] = useState<Slot[]>([]);
  const [workingWindows, setWorkingWindows] = useState<WorkingWindow[]>([]);
  const [isDayOff, setIsDayOff] = useState<boolean>(false);
  const [scheduleSummary, setScheduleSummary] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedPeriodIndex, setSelectedPeriodIndex] = useState<number | null>(null);
  const [isPending, startTransition] = useTransition();

  const today = getClinicToday();
  const [reloadToken, setReloadToken] = useState(0);

  const onSlotSelectRef = useRef(onSlotSelect);
  const onSlotMetaSelectRef = useRef(onSlotMetaSelect);
  const fetchSlotsActionRef = useRef(fetchSlotsAction);
  const failedToLoadMsgRef = useRef(t.reception?.failedToLoadSlots);

  useEffect(() => {
    onSlotSelectRef.current = onSlotSelect;
    onSlotMetaSelectRef.current = onSlotMetaSelect;
    fetchSlotsActionRef.current = fetchSlotsAction;
    failedToLoadMsgRef.current = t.reception?.failedToLoadSlots;
  });

  const loadSlots = useCallback(() => {
    setReloadToken((prev) => prev + 1);
  }, []);

  useEffect(() => {
    if (!practitionerId || !selectedDate) return;

    let isMounted = true;
    startTransition(async () => {
      setLoading(true);
      setError(null);
      setSelectedPeriodIndex(null);
      const slotFetcher = fetchSlotsActionRef.current || getAvailableSlotsAction;
      const res = await slotFetcher(practitionerId, selectedDate, effectiveDuration, locale);
      if (!isMounted) return;
      if (res.success) {
        setSlots(res.slots);
        setWorkingWindows(res.workingWindows ?? []);
        setIsDayOff(res.isDayOff ?? (res.workingWindows?.length === 0));
        setScheduleSummary(res.scheduleSummary ?? null);
      } else {
        setError(res.error || (failedToLoadMsgRef.current ?? 'تعذر تحميل المواعيد المتاحة لهذا الطبيب.'));
        setSlots([]);
        setIsDayOff(false);
        setWorkingWindows([]);
        setScheduleSummary(null);
      }
      setLoading(false);
    });

    onSlotSelectRef.current(null);
    onSlotMetaSelectRef.current?.(null);

    return () => {
      isMounted = false;
    };
  }, [practitionerId, selectedDate, effectiveDuration, locale, reloadToken]);

  const isSlotBookable = (s: Slot) => Boolean(s.isAvailable || (s.status === 'partially_reserved' && s.canAccommodate));

  const handleSlotClick = (slot: Slot) => {
    if (!isSlotBookable(slot)) return;
    const timeHHmm = slot.startTime.includes('T')
      ? slot.startTime.split('T')[1]?.slice(0, 5) ?? ''
      : slot.startTime.slice(0, 5);
    const sameSelection =
      timeHHmm === selectedSlot &&
      (slot.bookingMode !== 'sequential' || slot.periodIndex === selectedPeriodIndex);
    if (sameSelection) {
      setSelectedPeriodIndex(null);
      onSlotMetaSelectRef.current?.(null);
      onSlotSelectRef.current(null);
    } else {
      setSelectedPeriodIndex(slot.periodIndex ?? null);
      onSlotMetaSelectRef.current?.(slot);
      onSlotSelectRef.current(timeHHmm);
    }
  };

  const isLoading = loading || isPending;
  const totalSlotsCount = slots.length;
  const availableSlotsCount = slots.filter(isSlotBookable).length;

  return (
    <div className="space-y-6 pt-1.5">
      {/* Date & Doctor Schedule header */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
        <div className="space-y-2.5">
          <label className="text-xs font-bold text-slate-800 flex items-center gap-2 mb-2 leading-normal">
            <Calendar className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{t.reception?.appointmentDateLabel ?? 'تاريخ الموعد *'}</span>
          </label>
          <DateInput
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
                {dict.schedule.offDuty}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Slot grid header with capacity counter */}
      <div className="pt-5 mt-4 border-t border-slate-200/80 flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <Sparkles className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span className="text-xs font-bold text-slate-800 leading-normal">
              {t.reception?.availableSlots ?? 'الأوقات المتاحة'} ({effectiveDuration} {isAr ? 'دقيقة' : 'min'})
            </span>
          </div>
          {totalSlotsCount > 0 && (
            <span className="text-[11px] font-mono font-bold text-emerald-800 bg-emerald-100/80 border border-emerald-300 px-2.5 py-0.5 rounded-full shadow-2xs">
              {dict.capacity.pill(availableSlotsCount, totalSlotsCount)}
            </span>
          )}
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
      ) : slots.length === 0 || availableSlotsCount === 0 ? (
        <div className="min-h-[88px] p-5 flex items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50 text-xs text-slate-500 text-center leading-relaxed font-medium mt-2">
          {isDayOff
            ? dict.schedule.offDuty
            : slots.length === 0
            ? (scheduleSummary || t.reception?.noSlotsAvailable || (isAr ? 'لا توجد أوقات متاحة في هذا اليوم للطبيب المختار' : 'No slots available on this day for the selected practitioner'))
            : dict.capacity.fullyBookedNotice}
        </div>
      ) : (
        <div className="space-y-4 mt-2">
          {(() => {
            const sequentialSlots = slots.filter((slot) => slot.bookingMode === 'sequential');
            const timedSlots = slots.filter((slot) => slot.bookingMode !== 'sequential');

            const nightSlots = timedSlots.filter((slot) => {
              const timeHHmm = slot.startTime.includes('T')
                ? slot.startTime.split('T')[1]?.slice(0, 5) ?? ''
                : slot.startTime.slice(0, 5);
              return timeHHmm < '07:00';
            });
            const morningSlots = timedSlots.filter((slot) => {
              const timeHHmm = slot.startTime.includes('T')
                ? slot.startTime.split('T')[1]?.slice(0, 5) ?? ''
                : slot.startTime.slice(0, 5);
              return timeHHmm >= '07:00' && timeHHmm < '13:00';
            });
            const eveningSlots = timedSlots.filter((slot) => {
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

              const isHeld = slot.status === 'held' || Boolean(slot.isHeld);
              const isPending = slot.status === 'pending';
              const isReserved = slot.status === 'reserved';
              const isDisabled = slot.status === 'disabled';
              const isPartial = slot.status === 'partially_reserved';
              const isClickable = slot.isAvailable || (isPartial && slot.canAccommodate);

              // Two-tone gradient for partial slots
              const isConfirmedConflict = slot.hasConfirmedConflict || slot.conflicts?.some((c) => c.isConfirmed);
              const reservedColor = isConfirmedConflict ? '#fce8e6' : '#fef7e0';
              const freeColor = '#ecfdf5';
              const pct = slot.reservedPercentage && slot.reservedPercentage > 0
                ? slot.reservedPercentage
                : slot.reservedMinutes
                ? Math.min(Math.round((slot.reservedMinutes / effectiveDuration) * 100), 100)
                : 50;

              const gradientStyle = isPartial && slot.canAccommodate
                ? {
                    background: `linear-gradient(to right, ${reservedColor} ${pct}%, ${freeColor} ${pct}%)`,
                  }
                : undefined;

              return (
                <SlotConflictPopover
                  key={slot.startTime}
                  slot={slot}
                  effectiveDuration={effectiveDuration}
                  locale={locale}
                  isPublic={isPublic}
                >
                  <button
                    type="button"
                    aria-disabled={!isClickable}
                    onClick={() => {
                      if (isClickable) handleSlotClick(slot);
                    }}
                    style={gradientStyle}
                    className={cn(
                      'min-h-[50px] py-1.5 px-2 flex flex-col items-center justify-center rounded-xl text-xs font-mono font-semibold transition-all border relative overflow-hidden',
                      isSelected
                        ? 'bg-emerald-600 text-white border-emerald-700 shadow-sm ring-2 ring-emerald-400/40'
                        : isClickable && !isPartial
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100 hover:border-emerald-400 cursor-pointer'
                        : isClickable && isPartial
                        ? 'text-emerald-950 border-amber-300 hover:border-emerald-500 cursor-pointer shadow-2xs'
                        : isDisabled || (isPartial && !slot.canAccommodate)
                        ? 'bg-slate-100/90 text-slate-500 border-rose-200/80 cursor-not-allowed opacity-80 hover:border-rose-300'
                        : isHeld
                        ? 'bg-amber-50 text-amber-700 border-amber-200 cursor-not-allowed opacity-80'
                        : isPending
                        ? 'bg-[#fef7e0] text-[#ea8600] border-[#fdd663] cursor-not-allowed opacity-85 hover:border-amber-400'
                        : isReserved
                        ? 'bg-[#fce8e6] text-[#c5221f] border-[#f6c2be] cursor-not-allowed opacity-85 hover:border-rose-400'
                        : 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed opacity-75'
                    )}
                  >
                    <span>{formatSlotTime(timeHHmm, locale)}</span>
                    <div className="flex items-center gap-1 mt-0.5">
                      <span
                        className={cn(
                          'text-[10px] font-sans font-medium',
                          isSelected
                            ? 'text-emerald-100'
                            : isHeld
                            ? 'text-amber-700 font-semibold'
                            : isPending
                            ? 'text-amber-800 font-semibold'
                            : isReserved
                            ? 'text-rose-700 font-semibold'
                            : isDisabled
                            ? 'text-slate-500 font-semibold'
                            : isPartial && slot.canAccommodate
                            ? 'text-slate-800 font-bold'
                            : isClickable
                            ? 'text-emerald-700'
                            : 'text-slate-500'
                        )}
                      >
                        {isSelected
                          ? (isAr ? 'تم الاختيار' : 'Selected')
                          : isPartial && slot.canAccommodate
                          ? (slot.reservedMinutes ? `${slot.reservedMinutes}${isAr ? 'د' : 'm'}` : (isAr ? 'جزئي' : 'Partial'))
                          : isClickable
                          ? (isAr ? `د${effectiveDuration}` : `${effectiveDuration}m`)
                          : isHeld
                          ? (isAr ? 'محجوز' : 'Held')
                          : isPending
                          ? (isAr ? 'قيد التأكيد' : 'Pending')
                          : isReserved
                          ? (isAr ? 'مشغول' : 'Booked')
                          : (isAr ? 'غير متاح' : 'Unavailable')}
                      </span>
                    </div>
                  </button>
                </SlotConflictPopover>
              );
            };

            const nightAvailableCount = nightSlots.filter(isSlotBookable).length;
            const morningAvailableCount = morningSlots.filter(isSlotBookable).length;
            const eveningAvailableCount = eveningSlots.filter(isSlotBookable).length;

            return (
              <div className="space-y-4 pt-1.5">
                {sequentialSlots.length > 0 && (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between text-xs font-bold text-purple-900 border-b border-purple-200/80 pb-1.5">
                      <span>{dict.sequential.sectionTitle}</span>
                      <span className="text-[11px] font-mono font-medium text-purple-700 bg-purple-50 px-2 py-0.5 rounded-full border border-purple-200/60">
                        {dict.timeBands?.availableBadge(sequentialSlots.filter(isSlotBookable).length)}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {sequentialSlots.map((slot) => {
                        const timeHHmm = slot.startTime.includes('T')
                          ? slot.startTime.split('T')[1]?.slice(0, 5) ?? ''
                          : slot.startTime.slice(0, 5);
                        const isSeqSelected =
                          timeHHmm === selectedSlot &&
                          (selectedPeriodIndex === null || slot.periodIndex === selectedPeriodIndex);
                        return (
                          <SequentialTurnCard
                            key={`seq-${slot.periodIndex ?? slot.startTime}`}
                            slot={slot}
                            isSelected={isSeqSelected}
                            onSelect={handleSlotClick}
                            locale={locale}
                            variant="light"
                            isPublic={isPublic}
                          />
                        );
                      })}
                    </div>
                  </div>
                )}

                {timedSlots.length > 0 && (
                  <div className="flex items-center gap-3.5 text-xs text-slate-600 pt-1 pb-1 flex-wrap font-medium">
                    <span className="flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded bg-emerald-500 inline-block" />
                      {dict.legend.available}
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded bg-[#fdd663] border border-amber-400 inline-block" />
                      {dict.legend.pending}
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded bg-[#f6c2be] border border-rose-400 inline-block" />
                      {dict.legend.reserved}
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span
                        className="w-3.5 h-2.5 rounded inline-block border border-amber-300"
                        style={{ background: 'linear-gradient(to right, #fce8e6 50%, #ecfdf5 50%)' }}
                      />
                      {dict.legend.partiallyReserved}
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded bg-amber-500 inline-block" />
                      {dict.legend.held}
                    </span>
                  </div>
                )}

                {nightAvailableCount > 0 && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs font-bold text-slate-700 border-b border-purple-200/80 pb-1.5">
                      <span className="flex items-center gap-1.5 text-purple-900">
                        <span>{dict.timeBands?.night || (isAr ? 'فترة ما قبل الفجر (قبل 7:00 ص)' : 'Pre-Dawn Shift (Before 7:00 AM)')}</span>
                      </span>
                      <span className="text-[11px] font-mono font-medium text-purple-700 bg-purple-50 px-2 py-0.5 rounded-full border border-purple-200/60">
                        {dict.timeBands?.availableBadge(nightAvailableCount) || `${nightAvailableCount} ${isAr ? 'متاح' : 'available'}`}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2.5">
                      {nightSlots.map(renderSlotBtn)}
                    </div>
                  </div>
                )}

                {morningAvailableCount > 0 && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs font-bold text-slate-700 border-b border-slate-200/80 pb-1.5">
                      <span>{dict.timeBands?.morning || (isAr ? 'الفترة الصباحية (7:00 ص - 1:00 م)' : 'Morning Shift (7:00 AM - 1:00 PM)')}</span>
                      <span className="text-[11px] font-mono font-medium text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200/60">
                        {dict.timeBands?.availableBadge(morningAvailableCount) || `${morningAvailableCount} ${isAr ? 'متاح' : 'available'}`}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2.5">
                      {morningSlots.map(renderSlotBtn)}
                    </div>
                  </div>
                )}

                {eveningAvailableCount > 0 && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs font-bold text-slate-700 border-b border-slate-200/80 pb-1.5">
                      <span>{dict.timeBands?.evening || (isAr ? 'الفترة المسائية (بعد 1:00 م)' : 'Evening Shift (After 1:00 PM)')}</span>
                      <span className="text-[11px] font-mono font-medium text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200/60">
                        {dict.timeBands?.availableBadge(eveningAvailableCount) || `${eveningAvailableCount} ${isAr ? 'متاح' : 'available'}`}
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
