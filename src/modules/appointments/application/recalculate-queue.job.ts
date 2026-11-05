import { z } from 'zod';
import { erpnext } from '@/lib/erpnext/client';
import { QUEUE_CONFIG } from '@/config/queue';
import { APPOINTMENTS_CONFIG } from '@/config/appointments';
import { TERMINAL_STATUSES } from '../domain/appointment.types';
import { writeQueueStateCache } from '../infrastructure/queue.cache';
import { timeStringToMinutes } from '../domain/queue-card-timing';

const ActiveAppointmentSchema = z.object({
  name: z.string(),
  appointment_time: z.string(),
  custom_check_in_timestamp: z.string().optional().nullable(),
  position_in_queue: z.number().int().optional().nullable(),
});

const QueueRankUpdateResponseSchema = z.object({ name: z.string() });

/**
 * Recomputes waitingRank for all active appointments of a practitioner on a date.
 * Active = status not in TERMINAL_STATUSES and not 'In Examination'.
 * Rank ordered primarily by physical check-in timestamp (FIFO arrival).
 * Fallback to numeric appointment_time minutes and position_in_queue tie-breaker.
 * Writes rank back to ERPNext (position_in_queue) + updates Redis cache.
 *
 * Runs as a BullMQ background job — ERPNext client must work in standalone Node context.
 */
export async function recalculateWaitingRanks(
  practitionerId: string,
  date: string
): Promise<void> {
  const filters = JSON.stringify([
    ['practitioner', '=', practitionerId],
    ['appointment_date', '=', date],
    ['status', 'not in', [...TERMINAL_STATUSES, 'In Examination']],
  ]);

  const records = await erpnext.get(
    `/api/resource/Patient Appointment` +
      `?filters=${encodeURIComponent(filters)}` +
      `&fields=["name","appointment_time","custom_check_in_timestamp","position_in_queue"]` +
      `&limit_page_length=${APPOINTMENTS_CONFIG.pagination.defaultBatchPageSize}`,
    z.array(ActiveAppointmentSchema),
    { revalidate: 0 }
  );

  // Sort: primary = physical arrival (custom_check_in_timestamp ASC),
  // secondary = scheduled appointment time in minutes,
  // tie-breaker = original position_in_queue
  const sorted = [...(records || [])].sort((a, b) => {
    const aTs = a.custom_check_in_timestamp || '';
    const bTs = b.custom_check_in_timestamp || '';

    // If both checked in, earlier arrival has priority
    if (aTs && bTs) {
      const cmp = aTs.localeCompare(bTs);
      if (cmp !== 0) return cmp;
    } else if (aTs && !bTs) {
      return -1; // Checked-in patient comes before un-checked-in patient
    } else if (!aTs && bTs) {
      return 1;
    }

    // Secondary: numeric minutes of appointment_time
    const minA = timeStringToMinutes(a.appointment_time);
    const minB = timeStringToMinutes(b.appointment_time);
    if (minA !== minB) return minA - minB;

    // Fallback: position_in_queue
    const posA = a.position_in_queue ?? QUEUE_CONFIG.sorting.unrankedTieBreakerIndex;
    const posB = b.position_in_queue ?? QUEUE_CONFIG.sorting.unrankedTieBreakerIndex;
    return posA - posB;
  });

  // Assign ranks and batch-update ERPNext (individual PUTs — acceptable at clinic scale)
  const ranked = sorted.map((rec, index) => ({ name: rec.name, waitingRank: index + 1 }));

  await Promise.all(
    ranked.map((r) =>
      erpnext.put(
        `/api/resource/Patient Appointment/${encodeURIComponent(r.name)}`,
        QueueRankUpdateResponseSchema,
        { position_in_queue: r.waitingRank },
        { revalidate: false }
      )
    )
  );

  // Write Redis snapshot for real-time reads
  await writeQueueStateCache(practitionerId, date, ranked);

  console.log(`[Queue] Recomputed ${ranked.length} waiting ranks for ${practitionerId} on ${date}`);
}
