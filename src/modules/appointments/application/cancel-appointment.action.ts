import 'server-only';

import { z } from 'zod';
import { erpnext } from '@/lib/erpnext/client';
import { revalidateTag } from 'next/cache';
import { getAppointmentQueue } from '@/lib/queue/client';
import { logAudit } from '@/lib/audit/logger';
import { canCancelAppointment } from '../domain/appointment.types';

const CancelInputSchema = z.object({
  appointmentId: z.string().min(1),
  patientId: z.string().min(1).optional(),
  practitionerId: z.string().min(1).optional(),
  appointmentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  reason: z.string().max(500).optional(),
  actorEmail: z.string().optional(),
  actorRole: z.string().optional(),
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

export async function cancelAppointment(rawInput: unknown): Promise<{ success: boolean }> {
  const input = CancelInputSchema.parse(rawInput);

  // 1. Fetch current appointment state for lifecycle & ownership validation
  const existing = await erpnext.get(
    `/api/resource/Patient Appointment/${encodeURIComponent(input.appointmentId)}`,
    ExistingAppointmentSchema,
    { revalidate: 0 }
  );

  if (!existing) {
    throw new Error(`الموعد غير موجود: ${input.appointmentId}`);
  }

  // 2. Lifecycle State Guard
  if (!canCancelAppointment(existing.status)) {
    throw new Error(`لا يمكن إلغاء الموعد لأنه في حالة: ${existing.status}`);
  }

  // 3. Ownership Validation (unless staff actor role is provided)
  if (
    input.patientId &&
    existing.patient !== input.patientId &&
    input.actorRole !== 'admin' &&
    input.actorRole !== 'receptionist'
  ) {
    throw new Error('غير مصرح لك بإلغاء هذا الموعد');
  }

  const practitionerId = input.practitionerId || existing.practitioner || '';
  const appointmentDate = input.appointmentDate || existing.appointment_date || '';

  // 4. Update in ERPNext with typed response schema
  await erpnext.put(
    `/api/resource/Patient Appointment/${encodeURIComponent(input.appointmentId)}`,
    AppointmentPutResponseSchema,
    {
      status: 'Cancelled',
      ...(input.reason ? { notes: input.reason } : {}),
    }
  );

  // 5. Trigger Queue Recomputation (async BullMQ)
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
      console.warn('[Cancel Appointment] Failed to enqueue queue recalculation:', err);
    }
  }

  // 6. Audit Logging
  await logAudit({
    actor: input.actorEmail || input.patientId || existing.patient,
    actorRole: input.actorRole || 'patient',
    action: 'appointment.cancel',
    targetType: 'Patient Appointment',
    targetId: input.appointmentId,
    metadata: {
      patientId: existing.patient,
      practitionerId,
      appointmentDate,
      reason: input.reason,
    },
  });

  // 7. Invalidate Caches
  revalidateTag('doctype-appointment', { expire: 0 });
  revalidateTag(`patient-${existing.patient}`, { expire: 0 });

  return { success: true };
}
