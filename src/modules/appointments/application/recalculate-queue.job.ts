import { z } from 'zod';
import { erpnext } from '@/lib/erpnext/client';
import { writeQueueStateCache } from '../infrastructure/queue.cache';

const ActiveAppointmentSchema = z.object({
  name: z.string(),
  appointment_time: z.string(),
  position_in_queue: z.number().int().optional().nullable(),
});

const QueueRankUpdateResponseSchema = z.object({ name: z.string() });

/**
 * Recomputes waitingRank for all active appointments of a practitioner on a date.
 * Active = status not in ['Cancelled', 'Closed'].
 * Rank ordered by appointment_time ASC; position_in_queue breaks ties.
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
    ['status', 'not in', ['Cancelled', 'Closed', 'In Examination']],
  ]);

  const records = await erpnext.get(
    `/api/resource/Patient Appointment` +
      `?filters=${encodeURIComponent(filters)}` +
      `&fields=["name","appointment_time","position_in_queue"]` +
      `&order_by=appointment_time asc` +
      `&limit_page_length=200`,
    z.array(ActiveAppointmentSchema),
    { revalidate: 0 }
  );

  // Sort: primary = appointment_time (already sorted), secondary = booking_sequence
  const sorted = [...(records || [])].sort((a, b) => {
    const timeCompare = (a.appointment_time || '').localeCompare(b.appointment_time || '');
    if (timeCompare !== 0) return timeCompare;
    return (a.position_in_queue ?? 9999) - (b.position_in_queue ?? 9999);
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

  // Write Redis snapshot (60s TTL) for real-time reads
  await writeQueueStateCache(practitionerId, date, ranked);

  console.log(`[Queue] Recomputed ${ranked.length} waiting ranks for ${practitionerId} on ${date}`);
}
