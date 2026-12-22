import {
  APPOINTMENTS_CONFIG,
  type BookingChannel,
  type BookingMode,
} from '@/config/appointments';
import { SlotUnavailableError } from '@/lib/errors';
import type { DoctorBreak } from '@/modules/roster/domain/roster.types';
import type { WorkingWindow } from '../infrastructure/schedule.repo';
import {
  computeSequentialEstimatedMinutes,
  filterBookingsForPeriod,
  toHHmm,
  toMinutes,
  type BookedInterval,
} from './slot-generator';

/**
 * Pure helper: projects practitioner working windows for a specific booking channel.
 * Staff/Reception sees all working periods at full bounds.
 * Patient Portal and Public share the online visibility rules configured per period.
 */
export function resolveEffectiveWindowsForChannel(
  windows: WorkingWindow[],
  channel: BookingChannel
): WorkingWindow[] {
  if (channel === 'staff') {
    return windows;
  }

  const effective: WorkingWindow[] = [];
  for (const w of windows) {
    const access = w.onlineAccess ?? 'all_hours';
    if (access === 'staff_only') {
      continue;
    }

    if (access === 'custom_window' && w.onlineFromTime && w.onlineToTime) {
      effective.push({
        ...w,
        parentFromTime: w.parentFromTime ?? w.fromTime,
        parentToTime: w.parentToTime ?? w.toTime,
        fromTime: w.onlineFromTime,
        toTime: w.onlineToTime,
      });
      continue;
    }

    effective.push(w);
  }

  return effective;
}

export interface ResolvedBookingPeriod {
  effectiveWindow: WorkingWindow;
  periodIndex: number;
  bookingMode: BookingMode;
}

/**
 * Resolves and validates the target working period for a booking/reschedule request,
 * enforcing channel visibility rules (`staff_only`, `custom_window`) and today's lead-time cutoff.
 */
export function resolveTargetPeriodForBooking(params: {
  workingWindows: WorkingWindow[];
  bookingChannel: BookingChannel;
  slotStartTime: string;
  durationMinutes: number;
  periodIndex?: number;
  isToday: boolean;
  nowMinutes?: number;
  leadTimeMinutes: number;
}): ResolvedBookingPeriod {
  const {
    workingWindows,
    bookingChannel,
    slotStartTime,
    durationMinutes,
    periodIndex,
    isToday,
    nowMinutes,
    leadTimeMinutes,
  } = params;

  const channelWindows = resolveEffectiveWindowsForChannel(workingWindows, bookingChannel);
  if (channelWindows.length === 0) {
    throw new SlotUnavailableError(slotStartTime);
  }

  const hasClockBounds = channelWindows.every(
    (w) => typeof w.fromTime === 'string' && typeof w.toTime === 'string'
  );
  if (!hasClockBounds) {
    const fallbackWindow = channelWindows[0];
    return {
      effectiveWindow: fallbackWindow,
      periodIndex: fallbackWindow.periodIndex ?? 0,
      bookingMode: fallbackWindow.bookingMode ?? 'time_slotted',
    };
  }

  const candidateStart = toMinutes(slotStartTime);
  const candidateEnd = candidateStart + durationMinutes;

  let matchedIndex = -1;
  if (periodIndex !== undefined) {
    matchedIndex = channelWindows.findIndex((w, idx) => (w.periodIndex ?? idx) === periodIndex);
    if (matchedIndex === -1) {
      throw new SlotUnavailableError(slotStartTime);
    }
  } else {
    // Prefer matching a time_slotted window covering [candidateStart, candidateEnd],
    // otherwise match a sequential window whose bounds contain candidateStart.
    matchedIndex = channelWindows.findIndex((w) => {
      const wStart = toMinutes(w.fromTime);
      const wEnd = toMinutes(w.toTime);
      if (w.bookingMode === 'sequential') {
        return candidateStart >= wStart && candidateStart < wEnd;
      }
      return candidateStart >= wStart && candidateEnd <= wEnd;
    });
    if (matchedIndex === -1) {
      throw new SlotUnavailableError(slotStartTime);
    }
  }

  const target = channelWindows[matchedIndex];
  const resolvedPeriodIndex = target.periodIndex ?? matchedIndex;
  const bookingMode: BookingMode = target.bookingMode ?? 'time_slotted';
  const effectiveStart = toMinutes(target.fromTime);
  const effectiveEnd = toMinutes(target.toTime);

  if (bookingMode === 'time_slotted') {
    if (candidateStart < effectiveStart || candidateEnd > effectiveEnd) {
      throw new SlotUnavailableError(slotStartTime);
    }
    if (isToday && nowMinutes !== undefined && candidateStart < nowMinutes + leadTimeMinutes) {
      throw new SlotUnavailableError(slotStartTime);
    }
  } else {
    if (isToday && nowMinutes !== undefined && nowMinutes + leadTimeMinutes >= effectiveEnd) {
      throw new SlotUnavailableError(slotStartTime);
    }
  }

  return {
    effectiveWindow: target,
    periodIndex: resolvedPeriodIndex,
    bookingMode,
  };
}

export interface SequentialAllocationResult {
  estimatedSlotStartTime: string;
  maxExistingTurn: number;
}

/**
 * Validates sequential period capacity (total + online quota) and computes the
 * monotonic turn floor and break-safe clamped estimated start time.
 */
export function validateAndPrepareSequentialAllocation(params: {
  window: WorkingWindow;
  periodIndex: number;
  booked: BookedInterval[];
  bookingChannel: BookingChannel;
  durationMinutes: number;
  isToday: boolean;
  nowMinutes?: number;
  leadTimeMinutes: number;
  breaks?: DoctorBreak[];
  approvedDelayMinutes?: number;
}): SequentialAllocationResult {
  const {
    window,
    periodIndex,
    booked,
    bookingChannel,
    durationMinutes,
    isToday,
    nowMinutes,
    leadTimeMinutes,
    breaks,
    approvedDelayMinutes,
  } = params;

  const periodBookings = filterBookingsForPeriod(booked, window, periodIndex);
  const maxCapacity = window.maxSequentialCapacity ?? APPOINTMENTS_CONFIG.sequential.defaultMaxCapacity;

  if (periodBookings.length >= maxCapacity) {
    throw new SlotUnavailableError(window.fromTime);
  }

  if (bookingChannel !== 'staff' && window.onlineMaxCapacity !== undefined) {
    const onlineBookedCount = periodBookings.filter(
      (b) => b.bookingChannel === 'patient_portal' || b.bookingChannel === 'public'
    ).length;
    if (onlineBookedCount >= window.onlineMaxCapacity) {
      throw new SlotUnavailableError(window.fromTime);
    }
  }

  const maxExistingTurn = periodBookings.reduce(
    (max, b, idx) => Math.max(max, b.sequentialTurnNumber ?? idx + 1),
    0
  );

  const estimatedMinutes = computeSequentialEstimatedMinutes({
    effectiveStart: toMinutes(window.fromTime),
    effectiveEnd: toMinutes(window.toTime),
    serviceDuration: durationMinutes,
    activeCountInPeriod: periodBookings.length,
    nowMinutes: isToday ? nowMinutes : undefined,
    leadTimeMinutes,
    approvedDelayMinutes,
    breaks,
  });

  return {
    estimatedSlotStartTime: toHHmm(estimatedMinutes),
    maxExistingTurn,
  };
}
