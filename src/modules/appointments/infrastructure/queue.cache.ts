import { redis } from '@/lib/redis/client';
import { getClinicEndOfDayTTL } from '@/lib/timezone';
import { QUEUE_CONFIG } from '@/config/queue';
import { APPOINTMENTS_CONFIG } from '@/config/appointments';

/**
 * Key patterns:
 * slot-hold:{practitionerId}:{YYYY-MM-DD}:{HH:mm}   TTL 90s     — slot reservation (NX lock)
 * booking-seq:{practitionerId}:{YYYY-MM-DD}         TTL EoD     — INCR source for bookingSequenceNumber
 * queue-state:{practitionerId}:{YYYY-MM-DD}         TTL 60s     — cached LiveQueueEntry[] snapshot
 * doctor-delay:{practitionerId}:{YYYY-MM-DD}        TTL 300s    — cached delay minutes
 * alert-dedup:{appointmentId}:{alertType}:{rank}    TTL 21600s  — 6h dedup guard
 */

export interface HoldInterval {
  startMinutes: number;
  endMinutes: number;
  expiresAt: number;
  holderId: string;
  time: string;
}

/** Acquires a slot hold. Returns true if acquired (or re-entrantly held by holderId), false if already held. */
export async function acquireSlotHold(
  practitionerId: string,
  date: string,
  startTime: string, // 'HH:mm'
  ttlSeconds: number = QUEUE_CONFIG.redisTtl.slotHoldSeconds,
  holderId?: string,
  durationMinutes: number = APPOINTMENTS_CONFIG.defaults.durationMinutes
): Promise<boolean> {
  const key = `${QUEUE_CONFIG.keyPrefixes.slotHold}:${practitionerId}:${date}:${startTime}`;
  const expiry = Date.now() + ttlSeconds * 1000;
  const [h, m] = startTime.split(':').map(Number);
  const startMinutes = (h || 0) * 60 + (m || 0);
  const endMinutes = startMinutes + durationMinutes;

  const payload = JSON.stringify({
    holderId: holderId || 'unknown',
    expiry,
    startMinutes,
    endMinutes,
  });

  try {
    const existingRaw = await redis.get(key);
    if (existingRaw) {
      try {
        const existing = JSON.parse(existingRaw);
        if (holderId && existing.holderId === holderId) {
          // Re-entrant renewal by same holder
          await redis.set(key, payload, 'EX', ttlSeconds);
          return true;
        }
      } catch {
        if (holderId && existingRaw === holderId) {
          await redis.set(key, payload, 'EX', ttlSeconds);
          return true;
        }
      }
      return false; // Held by someone else
    }

    const res = await redis.set(key, payload, 'EX', ttlSeconds, 'NX');
    return res === 'OK';
  } catch (err) {
    console.error('[Redis Slot Hold] Failed to acquire lock:', err);
    return false;
  }
}

/** Releases a slot hold, verifying ownership if holderId is provided. */
export async function releaseSlotHold(
  practitionerId: string,
  date: string,
  startTime: string,
  holderId?: string
): Promise<void> {
  const key = `${QUEUE_CONFIG.keyPrefixes.slotHold}:${practitionerId}:${date}:${startTime}`;
  try {
    if (holderId) {
      const existingRaw = await redis.get(key);
      if (existingRaw) {
        try {
          const parsed = JSON.parse(existingRaw);
          if (parsed.holderId && parsed.holderId !== holderId && parsed.holderId !== 'unknown') {
            return; // Not owned by caller
          }
        } catch {
          if (existingRaw !== holderId && isNaN(Number(existingRaw))) {
            return;
          }
        }
      }
    }
    await redis.del(key);
  } catch (err) {
    console.error('[Redis Slot Hold] Failed to release lock:', err);
  }
}

/** Fetches all active slot holds using SCAN (never KEYS). */
export async function getActiveHolds(
  practitionerId: string,
  date: string
): Promise<Map<string, number>> {
  const pattern = `${QUEUE_CONFIG.keyPrefixes.slotHold}:${practitionerId}:${date}:*`;
  const heldSlots = new Map<string, number>();
  let cursor = '0';

  try {
    do {
      const [nextCursor, keys] = await redis.scan(cursor, 'MATCH', pattern, 'COUNT', 100);
      cursor = nextCursor;

      if (keys.length > 0) {
        const values = await redis.mget(...keys);
        keys.forEach((k, i) => {
          const timePart = k.split(':').pop(); // 'HH:mm'
          const val = values[i];
          if (timePart && val) {
            let expiry = 0;
            try {
              const parsed = JSON.parse(val);
              expiry = typeof parsed === 'object' && parsed.expiry ? Number(parsed.expiry) : Number(val);
            } catch {
              expiry = Number(val);
            }
            if (expiry > Date.now()) {
              heldSlots.set(timePart, expiry);
            }
          }
        });
      }
    } while (cursor !== '0');
  } catch (err) {
    console.warn('[Queue Cache] Redis scan warning:', err);
  }

  return heldSlots;
}

/** Fetches all active slot holds as duration-aware intervals using SCAN. */
export async function getActiveHoldIntervals(
  practitionerId: string,
  date: string
): Promise<HoldInterval[]> {
  const pattern = `${QUEUE_CONFIG.keyPrefixes.slotHold}:${practitionerId}:${date}:*`;
  const intervals: HoldInterval[] = [];
  let cursor = '0';

  try {
    do {
      const [nextCursor, keys] = await redis.scan(cursor, 'MATCH', pattern, 'COUNT', 100);
      cursor = nextCursor;

      if (keys.length > 0) {
        const values = await redis.mget(...keys);
        keys.forEach((k, i) => {
          const timePart = k.split(':').pop(); // 'HH:mm'
          const val = values[i];
          if (timePart && val) {
            try {
              const parsed = JSON.parse(val);
              const expiry = typeof parsed === 'object' && parsed.expiry ? Number(parsed.expiry) : Number(val);
              if (expiry > Date.now()) {
                const [h, m] = timePart.split(':').map(Number);
                const defaultStart = (h || 0) * 60 + (m || 0);
                intervals.push({
                  startMinutes: typeof parsed.startMinutes === 'number' ? parsed.startMinutes : defaultStart,
                  endMinutes: typeof parsed.endMinutes === 'number' ? parsed.endMinutes : defaultStart + APPOINTMENTS_CONFIG.defaults.durationMinutes,
                  expiresAt: expiry,
                  holderId: parsed.holderId || 'unknown',
                  time: timePart,
                });
              }
            } catch {
              const expiry = Number(val);
              if (expiry > Date.now()) {
                const [h, m] = timePart.split(':').map(Number);
                const defaultStart = (h || 0) * 60 + (m || 0);
                intervals.push({
                  startMinutes: defaultStart,
                  endMinutes: defaultStart + APPOINTMENTS_CONFIG.defaults.durationMinutes,
                  expiresAt: expiry,
                  holderId: 'unknown',
                  time: timePart,
                });
              }
            }
          }
        });
      }
    } while (cursor !== '0');
  } catch (err) {
    console.warn('[Queue Cache] Redis scan warning:', err);
  }

  return intervals;
}

/** Gets or increments the booking sequence counter. Expires at end of day. */
export async function nextBookingSequence(
  practitionerId: string,
  date: string
): Promise<number> {
  const key = `${QUEUE_CONFIG.keyPrefixes.bookingSeq}:${practitionerId}:${date}`;
  try {
    const seq = await redis.incr(key);

    // Set expiry only on first increment (seq === 1)
    if (seq === 1) {
      const ttl = getClinicEndOfDayTTL(date);
      await redis.expire(key, ttl);
    }

    return seq;
  } catch (err) {
    console.warn('[Queue Cache] Redis error generating booking sequence:', err);
    throw err;
  }
}

/** Writes the queue snapshot to Redis cache. */
export async function writeQueueStateCache(
  practitionerId: string,
  date: string,
  entries: unknown[]
): Promise<void> {
  const key = `${QUEUE_CONFIG.keyPrefixes.queueState}:${practitionerId}:${date}`;
  try {
    await redis.setex(key, QUEUE_CONFIG.redisTtl.queueStateSeconds, JSON.stringify(entries));
  } catch (err) {
    console.warn('[Queue Cache] Failed to write queue state to Redis:', err);
  }
}

/** Reads the queue snapshot from Redis cache (null if expired or missing). */
export async function readQueueStateCache<T = unknown>(
  practitionerId: string,
  date: string
): Promise<T[] | null> {
  const key = `${QUEUE_CONFIG.keyPrefixes.queueState}:${practitionerId}:${date}`;
  try {
    const raw = await redis.get(key);
    if (!raw) return null;
    return JSON.parse(raw) as T[];
  } catch {
    return null;
  }
}

/** Writes doctor delay cache (minutes late). */
export async function writeDoctorDelayCache(
  practitionerId: string,
  date: string,
  delayMinutes: number
): Promise<void> {
  const key = `${QUEUE_CONFIG.keyPrefixes.doctorDelay}:${practitionerId}:${date}`;
  try {
    await redis.setex(key, QUEUE_CONFIG.redisTtl.doctorDelaySeconds, String(delayMinutes));
  } catch (err) {
    console.warn('[Queue Cache] Failed to write doctor delay to Redis:', err);
  }
}

/** Reads doctor delay cache (null if not found). */
export async function readDoctorDelayCache(
  practitionerId: string,
  date: string
): Promise<number | null> {
  const key = `${QUEUE_CONFIG.keyPrefixes.doctorDelay}:${practitionerId}:${date}`;
  try {
    const raw = await redis.get(key);
    if (!raw) return null;
    const val = Number(raw);
    return isNaN(val) ? null : val;
  } catch {
    return null;
  }
}

export const getDoctorDelayCache = readDoctorDelayCache;
export const setDoctorDelayCache = writeDoctorDelayCache;

/** Writes doctor pacing telemetry cache. */
export async function setDoctorPacingCache(
  practitionerId: string,
  date: string,
  pacingMultiplier: number
): Promise<void> {
  const key = `${QUEUE_CONFIG.keyPrefixes.doctorPacing}:${practitionerId}:${date}`;
  try {
    await redis.setex(key, QUEUE_CONFIG.redisTtl.doctorDelaySeconds, String(pacingMultiplier));
  } catch (err) {
    console.warn('[Queue Cache] Failed to write doctor pacing to Redis:', err);
  }
}

export const writeDoctorPacingCache = setDoctorPacingCache;

/** Reads doctor pacing telemetry cache (null if not found). */
export async function getDoctorPacingCache(
  practitionerId: string,
  date: string
): Promise<number | null> {
  const key = `${QUEUE_CONFIG.keyPrefixes.doctorPacing}:${practitionerId}:${date}`;
  try {
    const raw = await redis.get(key);
    if (!raw) return null;
    const val = Number(raw);
    return isNaN(val) ? null : val;
  } catch {
    return null;
  }
}

export const readDoctorPacingCache = getDoctorPacingCache;

/** Records an alert deduplication guard. Returns true if recorded, false if duplicate. */
export async function recordAlertDedup(
  appointmentId: string,
  alertType: string,
  rank: number | string
): Promise<boolean> {
  const key = `${QUEUE_CONFIG.keyPrefixes.alertDedup}:${appointmentId}:${alertType}:${rank}`;
  try {
    const res = await redis.set(key, '1', 'EX', QUEUE_CONFIG.redisTtl.alertDedupSeconds, 'NX');
    return res === 'OK';
  } catch (err) {
    console.warn('[Queue Cache] Failed to record alert dedup to Redis:', err);
    return false;
  }
}

/** Acquires a short exclusive lock for booking inside a sequential period. */
export async function acquireSequentialPeriodLock(
  practitionerId: string,
  date: string,
  periodIndex: number,
  ttlSeconds: number = APPOINTMENTS_CONFIG.sequential.periodLockTtlSeconds
): Promise<boolean> {
  const key = `${QUEUE_CONFIG.keyPrefixes.seqPeriodLock}:${practitionerId}:${date}:${periodIndex}`;
  try {
    const res = await redis.set(key, String(Date.now()), 'EX', ttlSeconds, 'NX');
    return res === 'OK';
  } catch (err) {
    console.error('[Queue Cache] Failed to acquire sequential period lock:', err);
    return false;
  }
}

/** Releases a sequential period booking lock. */
export async function releaseSequentialPeriodLock(
  practitionerId: string,
  date: string,
  periodIndex: number
): Promise<void> {
  const key = `${QUEUE_CONFIG.keyPrefixes.seqPeriodLock}:${practitionerId}:${date}:${periodIndex}`;
  try {
    await redis.del(key);
  } catch (err) {
    console.warn('[Queue Cache] Failed to release sequential period lock:', err);
  }
}

/**
 * Generates a monotonic per-period sequential turn number, ensuring it never collides
 * with existing turns even if earlier turns were cancelled or Redis was reset.
 */
export async function nextSequentialPeriodTurn(
  practitionerId: string,
  date: string,
  periodIndex: number,
  floorTurn: number = 0
): Promise<number> {
  const key = `${QUEUE_CONFIG.keyPrefixes.seqPeriodTurn}:${practitionerId}:${date}:${periodIndex}`;
  try {
    const seq = await redis.incr(key);
    const ttl = getClinicEndOfDayTTL(date);
    if (seq === 1) {
      await redis.expire(key, ttl);
    }
    if (seq <= floorTurn) {
      const target = floorTurn + 1;
      await redis.set(key, String(target), 'EX', ttl);
      return target;
    }
    return seq;
  } catch (err) {
    console.warn('[Queue Cache] Redis error generating sequential turn number:', err);
    throw err;
  }
}

/** Reads the current sequential turn high-water mark for a period without incrementing. */
export async function getSequentialPeriodTurnFloor(
  practitionerId: string,
  date: string,
  periodIndex: number
): Promise<number> {
  const key = `${QUEUE_CONFIG.keyPrefixes.seqPeriodTurn}:${practitionerId}:${date}:${periodIndex}`;
  try {
    const raw = await redis.get(key);
    const val = raw ? Number(raw) : 0;
    return Number.isInteger(val) && val > 0 ? val : 0;
  } catch {
    return 0;
  }
}
