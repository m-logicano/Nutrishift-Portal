'use client';

import React, { useState, useEffect, useTransition, useCallback } from 'react';
import { Calendar, Clock, Loader2, RefreshCw } from 'lucide-react';
import { getAvailableSlotsAction } from '@/actions/appointments';
import type { Slot } from '@/modules/appointments/types';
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

function formatSlotTime(isoOrHHmm: string): string {
  // accepts "YYYY-MM-DDTHH:mm:ss" or "HH:mm"
  const timePart = isoOrHHmm.includes('T')
    ? isoOrHHmm.split('T')[1]?.slice(0, 5) ?? isoOrHHmm
    : isoOrHHmm.slice(0, 5);
  const [h, m] = timePart.split(':').map(Number);
  const period = (h ?? 0) < 12 ? 'ص' : 'م';
  const displayH = (h ?? 0) % 12 || 12;
  return `${displayH}:${String(m ?? 0).padStart(2, '0')} ${period}`;
}

export function ReceptionSlotGrid({
  practitionerId,
  durationMinutes,
  selectedDate,
  onDateChange,
  selectedSlot,
  onSlotSelect,
}: Props) {
  const [slots, setSlots] = useState<Slot[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const today = getClinicToday();

  const loadSlots = useCallback(() => {
    if (!practitionerId || !selectedDate) return;
    setError(null);
    setLoading(true);
    startTransition(async () => {
      const res = await getAvailableSlotsAction(practitionerId, selectedDate, durationMinutes);
      if (res.success) {
        setSlots(res.slots);
      } else {
        setError(res.error);
        setSlots([]);
      }
      setLoading(false);
    });
  }, [practitionerId, selectedDate, durationMinutes]);

  useEffect(() => {
    loadSlots();
    // Clear selection when params change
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
    <div className="space-y-3">
      {/* Date selector */}
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <label className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-emerald-600" />
            تاريخ الموعد *
          </label>
          <input
            type="date"
            value={selectedDate}
            min={today}
            onChange={(e) => onDateChange(e.target.value)}
            className="w-full h-11 px-3.5 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20 transition-all"
          />
        </div>

        <div className="space-y-2">
          <label className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-emerald-600" />
            الوقت المحجوز
          </label>
          <div className="h-11 px-3.5 rounded-xl border border-slate-200 bg-slate-50 flex items-center text-sm font-mono text-emerald-800 font-semibold">
            {selectedSlot ? formatSlotTime(selectedSlot) : (
              <span className="text-slate-400 font-sans font-normal text-xs">اختر وقتاً من الشبكة أدناه</span>
            )}
          </div>
        </div>
      </div>

      {/* Slot grid header */}
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-slate-600">الأوقات المتاحة</span>
        <button
          type="button"
          onClick={loadSlots}
          disabled={isLoading}
          className="flex items-center gap-1 text-xs text-emerald-700 hover:text-emerald-900 transition-colors disabled:opacity-40"
        >
          <RefreshCw className={cn('w-3 h-3', isLoading && 'animate-spin')} />
          تحديث
        </button>
      </div>

      {/* Slot grid body */}
      {isLoading ? (
        <div className="h-24 flex items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/60">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <Loader2 className="w-4 h-4 animate-spin text-emerald-500" />
            جاري تحميل الأوقات المتاحة...
          </div>
        </div>
      ) : error ? (
        <div className="min-h-[80px] p-4 flex items-center justify-center rounded-xl border border-dashed border-red-200 bg-red-50 text-xs text-red-700 text-center leading-relaxed">
          {error}
        </div>
      ) : slots.length === 0 ? (
        <div className="min-h-[80px] p-4 flex items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50 text-xs text-slate-500 text-center leading-relaxed">
          لا توجد أوقات متاحة في هذا اليوم للطبيب المختار
        </div>
      ) : (
        <>
          {/* Legend */}
          <div className="flex items-center gap-3 text-[10px] text-slate-500">
            <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded bg-emerald-400 inline-block" />متاح</span>
            <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded bg-amber-300 inline-block" />محجوز مؤقتاً</span>
            <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded bg-slate-200 inline-block" />غير متاح</span>
          </div>

          <div className="grid grid-cols-4 gap-2">
            {slots.map((slot) => {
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
                    isHeld ? 'محجوز مؤقتاً' :
                    isBooked ? 'مشغول بالفعل' :
                    `حجز عند ${formatSlotTime(timeHHmm)}`
                  }
                  className={cn(
                    'h-10 rounded-xl text-xs font-mono font-semibold transition-all border',
                    isSelected
                      ? 'bg-emerald-600 text-white border-emerald-700 shadow-sm ring-2 ring-emerald-400/40'
                      : slot.isAvailable
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100 hover:border-emerald-400 cursor-pointer'
                      : isHeld
                      ? 'bg-amber-50 text-amber-700 border-amber-200 cursor-not-allowed opacity-70'
                      : 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed'
                  )}
                >
                  {formatSlotTime(timeHHmm)}
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
