'use client';

import { useState, useEffect } from 'react';
import { getClinicNowMinutes, CLINIC_TIMEZONE } from '@/lib/timezone';
import { formatTime12h } from '@/lib/formatters/time';

export interface ClinicClockState {
  /** Current minutes from midnight in clinic timezone (0–1439) */
  nowMinutes: number;
  /** Formatted 12-hour string (e.g. '06:45 م') */
  formatted12h: string;
  /** ISO timestamp of last tick */
  timestamp: string;
}

function resolveClockState(timeZone: string = CLINIC_TIMEZONE): ClinicClockState {
  const now = new Date();
  const minutes = getClinicNowMinutes(now, timeZone);
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  const timeStr = `${hours.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}`;
  const formatted12h = formatTime12h(timeStr, { locale: 'ar', fallback: timeStr });

  return {
    nowMinutes: minutes,
    formatted12h,
    timestamp: now.toISOString(),
  };
}

/**
 * Reactive clock hook anchored to clinic local timezone (Africa/Cairo).
 * Ticks on the specified interval (default 30,000ms = 30s) to keep
 * waiting duration counters and queue projection bars continuously updated.
 */
export function useClinicClock(
  intervalMs: number = 30_000,
  timeZone: string = CLINIC_TIMEZONE
): ClinicClockState {
  const [clock, setClock] = useState<ClinicClockState>(() => resolveClockState(timeZone));

  useEffect(() => {
    const timer = setInterval(() => {
      setClock(resolveClockState(timeZone));
    }, intervalMs);

    return () => clearInterval(timer);
  }, [intervalMs, timeZone]);

  return clock;
}
