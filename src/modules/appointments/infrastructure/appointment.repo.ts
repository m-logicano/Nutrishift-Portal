import { z } from 'zod';
import { erpnext } from '@/lib/erpnext/client';
import type { BookedInterval } from '../domain/slot-generator';

const BookedAppointmentSchema = z.object({
  appointment_time: z.string(),
  duration: z.number().int().nonnegative().optional().nullable(), // native field — minutes
  status: z.string(),
});

/**
 * Fetches booked appointments for overlap detection.
 * Returns pre-processed BookedInterval[] (minutes from midnight).
 * Active states: Scheduled, Open, Checked In (exclude Cancelled and Closed).
 */
export async function getBookedIntervals(
  practitionerId: string,
  date: string
): Promise<BookedInterval[]> {
  const filters = JSON.stringify([
    ['practitioner', '=', practitionerId],
    ['appointment_date', '=', date],
    ['status', 'not in', ['Cancelled', 'Closed']],
  ]);

  const records = await erpnext.get(
    `/api/resource/Patient Appointment` +
      `?filters=${encodeURIComponent(filters)}` +
      `&fields=["appointment_time","duration","status"]` +
      `&limit_page_length=200`,
    z.array(BookedAppointmentSchema),
    { revalidate: 0 } // always fresh for slot availability
  );

  return (records || []).map((rec) => {
    const [h, m] = rec.appointment_time.split(':').map(Number);
    const startMinutes = (h || 0) * 60 + (m || 0);
    const durationMinutes = rec.duration && rec.duration > 0 ? rec.duration : 30; // fallback to 30 if null
    return {
      startMinutes,
      endMinutes: startMinutes + durationMinutes,
    };
  });
}
