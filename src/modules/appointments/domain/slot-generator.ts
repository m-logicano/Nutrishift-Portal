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

export interface GenerateSlotsOptions {
  bufferMinutes?: number;
  rasterMinutes?: number;
  leadTimeMinutes?: number;
  heldIntervals?: Array<{
    startMinutes: number;
    endMinutes: number;
    expiresAt?: number;
    holderId?: string;
  }>;
}

export function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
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
 * @param options         Configurable raster, buffer, lead-time, and hold intervals
 */
export function generateAvailableSlots(
  workingWindows: WorkingWindow[],
  serviceDuration: number,
  booked: BookedInterval[],
  held: Map<string, number>,
  nowMinutes?: number,
  options?: GenerateSlotsOptions
): AvailableSlot[] {
  if (serviceDuration <= 0) {
    throw new Error('serviceDuration must be positive');
  }

  const rasterMinutes = options?.rasterMinutes ?? serviceDuration;
  if (rasterMinutes <= 0) {
    throw new Error('rasterMinutes must be positive');
  }

  const bufferMinutes = options?.bufferMinutes ?? 0;
  const leadTimeMinutes = options?.leadTimeMinutes ?? 0;
  const heldIntervals = options?.heldIntervals ?? [];

  const slots: AvailableSlot[] = [];
  const MAX_SLOTS = 150;

  for (const window of workingWindows) {
    const windowStart = toMinutes(window.fromTime);
    const windowEnd = toMinutes(window.toTime);

    // Calculate initial cursor based on window start and optional nowMinutes + leadTimeMinutes
    let cursor = windowStart;
    if (nowMinutes !== undefined) {
      const effectiveCutoff = nowMinutes + leadTimeMinutes;
      if (effectiveCutoff > windowStart) {
        const minutesPassed = effectiveCutoff - windowStart;
        const stepsPassed = Math.ceil(minutesPassed / rasterMinutes);
        cursor = windowStart + stepsPassed * rasterMinutes;
      }
    }

    let slotCount = 0;
    while (cursor + serviceDuration <= windowEnd && slotCount < MAX_SLOTS) {
      const candidateEnd = cursor + serviceDuration;
      const startHHmm = toHHmm(cursor);

      // Check booking conflict with buffer:
      // candidate and booked conflict if:
      // candidateStart < b.endMinutes + bufferMinutes && candidateEnd + bufferMinutes > b.startMinutes
      const hasBookingConflict = booked.some((b) =>
        cursor < b.endMinutes + bufferMinutes && candidateEnd + bufferMinutes > b.startMinutes
      );

      // Check hold from map or heldIntervals
      const holdEntry = held.get(startHHmm);
      const isKeyHeld = holdEntry !== undefined && holdEntry > Date.now();

      const matchingIntervalHold = heldIntervals.find(
        (h) => (!h.expiresAt || h.expiresAt > Date.now()) && intervalsOverlap(cursor, candidateEnd, h)
      );

      const isHeld = isKeyHeld || matchingIntervalHold !== undefined;
      const holdExpiresAt = matchingIntervalHold?.expiresAt ?? (isKeyHeld ? holdEntry : undefined);

      slots.push({
        startTime: startHHmm,
        endTime: toHHmm(candidateEnd),
        durationMinutes: serviceDuration,
        isAvailable: !hasBookingConflict && !isHeld,
        isHeld,
        holdExpiresAt,
      });

      slotCount++;
      cursor += rasterMinutes;
    }
  }

  return slots;
}
