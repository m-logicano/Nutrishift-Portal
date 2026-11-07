/**
 * Doctor Break Interval & Overlap Calculator
 * Location: src/modules/roster/domain/break-calculator.ts
 *
 * Parity with DoctorBreakRepository.php from mdiprove-local.
 */

import type { DoctorBreak } from './roster.types';

export function timeToMinutes(hhmm: string): number {
  const parts = hhmm.trim().split(':');
  const h = Number(parts[0] || '0');
  const m = Number(parts[1] || '0');
  return h * 60 + m;
}

export interface BreakCollisionResult {
  hasBreak: boolean;
  reason?: string;
  breakFrom?: string;
  breakTo?: string;
}

/**
 * Checks whether a candidate slot [slotStartMinutes, slotEndMinutes]
 * intersects any doctor break interval.
 *
 * Interval overlap rule: slotStart < breakEnd AND slotEnd > breakStart.
 * Touching boundaries (e.g. slot 13:30-14:00, break 14:00-15:00) does NOT overlap.
 */
export function hasBreakCollision(
  slotStartMinutes: number,
  slotEndMinutes: number,
  breaks: DoctorBreak[]
): BreakCollisionResult {
  if (!breaks || breaks.length === 0) {
    return { hasBreak: false };
  }

  for (const b of breaks) {
    const breakStart = timeToMinutes(b.breakFrom);
    const breakEnd = timeToMinutes(b.breakTo);

    if (breakEnd > breakStart) {
      if (slotStartMinutes < breakEnd && slotEndMinutes > breakStart) {
        return {
          hasBreak: true,
          reason: b.reason || 'فترة استراحة الطبيب',
          breakFrom: b.breakFrom,
          breakTo: b.breakTo,
        };
      }
    }
  }

  return { hasBreak: false };
}
