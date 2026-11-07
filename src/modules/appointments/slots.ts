/**
 * @deprecated LEGACY MODULE — DO NOT USE FOR NEW CALLS
 * Replaced by clean-architecture application & domain layers:
 * - @/modules/appointments/application/get-available-slots.action
 * - @/modules/appointments/domain/slot-generator
 * - @/modules/appointments/infrastructure/queue.cache
 *
 * Preserved for unit test backwards compatibility (`generateDailySlots`).
 */
import { redis } from '@/lib/redis/client';
import { erpnext } from '@/lib/erpnext/client';
import { z } from 'zod';
import type { Slot } from './types';
import { addMinutes, parse, format, isAfter, isBefore } from 'date-fns';

export interface GenerateSlotsParams {
  scheduleStart: string; // HH:mm
  scheduleEnd: string;   // HH:mm
  durationMinutes: number;
  bookedSlots: string[]; // ['10:00', '10:30']
  leasedSlots: Map<string, number>; // time -> expiryMs
  date: string;          // YYYY-MM-DD
  practitionerId: string;
}

/**
 * Pure function: splits schedule window into equal slots and computes availability
 */
export function generateDailySlots(params: GenerateSlotsParams): Slot[] {
  const {
    scheduleStart,
    scheduleEnd,
    durationMinutes,
    bookedSlots,
    leasedSlots,
    date,
    practitionerId,
  } = params;

  if (durationMinutes <= 0) {
    throw new Error('Duration must be positive');
  }

  const baseDate = parse(date, 'yyyy-MM-dd', new Date());
  const startDateTime = parse(scheduleStart, 'HH:mm', baseDate);
  const endDateTime = parse(scheduleEnd, 'HH:mm', baseDate);

  if (!isBefore(startDateTime, endDateTime)) {
    throw new Error('Invalid schedule boundaries: scheduleEnd must be after scheduleStart');
  }

  const slots: Slot[] = [];
  let currentStart = startDateTime;

  while (isBefore(currentStart, endDateTime)) {
    const currentEnd = addMinutes(currentStart, durationMinutes);
    if (isAfter(currentEnd, endDateTime)) {
      break;
    }

    const timeString = format(currentStart, 'HH:mm');
    const isBooked = bookedSlots.includes(timeString);
    const leaseExpiry = leasedSlots.get(timeString);
    const isLeased = leaseExpiry !== undefined && leaseExpiry > Date.now();

    slots.push({
      startTime: `${date}T${timeString}:00`,
      endTime: `${date}T${format(currentEnd, 'HH:mm')}:00`,
      practitionerId,
      isAvailable: !isBooked && !isLeased,
      status: isLeased ? 'held' : isBooked ? 'reserved' : 'available',
      reservedMinutes: 0,
      reservedPercentage: 0,
      conflicts: [],
      canAccommodate: !isBooked && !isLeased,
      isHeld: Boolean(isLeased),
      holdExpiresAt: isLeased ? leaseExpiry : undefined,
      hasConfirmedConflict: Boolean(isBooked),
    });

    currentStart = currentEnd;
  }

  return slots;
}

/**
 * Acquires an atomic slot lease in Redis (TTL = 120s by default)
 */
export async function acquireSlotLease(
  practitionerId: string,
  date: string,
  startTime: string,
  ttlSeconds: number = 120
): Promise<boolean> {
  const key = `slot-lease:${practitionerId}:${date}:${startTime}`;
  const now = Date.now();
  const expiry = now + ttlSeconds * 1000;

  try {
    const res = await redis.set(key, expiry.toString(), 'EX', ttlSeconds, 'NX');
    return res === 'OK';
  } catch (err) {
    console.error('[Redis Slot Lease] Failed to acquire lock:', err);
    return false;
  }
}

/**
 * Releases an atomic slot lease in Redis
 */
export async function releaseSlotLease(
  practitionerId: string,
  date: string,
  startTime: string
): Promise<void> {
  const key = `slot-lease:${practitionerId}:${date}:${startTime}`;
  try {
    await redis.del(key);
  } catch (err) {
    console.error('[Redis Slot Lease] Failed to release lock:', err);
  }
}

/**
 * Fetches available slots for a practitioner on a given date.
 * Throws on ERPNext errors (fail-loud policy).
 */
export async function getAvailableSlots(
  practitionerId: string,
  date: string,
  durationMinutes: number = 30
): Promise<Slot[]> {
  if (!practitionerId || !date) {
    throw new Error('practitionerId and date are required to fetch slots');
  }

  // 1. Fetch booked appointments from ERPNext
  const filters = JSON.stringify([
    ['practitioner', '=', practitionerId],
    ['appointment_date', '=', date],
    ['status', 'in', ['Scheduled', 'Checked In']],
  ]);

  const appointmentSchema = z.array(
    z.object({
      appointment_time: z.string(),
      status: z.string(),
    })
  );

  const existing = await erpnext.get<z.infer<typeof appointmentSchema>>(
    `/api/resource/Patient Appointment?filters=${encodeURIComponent(filters)}&fields=["appointment_time","status"]`,
    appointmentSchema,
    { revalidate: 0 }
  );

  const bookedSlots = (existing || []).map(a => a.appointment_time.slice(0, 5));

  // 2. Fetch active Redis leases
  const leasePattern = `slot-lease:${practitionerId}:${date}:*`;
  const leasedSlots = new Map<string, number>();

  try {
    const keys = await redis.keys(leasePattern);
    if (keys.length > 0) {
      const values = await redis.mget(...keys);
      keys.forEach((k, idx) => {
        const timePart = k.split(':').pop() || '';
        const expiry = Number(values[idx]);
        if (expiry > Date.now()) {
          leasedSlots.set(timePart, expiry);
        }
      });
    }
  } catch (err) {
    console.warn('[Slot Lease] Redis keys scan warning:', err);
  }

  // Standard clinic hours: 10:00 to 20:00 (10 AM to 8 PM)
  return generateDailySlots({
    scheduleStart: '10:00',
    scheduleEnd: '20:00',
    durationMinutes,
    bookedSlots,
    leasedSlots,
    date,
    practitionerId,
  });
}
