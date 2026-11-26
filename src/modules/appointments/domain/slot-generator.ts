import type { WorkingWindow } from '../infrastructure/schedule.repo';
import type { SlotConflictItem, SlotStatus } from './appointment.types';
import { formatTime12h } from '@/lib/formatters/time';
import { APPOINTMENTS_COPY } from '@/copy/appointments';
import { hasBreakCollision } from '@/modules/roster/domain/break-calculator';
import type { DoctorBreak } from '@/modules/roster/domain/roster.types';

export interface BookedInterval {
  id?: string;
  patientId?: string;
  patientName?: string;
  serviceName?: string;
  status?: string;
  isConfirmed?: boolean;
  startMinutes: number; // minutes from midnight
  endMinutes: number;
}

export interface AvailableSlot {
  startTime: string; // 'HH:mm'
  endTime: string;   // 'HH:mm'
  durationMinutes: number;
  isAvailable: boolean;
  status: SlotStatus;
  reservedMinutes: number;
  reservedPercentage: number;
  conflicts: SlotConflictItem[];
  canAccommodate: boolean;
  canAccommodateReason?: string;
  isHeld: boolean;
  holdExpiresAt?: number; // epoch ms
  hasConfirmedConflict?: boolean;
  periodIndex?: number;
  periodName?: string;
}

export interface GenerateSlotsOptions {
  bufferMinutes?: number;
  rasterMinutes?: number;
  leadTimeMinutes?: number;
  locale?: 'ar' | 'en';
  breaks?: DoctorBreak[];
  approvedDelayMinutes?: number;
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
  const locale = options?.locale ?? 'ar';
  const dict = locale === 'en' ? APPOINTMENTS_COPY.en.slots : APPOINTMENTS_COPY.ar.slots;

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
      const overlappingBookings = booked.filter((b) =>
        intervalsOverlap(cursor, candidateEnd, b) ||
        (bufferMinutes > 0 && cursor < b.endMinutes + bufferMinutes && candidateEnd + bufferMinutes > b.startMinutes)
      );
      const hasBookingConflict = overlappingBookings.length > 0;

      // Extract conflict diagnostics
      const conflicts: SlotConflictItem[] = overlappingBookings.map((b) => ({
        id: b.id || '',
        patientId: b.patientId || '',
        patientName: b.patientName || (locale === 'en' ? 'Registered Patient' : 'مريض مسجل'),
        serviceName: b.serviceName || (locale === 'en' ? 'Clinic Consultation' : 'كشف عيادة'),
        status: b.status || 'Scheduled',
        isConfirmed: b.isConfirmed ?? false,
        startTime: toHHmm(b.startMinutes),
        endTime: toHHmm(b.endMinutes),
        startTime12h: formatTime12h(toHHmm(b.startMinutes), { locale }),
        endTime12h: formatTime12h(toHHmm(b.endMinutes), { locale }),
        durationMinutes: b.endMinutes - b.startMinutes,
      }));

      const hasConfirmedInSlot = conflicts.some((c) => c.isConfirmed);

      // Calculate occupied minutes inside the candidate interval
      let occupiedMinutesInSlot = 0;
      for (const b of overlappingBookings) {
        const overlapStart = Math.max(cursor, b.startMinutes);
        const overlapEnd = Math.min(candidateEnd, b.endMinutes);
        if (overlapEnd > overlapStart) {
          occupiedMinutesInSlot += overlapEnd - overlapStart;
        }
      }
      occupiedMinutesInSlot = Math.min(occupiedMinutesInSlot, serviceDuration);
      const reservedPercentage = serviceDuration > 0
        ? Math.min(Math.round((occupiedMinutesInSlot / serviceDuration) * 100), 100)
        : 0;

      // Check hold from map or heldIntervals
      const holdEntry = held.get(startHHmm);
      const isKeyHeld = holdEntry !== undefined && holdEntry > Date.now();

      const matchingIntervalHold = heldIntervals.find(
        (h) => (!h.expiresAt || h.expiresAt > Date.now()) && intervalsOverlap(cursor, candidateEnd, h)
      );

      const isHeld = isKeyHeld || matchingIntervalHold !== undefined;
      const holdExpiresAt = matchingIntervalHold?.expiresAt ?? (isKeyHeld ? holdEntry : undefined);

      // Check doctor break collision
      const breakCollision = options?.breaks
        ? hasBreakCollision(cursor, candidateEnd, options.breaks)
        : { hasBreak: false };
      const hasBreak = breakCollision.hasBreak;

      // Check approved delay
      const isBeforeApprovedDelay =
        options?.approvedDelayMinutes !== undefined && cursor < options.approvedDelayMinutes;

      const canAccommodate = !hasBookingConflict && !isHeld && !hasBreak && !isBeforeApprovedDelay;
      let canAccommodateReason: string | undefined;

      if (hasBreak) {
        canAccommodateReason =
          breakCollision.reason || (locale === 'en' ? 'Doctor Break Period' : 'فترة استراحة الطبيب');
      } else if (isBeforeApprovedDelay) {
        canAccommodateReason =
          locale === 'en' ? 'Delayed Start with Permission' : 'بدء دوام مؤجل بإذن مسبق';
      } else if (hasBookingConflict) {
        if (conflicts.length > 0) {
          const firstConflict = conflicts[0];
          canAccommodateReason = dict.cannotAccommodateReason(
            serviceDuration,
            occupiedMinutesInSlot || serviceDuration,
            firstConflict.startTime12h,
            firstConflict.endTime12h
          );
        } else {
          canAccommodateReason = locale === 'en'
            ? `Cannot fit ${serviceDuration} min appointment due to turnaround buffer (${bufferMinutes} mins)`
            : `لا يتسع لحجز ${serviceDuration} دقيقة بسبب وقت الراحة بين المواعيد (${bufferMinutes} دقيقة)`;
        }
      } else if (isHeld) {
        canAccommodateReason = dict.held;
      } else {
        canAccommodateReason = dict.availableDuration(serviceDuration);
      }

      let status: SlotStatus = 'available';
      if (hasBreak) {
        status = 'break';
      } else if (isBeforeApprovedDelay) {
        status = 'delayed_start';
      } else if (isHeld) {
        status = 'held';
      } else if (reservedPercentage >= 100) {
        status = hasConfirmedInSlot ? 'reserved' : 'pending';
      } else if (reservedPercentage > 0) {
        status = canAccommodate ? 'partially_reserved' : 'disabled';
      } else if (hasBookingConflict) {
        status = hasConfirmedInSlot ? 'reserved' : 'pending';
      } else {
        status = 'available';
      }

      slots.push({
        startTime: startHHmm,
        endTime: toHHmm(candidateEnd),
        durationMinutes: serviceDuration,
        isAvailable: !hasBookingConflict && !isHeld && !hasBreak && !isBeforeApprovedDelay,
        status,
        reservedMinutes: occupiedMinutesInSlot,
        reservedPercentage,
        conflicts,
        canAccommodate,
        canAccommodateReason,
        isHeld,
        holdExpiresAt,
        hasConfirmedConflict: hasConfirmedInSlot,
        periodIndex: window.periodIndex,
        periodName: window.periodName,
      });

      slotCount++;
      cursor += rasterMinutes;
    }
  }

  // Sort slots strictly ascending by startTime (guaranteeing monotonic day progression)
  return slots.sort((a, b) => a.startTime.localeCompare(b.startTime));
}
