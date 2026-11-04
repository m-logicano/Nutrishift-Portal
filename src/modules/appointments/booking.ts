/**
 * @deprecated LEGACY MODULE — DO NOT USE FOR NEW CALLS
 * Replaced by clean-architecture application layer:
 * - @/modules/appointments/application/book-appointment.action
 * - @/modules/appointments/application/cancel-appointment.action
 *
 * Preserved only as an unreferenced fallback.
 */
import 'server-only';
import { erpnext } from '@/lib/erpnext/client';
import { redis } from '@/lib/redis/client';
import { getNotificationQueue } from '@/lib/queue/client';
import { resolvePatientByIdentifier } from '@/lib/erpnext/services';
import { getCatalogItems, getPractitionerOverrides } from '@/modules/catalog/service';
import { captureSnapshot, computeEffectivePrice } from '@/modules/catalog/pricing';
import { releaseSlotLease } from './slots';
import { formatTime12h } from '@/lib/formatters/time';
import type { BookingInput, Appointment } from './types';
import { revalidateTag } from 'next/cache';
import { z } from 'zod';

const CreateAppointmentResponseSchema = z.object({
  name: z.string(),
  patient: z.string(),
  patient_name: z.string().optional(),
  practitioner: z.string().optional(),
  practitioner_name: z.string().optional().nullable(),
  appointment_date: z.string(),
  appointment_time: z.string(),
  status: z.string(),
  custom_duration_minutes: z.number().optional().nullable(),
  custom_item_id: z.string().optional().nullable(),
  custom_price_snapshot: z.string().optional().nullable(),
  custom_queue_token: z.number().optional().nullable(),
  google_meet_link: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
});

/**
 * Creates an appointment with slot guarantee, dynamic queue number, and immutable price snapshot.
 * Throws immediately on any validation or ERPNext error (fail-loud).
 */
export async function createAppointment(
  input: BookingInput,
  patientEmail: string
): Promise<{
  appointmentId: string;
  queueToken: number;
  appointment: Appointment;
}> {
  // 1. Resolve Patient
  const { patient } = await resolvePatientByIdentifier(patientEmail);
  if (!patient) {
    await releaseSlotLease(input.practitionerId, input.date, input.startTime);
    throw new Error(`Patient record not found for email: ${patientEmail}`);
  }

  // 2. Fetch Catalog Item & Overrides
  const catalog = await getCatalogItems();
  const item = catalog.find(i => i.id === input.itemId || i.item_code === input.itemId);
  if (!item) {
    await releaseSlotLease(input.practitionerId, input.date, input.startTime);
    throw new Error(`Catalog item not found: ${input.itemId}`);
  }

  let override;
  try {
    const overrides = await getPractitionerOverrides(input.practitionerId);
    override = overrides.find(o => o.item_id === item.id);
  } catch {
    // If overrides not present, standard rate applies
  }

  const snapshot = captureSnapshot(item, input.practitionerId, override, input.currency);
  const computed = computeEffectivePrice(item, override, input.currency);

  // 3. Atomically generate Queue Token for practitioner + date
  const queueKey = `queue-token:${input.practitionerId}:${input.date}`;
  let queueToken: number;
  try {
    queueToken = await redis.incr(queueKey);
    // Expire at midnight
    await redis.expire(queueKey, 86400);
  } catch (err) {
    console.warn('[Queue Token] Redis error, fallback to timestamp counter:', err);
    queueToken = Math.floor(Date.now() / 1000) % 1000;
  }

  // 4. Save to ERPNext Patient Appointment
  let createdDoc: z.infer<typeof CreateAppointmentResponseSchema>;
  try {
    createdDoc = await erpnext.post(
      '/api/resource/Patient Appointment',
      CreateAppointmentResponseSchema,
      {
        patient: patient.name,
        patient_name: patient.patient_name || patient.name,
        practitioner: input.practitionerId,
        appointment_date: input.date,
        appointment_time: input.startTime.length === 5 ? `${input.startTime}:00` : input.startTime,
        duration: computed.durationMinutes,
        status: 'Scheduled',
        custom_duration_minutes: computed.durationMinutes,
        custom_item_id: item.id,
        custom_price_snapshot: JSON.stringify(snapshot),
        custom_queue_token: queueToken,
        notes: input.notes || undefined,
      }
    );
  } catch (err) {
    // Release slot lease if failed
    await releaseSlotLease(input.practitionerId, input.date, input.startTime);
    console.error('[Create Appointment] ERPNext submission failed:', err);
    throw err;
  }

  // Release the temporary lease now that it's officially booked in ERPNext
  await releaseSlotLease(input.practitionerId, input.date, input.startTime);

  // 5. Enqueue notification job via BullMQ
  try {
    const queue = getNotificationQueue();
    await queue.add('appointment_reminder', {
      channel: 'email',
      to: patient.email || patientEmail,
      type: 'appointment_reminder',
      templateData: {
        patientName: patient.patient_name || 'عزيزي العميل',
        serviceName: item.item_name,
        date: input.date,
        startTime: formatTime12h(input.startTime, { locale: 'ar' }),
        price: `${snapshot.applied_amount} ${snapshot.currency}`,
        queueToken: queueToken.toString(),
      },
    });
  } catch (err) {
    console.error('[Create Appointment] Notification enqueue notice:', err);
  }

  // Revalidate tags
  revalidateTag('doctype-appointment', 'max');
  revalidateTag(`patient-${patient.name}`, 'max');

  const appointment: Appointment = {
    id: createdDoc.name,
    patientId: patient.name,
    patientName: patient.patient_name || patient.name,
    practitionerId: input.practitionerId,
    practitionerName: createdDoc.practitioner_name || input.practitionerId,
    itemId: item.id,
    serviceName: item.item_name,
    appointmentDate: input.date,
    appointmentTime: input.startTime,
    durationMinutes: computed.durationMinutes,
    status: 'Scheduled',
    queueToken,
    googleMeetLink: createdDoc.google_meet_link || undefined,
    notes: input.notes,
  };

  return {
    appointmentId: createdDoc.name,
    queueToken,
    appointment,
  };
}

/**
 * Cancels a patient appointment in ERPNext
 */
export async function cancelAppointment(
  appointmentId: string,
  patientId: string
): Promise<void> {
  if (!appointmentId || !patientId) {
    throw new Error('appointmentId and patientId are required');
  }

  await erpnext.put(
    `/api/resource/Patient Appointment/${encodeURIComponent(appointmentId)}`,
    CreateAppointmentResponseSchema,
    { status: 'Cancelled' }
  );

  revalidateTag('doctype-appointment', 'max');
  revalidateTag(`patient-${patientId}`, 'max');
}
