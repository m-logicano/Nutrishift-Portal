import type { WorkingWindow } from '../infrastructure/schedule.repo';

export interface BookedInterval {
  startMinutes: number; // minutes from midnight
  endMinutes: number;
}

export interface AvailableSlot {
  startTime: string; // 'HH:mm'
  endTime: string;   // 'HH:mm'
  durationMinutes: number;
  isAvailable: boolean;
  isHeld: boolean;
  holdExpiresAt?: number; // epoch ms
}

export function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

export function toHHmm(minutes: number): string {
  return `${Math.floor(minutes / 60).toString().padStart(2, '0')}:${(minutes % 60).toString().padStart(2, '0')}`;
}

/**
 * Duration-aware overlap: two intervals overlap if start1 < end2 AND end1 > start2.
 * Touching at boundaries (end1 === start2) is NOT an overlap (correct clinic behavior:
 * a 9:00–9:30 appointment does NOT block the 9:30 slot).
 */
export function intervalsOverlap(
  candidateStart: number,
  candidateEnd: number,
  existing: BookedInterval
): boolean {
  return candidateStart < existing.endMinutes && candidateEnd > existing.startMinutes;
}

/**
 * Pure function: generates available appointment slots for a practitioner day.
 *
 * @param workingWindows  From Practitioner Schedule (may be multiple windows e.g. morning + afternoon)
 * @param serviceDuration Effective duration in minutes (from resolveEffectiveDuration)
 * @param booked          Pre-processed booked intervals [{ startMinutes, endMinutes }]
 * @param held            Active Redis slot holds Map<'HH:mm', expiryMs>
 * @param nowMinutes      Current time in minutes from midnight (for today's date filtering)
 */
export function generateAvailableSlots(
  workingWindows: WorkingWindow[],
  serviceDuration: number,
  booked: BookedInterval[],
  held: Map<string, number>,
  nowMinutes?: number
): AvailableSlot[] {
  if (serviceDuration <= 0) {
    throw new Error('serviceDuration must be positive');
  }

  const slots: AvailableSlot[] = [];

  for (const window of workingWindows) {
    const windowStart = toMinutes(window.fromTime);
    const windowEnd = toMinutes(window.toTime);

    // For today: skip past slots (align to service duration boundary from window start)
    let cursor = windowStart;
    if (nowMinutes !== undefined && nowMinutes > windowStart) {
      const minutesPassed = nowMinutes - windowStart;
      const slotsPassed = Math.ceil(minutesPassed / serviceDuration);
      cursor = windowStart + slotsPassed * serviceDuration;
    }

    while (cursor + serviceDuration <= windowEnd) {
      const candidateEnd = cursor + serviceDuration;
      const startHHmm = toHHmm(cursor);

      const hasBookingConflict = booked.some((b) =>
        intervalsOverlap(cursor, candidateEnd, b)
      );

      const holdEntry = held.get(startHHmm);
      const isHeld = holdEntry !== undefined && holdEntry > Date.now();

      slots.push({
        startTime: startHHmm,
        endTime: toHHmm(candidateEnd),
        durationMinutes: serviceDuration,
        isAvailable: !hasBookingConflict && !isHeld,
        isHeld,
        holdExpiresAt: isHeld ? holdEntry : undefined,
      });

      cursor += serviceDuration;
    }
  }

  return slots;
}
