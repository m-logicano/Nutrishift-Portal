import { z } from 'zod';
import { erpnext } from '@/lib/erpnext/client';
import { APPOINTMENTS_CONFIG } from '@/config/appointments';
import { TERMINAL_STATUSES } from '../domain/appointment.types';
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
    ['status', 'not in', [...TERMINAL_STATUSES]],
  ]);

  const records = await erpnext.get(
    `/api/resource/Patient Appointment` +
      `?filters=${encodeURIComponent(filters)}` +
      `&fields=["appointment_time","duration","status"]` +
      `&limit_page_length=${APPOINTMENTS_CONFIG.pagination.defaultBatchPageSize}`,
    z.array(BookedAppointmentSchema),
    { revalidate: 0 } // always fresh for slot availability
  );

  return (records || []).map((rec) => {
    const [h, m] = rec.appointment_time.split(':').map(Number);
    const startMinutes = (h || 0) * 60 + (m || 0);
    const durationMinutes =
      rec.duration && rec.duration > 0
        ? rec.duration
        : APPOINTMENTS_CONFIG.defaults.durationMinutes;
    return {
      startMinutes,
      endMinutes: startMinutes + durationMinutes,
    };
  });
}
