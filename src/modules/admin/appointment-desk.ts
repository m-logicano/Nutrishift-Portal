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
});

export interface QuickBookingInput {
  patientName: string;
  phone: string;
  email?: string;
  practitionerId?: string;
  practitionerName?: string;
  appointmentDate: string; // YYYY-MM-DD
  appointmentTime: string; // HH:mm:ss or HH:mm
  feeType?: 'initial' | 'followUp' | 'vip';
  notes?: string;
}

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
  notes?: string;
}

/**
 * Retrieves all appointments scheduled for today across the clinic.
 */
type DeskAppointmentDoc = z.infer<typeof DeskAppointmentDocSchema>;

export async function getTodayAppointments(targetDate?: string): Promise<TodayAppointmentItem[]> {
  const dateStr = targetDate || (await import('@/lib/timezone')).getClinicToday();
  const listSchema = z.array(DeskAppointmentDocSchema);

  try {
    const records = await erpnext.get<DeskAppointmentDoc[]>(
      `/api/resource/Patient Appointment?filters=[["appointment_date","=","${dateStr}"]]&fields=["name","patient","patient_name","appointment_date","appointment_time","practitioner","practitioner_name","status","notes","position_in_queue","paid_amount"]&order_by=appointment_time asc`,
      listSchema,
      {
        revalidate: 60,
        tags: ['doctype-appointment', `appointments-${dateStr}`],
      }
    );

    return (records || []).map((rec) => ({
      id: rec.name,
      patientId: rec.patient,
      patientName: rec.patient_name || rec.patient,
      practitionerId: rec.practitioner || undefined,
      practitionerName: rec.practitioner_name || 'طبيب استشاري',
      appointmentDate: rec.appointment_date || dateStr,
      appointmentTime: rec.appointment_time || '',
      status: rec.status || 'Open',
      queueSequence: rec.position_in_queue ?? undefined,
      paidAmount: rec.paid_amount ?? undefined,
      notes: rec.notes || undefined,
    }));
  } catch (err) {
    console.error(`[Appointment Desk] Error fetching appointments for ${dateStr}:`, err);
    return [];
  }
}

/**
 * 1-Click Check-in / Status update for receptionist.
 */
export async function updateAppointmentStatus(
  appointmentId: string,
  newStatus: 'Checked In' | 'Closed' | 'Cancelled',
  actor: { email: string; role: string }
): Promise<boolean> {
  try {
    await erpnext.put(
      `/api/resource/Patient Appointment/${encodeURIComponent(appointmentId)}`,
      z.any(),
      { status: newStatus }
    );

    revalidateTag('doctype-appointment', { expire: 0 });

    await logAudit({
      actor: actor.email,
      actorRole: actor.role,
      action: 'appointment.status_update',
      targetType: 'Patient Appointment',
      targetId: appointmentId,
      metadata: { newStatus },
    });

    return true;
  } catch (err) {
    console.error(`[Appointment Desk] Failed to update status for ${appointmentId}:`, err);
    throw new Error('Failed to update appointment status.');
  }
}

/**
 * Quick Intake & Booking for Receptionist.
 * Automatically injects pre-configured clinic defaults (duration, branch, type, currency, fees).
 */
export async function bookQuickAppointment(
  input: QuickBookingInput,
  actor: { email: string; role: string }
): Promise<{ success: boolean; appointmentId: string; patientId: string }> {
  const defaults = await getClinicDefaults();

  // 1. Resolve or Create Patient in ERPNext (idempotent)
  const cleanEmail =
    input.email?.trim() ||
    `${input.phone.replace(/[^0-9]/g, '')}@portal.nutri-shift.com`;

  const syncResult = await syncMemberWithERPNext({
    email: cleanEmail,
    name: input.patientName,
    phone: input.phone,
    country: defaults.defaultCountry,
  });

  const patientId = syncResult.patient?.name;
  if (!patientId) {
    throw new Error('Failed to resolve or register patient in ERPNext.');
  }

  // 2. Resolve Doctor Name
  let doctorName = input.practitionerName;
  if (!doctorName && input.practitionerId) {
    const doc = defaults.activePractitioners.find((p) => p.id === input.practitionerId);
    doctorName = doc?.name;
  }
  if (!doctorName) {
    doctorName = defaults.activePractitioners[0]?.name || 'د. محمود مصطفى';
  }

  // 3. Normalize time (e.g. "14:30" -> "14:30:00")
  let formattedTime = input.appointmentTime.trim();
  if (formattedTime.length === 5) {
    formattedTime = `${formattedTime}:00`;
  }

  // 4. Resolve fee preset
  const feeType = input.feeType || 'initial';
  const fee =
    feeType === 'vip'
      ? defaults.consultationFees.vipEGP
      : feeType === 'followUp'
      ? defaults.consultationFees.followUpEGP
      : defaults.consultationFees.initialEGP;

  // 5. Create Patient Appointment in ERPNext
  const payload = {
    patient: patientId,
    patient_name: input.patientName,
    practitioner_name: doctorName,
    appointment_date: input.appointmentDate,
    appointment_time: formattedTime,
    duration: defaults.defaultAppointmentDurationMinutes,
    appointment_type: defaults.defaultAppointmentType,
    status: 'Open',
    paid_amount: fee,
    notes: input.notes
      ? `${input.notes} | رسوم الكشف: ${fee} ${defaults.defaultCurrency}`
      : `حجز سريع من مكتب الاستقبال | رسوم الكشف: ${fee} ${defaults.defaultCurrency}`,
  };

  const created = await erpnext.post<{ name: string }>(
    '/api/resource/Patient Appointment',
    z.object({ name: z.string() }),
    payload
  );

  // Invalidate cache
  revalidateTag('doctype-appointment', { expire: 0 });
  revalidateTag(`patient-${patientId}`, { expire: 0 });

  // Log audit
  await logAudit({
    actor: actor.email,
    actorRole: actor.role,
    action: 'appointment.create',
    targetType: 'Patient Appointment',
    targetId: created.name,
    metadata: {
      patientId,
      date: input.appointmentDate,
      time: formattedTime,
      doctor: doctorName,
      fee,
    },
  });

  return {
    success: true,
    appointmentId: created.name,
    patientId,
  };
}
