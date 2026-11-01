import 'server-only';
import { z } from 'zod';
import { erpnext } from '@/lib/erpnext/client';
import { getClinicDefaults } from './clinic-settings';
import { logAudit } from '@/lib/audit/logger';
import { syncMemberWithERPNext } from '@/lib/erpnext/services';
import { revalidateTag } from 'next/cache';
import { AppointmentDocSchema, type AppointmentDoc } from '@/lib/erpnext/types';

// Extended appointment schema with receptionist-desk additional fields
const DeskAppointmentDocSchema = AppointmentDocSchema.extend({
  practitioner: z.string().optional().nullable(),
  position_in_queue: z.number().optional().nullable(),
  paid_amount: z.number().optional().nullable(),
  billing_item: z.string().optional().nullable(),
  appointment_type: z.string().optional().nullable(),
  duration: z.number().optional().nullable(),
});

export interface TodayAppointmentItem {
  id: string;
  patientId: string;
  patientName: string;
  practitionerId?: string;
  practitionerName: string;
  appointmentDate: string;
  appointmentTime: string;
  status: string;
  queueSequence?: number;
  paidAmount?: number;
  billingItem?: string;
  appointmentType?: string;
  duration?: number;
  notes?: string;
}

export interface AppointmentFilters {
  date?: string;          // YYYY-MM-DD
  fromDate?: string;      // YYYY-MM-DD
  toDate?: string;        // YYYY-MM-DD
  status?: string;        // 'all' | 'Scheduled' | 'Checked In' | 'Closed' | 'Cancelled' | 'No-Show'
  practitionerId?: string;
  search?: string;
}

type DeskAppointmentDoc = z.infer<typeof DeskAppointmentDocSchema>;

/**
 * Retrieves all appointments scheduled for today across the clinic.
 */
export async function getTodayAppointments(targetDate?: string): Promise<TodayAppointmentItem[]> {
  const dateStr = targetDate || (await import('@/lib/timezone')).getClinicToday();
  return getAppointmentsList({ date: dateStr });
}

/**
 * Retrieves appointments with full search and filtering capabilities.
 */
export async function getAppointmentsList(filters?: AppointmentFilters): Promise<TodayAppointmentItem[]> {
  const listSchema = z.array(DeskAppointmentDocSchema);
  const conditions: (string | number | unknown[])[][] = [];

  if (filters?.date) {
    conditions.push(['appointment_date', '=', filters.date]);
  } else if (filters?.fromDate && filters?.toDate) {
    conditions.push(['appointment_date', 'between', [filters.fromDate, filters.toDate]]);
  } else if (filters?.fromDate) {
    conditions.push(['appointment_date', '>=', filters.fromDate]);
  }

  if (filters?.status && filters.status !== 'all') {
    if (filters.status === 'Scheduled') {
      conditions.push(['status', 'in', ['Scheduled', 'Open']]);
    } else {
      conditions.push(['status', '=', filters.status]);
    }
  }

  if (filters?.practitionerId) {
    conditions.push(['practitioner', '=', filters.practitionerId]);
  }

  try {
    const filterQuery = conditions.length > 0 ? `filters=${encodeURIComponent(JSON.stringify(conditions))}&` : '';
    const records = await erpnext.get<DeskAppointmentDoc[]>(
      `/api/resource/Patient Appointment?${filterQuery}fields=["name","patient","patient_name","appointment_date","appointment_time","practitioner","practitioner_name","status","notes","position_in_queue","paid_amount","billing_item","appointment_type","duration"]&order_by=appointment_date desc, appointment_time asc&limit_page_length=100`,
      listSchema,
      {
        revalidate: 30,
        tags: ['doctype-appointment'],
      }
    );

    let mapped = (records || []).map((rec) => ({
      id: rec.name,
      patientId: rec.patient,
      patientName: rec.patient_name || rec.patient,
      practitionerId: rec.practitioner || undefined,
      practitionerName: rec.practitioner_name || 'طبيب استشاري',
      appointmentDate: rec.appointment_date || '',
      appointmentTime: rec.appointment_time || '',
      status: rec.status || 'Open',
      queueSequence: rec.position_in_queue ?? undefined,
      paidAmount: rec.paid_amount ?? undefined,
      billingItem: rec.billing_item ?? undefined,
      appointmentType: rec.appointment_type ?? undefined,
      duration: rec.duration ?? 30,
      notes: rec.notes || undefined,
    }));

    if (filters?.search && filters.search.trim()) {
      const q = filters.search.trim().toLowerCase();
      mapped = mapped.filter((a) =>
        a.patientName.toLowerCase().includes(q) ||
        a.patientId.toLowerCase().includes(q) ||
        a.id.toLowerCase().includes(q)
      );
    }

    return mapped;
  } catch (err) {
    console.error('[Appointment Desk] Error fetching appointments list:', err);
    return [];
  }
}

/**
 * 1-Click Check-in / Status update for receptionist.
 */
export async function updateAppointmentStatus(
  appointmentId: string,
  newStatus: 'Checked In' | 'Closed' | 'Cancelled' | 'No-Show' | 'Scheduled',
  actor: { email: string; role: string },
  positionInQueue?: number
): Promise<boolean> {
  try {
    await erpnext.put(
      `/api/resource/Patient Appointment/${encodeURIComponent(appointmentId)}`,
      z.any(),
      { status: newStatus, ...(positionInQueue !== undefined ? { position_in_queue: positionInQueue } : {}) }
    );

    revalidateTag('doctype-appointment', { expire: 0 });

    await logAudit({
      actor: actor.email,
      actorRole: actor.role,
      action: 'appointment.status_update',
      targetType: 'Patient Appointment',
      targetId: appointmentId,
      metadata: { newStatus, positionInQueue },
    });

    return true;
  } catch (err) {
    console.error(`[Appointment Desk] Failed to update status for ${appointmentId}:`, err);
    throw new Error('Failed to update appointment status.');
  }
}
