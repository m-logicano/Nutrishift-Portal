import { z } from 'zod';
import { erpnext } from '@/lib/erpnext/client';
import { APPOINTMENTS_CONFIG, type BookingChannel, type BookingMode } from '@/config/appointments';
import { TERMINAL_STATUSES } from '../domain/appointment.types';
import type { BookedInterval } from '../domain/slot-generator';
import { assertAppointmentSchemaError } from '@/lib/erpnext/appointment-schema-guard';
import {
  resolveAppointmentServiceLabel,
  resolvePersistedAppointmentDuration,
} from '../domain/appointment-duration-snapshot';
import { loadCatalogNameMap } from '@/modules/catalog/infrastructure/catalog-name-map';

const APPOINTMENT_DURATION_QUERY_FIELDS =
  '["name","patient","patient_name","appointment_date","appointment_time","duration","custom_duration_minutes","custom_catalog_item_id","custom_price_snapshot","status","custom_confirmation_status","custom_payment_status","billing_item","appointment_type","position_in_queue"]';

const BookedAppointmentSchema = z.object({
  name: z.string().optional(),
  patient: z.string().optional().nullable(),
  patient_name: z.string().optional().nullable(),
  appointment_date: z.string().optional().nullable(),
  appointment_time: z.string(),
  duration: z.number().int().nonnegative().optional().nullable(), // native field — minutes
  custom_duration_minutes: z.number().int().nonnegative().optional().nullable(),
  custom_catalog_item_id: z.string().optional().nullable(),
  custom_price_snapshot: z.string().optional().nullable(),
  status: z.string(),
  custom_confirmation_status: z.string().optional().nullable(),
  custom_payment_status: z.string().optional().nullable(),
  billing_item: z.string().optional().nullable(),
  appointment_type: z.string().optional().nullable(),
  position_in_queue: z.number().int().optional().nullable(),
});

async function fetchAppointmentsWithDurationGuard(endpoint: string) {
  try {
    return await erpnext.get(endpoint, z.array(BookedAppointmentSchema), { revalidate: 0 });
  } catch (err) {
    assertAppointmentSchemaError(err);
    throw err;
  }
}

function isAppointmentConfirmed(rec: z.infer<typeof BookedAppointmentSchema>): boolean {
  return (
    rec.custom_confirmation_status === 'Confirmed' ||
    ['Checked In', 'In Examination', 'Closed'].includes(rec.status) ||
    rec.custom_payment_status === 'Paid'
  );
}

/**
 * Fetches booked appointments for overlap detection.
 * Returns pre-processed BookedInterval[] (minutes from midnight) enriched with authoritative duration & service labels.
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

  const [records, catalogNameByCode] = await Promise.all([
    fetchAppointmentsWithDurationGuard(
      `/api/resource/Patient Appointment?filters=${encodeURIComponent(filters)}&fields=${APPOINTMENT_DURATION_QUERY_FIELDS}&limit_page_length=${APPOINTMENTS_CONFIG.pagination.defaultBatchPageSize}`
    ),
    loadCatalogNameMap(),
  ]);

  return (records || []).map((rec) => {
    const [h, m] = rec.appointment_time.split(':').map(Number);
    const startMinutes = (h || 0) * 60 + (m || 0);
    const resolved = resolvePersistedAppointmentDuration(rec, {
      appointmentId: rec.name,
      allowLegacyNullFallback: true,
    });
    const serviceName = resolveAppointmentServiceLabel(rec, {
      parsedSnapshot: resolved.parsedSnapshot,
      catalogNameByCode,
    });

    return {
      id: rec.name || '',
      patientId: rec.patient || '',
      patientName: rec.patient_name || 'مريض مسجل',
      serviceName,
      status: rec.status,
      isConfirmed: isAppointmentConfirmed(rec),
      startMinutes,
      endMinutes: startMinutes + resolved.durationMinutes,
      bookingMode: resolved.parsedSnapshot?.booking_mode,
      periodIndex: resolved.parsedSnapshot?.period_index,
      sequentialTurnNumber:
        resolved.parsedSnapshot?.sequential_turn_number ??
        (rec.position_in_queue && rec.position_in_queue > 0 ? rec.position_in_queue : undefined),
      bookingChannel: resolved.parsedSnapshot?.booking_channel,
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
  bookingMode?: BookingMode;
  periodIndex?: number;
  sequentialTurnNumber?: number;
  bookingChannel?: BookingChannel;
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

  const [records, catalogNameByCode] = await Promise.all([
    fetchAppointmentsWithDurationGuard(
      `/api/resource/Patient Appointment?filters=${encodeURIComponent(filters)}&fields=${APPOINTMENT_DURATION_QUERY_FIELDS}&order_by=appointment_date asc, appointment_time asc&limit_page_length=500`
    ),
    loadCatalogNameMap(),
  ]);

  return (records || []).map((rec) => {
    const resolved = resolvePersistedAppointmentDuration(rec, {
      appointmentId: rec.name,
      allowLegacyNullFallback: true,
    });
    const serviceName = resolveAppointmentServiceLabel(rec, {
      parsedSnapshot: resolved.parsedSnapshot,
      catalogNameByCode,
    });

    return {
      id: rec.name || '',
      patientId: rec.patient || '',
      patientName: rec.patient_name || 'مريض مسجل',
      appointmentDate: rec.appointment_date || '',
      appointmentTime: rec.appointment_time,
      durationMinutes: resolved.durationMinutes,
      status: rec.status,
      serviceName,
      isConfirmed: isAppointmentConfirmed(rec),
      bookingMode: resolved.parsedSnapshot?.booking_mode,
      periodIndex: resolved.parsedSnapshot?.period_index,
      sequentialTurnNumber:
        resolved.parsedSnapshot?.sequential_turn_number ??
        (rec.position_in_queue && rec.position_in_queue > 0 ? rec.position_in_queue : undefined),
      bookingChannel: resolved.parsedSnapshot?.booking_channel,
    };
  });
}
