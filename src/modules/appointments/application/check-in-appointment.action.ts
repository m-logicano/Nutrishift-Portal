import 'server-only';

import { z } from 'zod';
import { erpnext } from '@/lib/erpnext/client';
import { revalidateTag } from 'next/cache';
import { getAppointmentQueue } from '@/lib/queue/client';
import { logAudit } from '@/lib/audit/logger';
import { canCheckInAppointment } from '../domain/appointment.types';

const CheckInInputSchema = z.object({
  appointmentId: z.string().min(1),
  patientId: z.string().min(1).optional(),
  practitionerId: z.string().min(1).optional(),
  appointmentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

const ExistingAppointmentSchema = z.object({
  name: z.string(),
  patient: z.string(),
  practitioner: z.string().optional().nullable(),
  appointment_date: z.string().optional().nullable(),
  status: z.string(),
});

const AppointmentPutResponseSchema = z.object({
  name: z.string(),
  status: z.string(),
});

export async function checkInAppointment(
  rawInput: unknown,
  actor: { email: string; role: string }
): Promise<{ success: boolean }> {
  const input = CheckInInputSchema.parse(rawInput);

  // 1. Fetch current appointment state to verify lifecycle guard
  const existing = await erpnext.get(
    `/api/resource/Patient Appointment/${encodeURIComponent(input.appointmentId)}`,
    ExistingAppointmentSchema,
    { revalidate: 0 }
  );

  if (!existing) {
    throw new Error(`الموعد غير موجود: ${input.appointmentId}`);
  }

  // 2. Lifecycle State Guard
  if (!canCheckInAppointment(existing.status)) {
    throw new Error(`لا يمكن تسجيل الحضور لموعد في حالة: ${existing.status}`);
  }

  const practitionerId = input.practitionerId || existing.practitioner || '';
  const appointmentDate = input.appointmentDate || existing.appointment_date || '';

  // 3. Update status in ERPNext with typed response schema
  await erpnext.put(
    `/api/resource/Patient Appointment/${encodeURIComponent(input.appointmentId)}`,
    AppointmentPutResponseSchema,
    { status: 'Checked In' }
  );

  // 4. Trigger Queue Recomputation (async BullMQ)
  if (practitionerId && appointmentDate) {
    try {
      const queue = getAppointmentQueue();
      await queue.add(
        'recalculate-queue',
        { practitionerId, date: appointmentDate },
        {
          jobId: `rq-${practitionerId}-${appointmentDate}`,
          removeOnComplete: true,
        }
      );
    } catch (err) {
      console.warn('[Check-In Appointment] Failed to enqueue queue recalculation:', err);
    }
  }

  // 5. Invalidate Caches
  revalidateTag('doctype-appointment', { expire: 0 });
  revalidateTag(`patient-${existing.patient}`, { expire: 0 });

  // 6. Audit Logging
  await logAudit({
    actor: actor.email,
    actorRole: actor.role,
    action: 'appointment.check_in',
    targetType: 'Patient Appointment',
    targetId: input.appointmentId,
    metadata: {
      patientId: existing.patient,
      practitionerId,
      appointmentDate,
    },
  });

  return { success: true };
}
