import { z } from 'zod';
import { erpnext } from '@/lib/erpnext/client';
import { APPOINTMENTS_CONFIG } from '@/config/appointments';
import { TERMINAL_STATUSES } from '../domain/appointment.types';
import type { BookedInterval } from '../domain/slot-generator';

const BookedAppointmentSchema = z.object({
  name: z.string().optional(),
  patient: z.string().optional().nullable(),
  patient_name: z.string().optional().nullable(),
  appointment_date: z.string().optional().nullable(),
  appointment_time: z.string(),
  duration: z.number().int().nonnegative().optional().nullable(), // native field — minutes
  status: z.string(),
  custom_confirmation_status: z.string().optional().nullable(),
  custom_payment_status: z.string().optional().nullable(),
  billing_item: z.string().optional().nullable(),
  appointment_type: z.string().optional().nullable(),
});

/**
 * Fetches booked appointments for overlap detection.
 * Returns pre-processed BookedInterval[] (minutes from midnight) enriched with appointment metadata.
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
      `&fields=["name","patient","patient_name","appointment_time","duration","status","custom_confirmation_status","custom_payment_status","billing_item","appointment_type"]` +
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

    const isConfirmed =
      rec.custom_confirmation_status === 'Confirmed' ||
      ['Checked In', 'In Examination', 'Closed'].includes(rec.status) ||
      rec.custom_payment_status === 'Paid';

    return {
      id: rec.name || '',
      patientId: rec.patient || '',
      patientName: rec.patient_name || 'مريض مسجل',
      serviceName: rec.billing_item || rec.appointment_type || 'كشف عيادة',
      status: rec.status,
      isConfirmed,
      startMinutes,
      endMinutes: startMinutes + durationMinutes,
    };
  });
}

export interface RangeBookedAppointment {
  id: string;
  patientId: string;
  patientName: string;
  appointmentDate: string;
  appointmentTime: string;
  durationMinutes: number;
  status: string;
  serviceName: string;
  isConfirmed?: boolean;
}

/**
 * Fetches booked appointments across a multi-day range for capacity and day-status calculation.
 */
export async function getRangeBookedAppointments(
  practitionerId: string,
  startDate: string,
  endDate: string
): Promise<RangeBookedAppointment[]> {
  const filters = JSON.stringify([
    ['practitioner', '=', practitionerId],
    ['appointment_date', 'between', [startDate, endDate]],
  ]);

  const records = await erpnext.get(
    `/api/resource/Patient Appointment` +
      `?filters=${encodeURIComponent(filters)}` +
      `&fields=["name","patient","patient_name","appointment_date","appointment_time","duration","status","custom_confirmation_status","custom_payment_status","billing_item","appointment_type"]` +
      `&order_by=appointment_date asc, appointment_time asc` +
      `&limit_page_length=500`,
    z.array(BookedAppointmentSchema),
    { revalidate: 0 }
  );

  return (records || []).map((rec) => {
    const isConfirmed =
      rec.custom_confirmation_status === 'Confirmed' ||
      ['Checked In', 'In Examination', 'Closed'].includes(rec.status) ||
      rec.custom_payment_status === 'Paid';

    return {
      id: rec.name || '',
      patientId: rec.patient || '',
      patientName: rec.patient_name || 'مريض مسجل',
      appointmentDate: rec.appointment_date || '',
      appointmentTime: rec.appointment_time,
      durationMinutes:
        rec.duration && rec.duration > 0
          ? rec.duration
          : APPOINTMENTS_CONFIG.defaults.durationMinutes,
      status: rec.status,
      serviceName: rec.billing_item || rec.appointment_type || 'كشف عيادة',
      isConfirmed,
    };
  });
}
