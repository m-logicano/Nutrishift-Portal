import 'server-only';

import { z } from 'zod';
import { revalidateTag } from 'next/cache';
import { erpnext } from '@/lib/erpnext/client';
import { getPractitioner, resolveServiceUnit } from '../infrastructure/practitioner.repo';
import { getPractitionerDaySchedule } from '../infrastructure/schedule.repo';
import { getBookedIntervals } from '../infrastructure/appointment.repo';
import {
  acquireSlotHold,
  releaseSlotHold,
  nextBookingSequence,
} from '../infrastructure/queue.cache';
import { intervalsOverlap } from '../domain/slot-generator';
import { canRescheduleAppointment } from '../domain/appointment.types';
import { getClinicDefaults } from '@/modules/admin/clinic-settings';
import { getNotificationQueue, getAppointmentQueue } from '@/lib/queue/client';
import { logAudit } from '@/lib/audit/logger';
import { SlotUnavailableError } from '@/lib/errors';
import { formatTime12h } from '@/lib/formatters/time';
import { QUEUE_CONFIG } from '@/config/queue';

const RescheduleInputSchema = z.object({
  appointmentId: z.string().min(1),
  newDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  newSlotStartTime: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/),
  reason: z.string().max(500).optional(),
  patientId: z.string().optional(),
  actorEmail: z.string().optional(),
  actorRole: z.string().optional(),
});

const ExistingAppointmentDetailSchema = z.object({
  name: z.string(),
  patient: z.string(),
  patient_name: z.string().optional().nullable(),
  practitioner: z.string(),
  practitioner_name: z.string().optional().nullable(),
  appointment_date: z.string(),
  appointment_time: z.string(),
  duration: z.number().optional().nullable(),
  status: z.string(),
  custom_catalog_item_id: z.string().optional().nullable(),
  custom_price_snapshot: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
  service_unit: z.string().optional().nullable(),
  appointment_type: z.string().optional().nullable(),
});

const AppointmentMutationResponseSchema = z.object({
  name: z.string(),
  status: z.string().optional(),
});

export async function rescheduleAppointment(
  rawInput: unknown,
  patientEmail: string
): Promise<{
  success: true;
  newAppointmentId: string;
  bookingSequenceNumber: number;
  newDate: string;
  newSlotStartTime: string;
}> {
  const input = RescheduleInputSchema.parse(rawInput);
  const newSlotStartTime = input.newSlotStartTime.slice(0, 5); // ensure HH:mm

  // 1. Fetch old appointment
  const oldAppointment = await erpnext.get(
    `/api/resource/Patient Appointment/${encodeURIComponent(input.appointmentId)}`,
    ExistingAppointmentDetailSchema,
    { revalidate: 0 }
  );

  if (!oldAppointment) {
    throw new Error(`الموعد المراد تغييره غير موجود: ${input.appointmentId}`);
  }

  // 2. Lifecycle State Guard
  if (!canRescheduleAppointment(oldAppointment.status)) {
    throw new Error(`لا يمكن إعادة جدولة الموعد لأنه في حالة: ${oldAppointment.status}`);
  }

  // 3. Ownership / Authorization Check
  if (
    input.patientId &&
    oldAppointment.patient !== input.patientId &&
    input.actorRole !== 'admin' &&
    input.actorRole !== 'receptionist'
  ) {
    throw new Error('غير مصرح لك بإعادة جدولة هذا الموعد');
  }

  const practitionerId = oldAppointment.practitioner;
  const durationMinutes = oldAppointment.duration && oldAppointment.duration > 0 ? oldAppointment.duration : 30;

  // 4. Validate Practitioner + Schedule for the new date
  const practitioner = await getPractitioner(practitionerId);
  const workingWindows = await getPractitionerDaySchedule(practitioner, input.newDate);
  if (workingWindows.length === 0) {
    throw new Error(`لا توجد مواعيد عمل للطبيب ${practitioner.practitioner_name || practitioner.name} في هذا اليوم (${input.newDate}).`);
  }

  // 5. Acquire Slot Hold on new date & time
  const acquired = await acquireSlotHold(
    practitionerId,
    input.newDate,
    newSlotStartTime,
    QUEUE_CONFIG.redisTtl.slotHoldSeconds,
    patientEmail
  );
  if (!acquired) {
    throw new SlotUnavailableError(newSlotStartTime);
  }

  try {
    // 6. Server-side overlap check on new date
    const booked = await getBookedIntervals(practitionerId, input.newDate);
    const [slotH, slotM] = newSlotStartTime.split(':').map(Number);
    const candidateStart = (slotH || 0) * 60 + (slotM || 0);
    const candidateEnd = candidateStart + durationMinutes;

    const hasConflict = booked.some((b) =>
      intervalsOverlap(candidateStart, candidateEnd, b)
    );
    if (hasConflict) {
      throw new SlotUnavailableError(newSlotStartTime);
    }

    // 7. Generate booking sequence number for new date
    const bookingSequenceNumber = await nextBookingSequence(
      practitionerId,
      input.newDate
    );

    const defaults = await getClinicDefaults();
    const appointmentTime = `${newSlotStartTime}:00`;

    // 8. Create new appointment linked to previous one
    const createdNew = await erpnext.post(
      '/api/resource/Patient Appointment',
      AppointmentMutationResponseSchema,
      {
        patient: oldAppointment.patient,
        patient_name: oldAppointment.patient_name || oldAppointment.patient,
        appointment_for: 'Practitioner',
        practitioner: practitioner.name,
        practitioner_name: practitioner.practitioner_name || practitioner.name,
        department: practitioner.department || undefined,
        appointment_date: input.newDate,
        appointment_time: appointmentTime,
        duration: durationMinutes,
        status: 'Open',
        appointment_type: oldAppointment.appointment_type || defaults.defaultAppointmentType || 'Nutrition Consultation',
        service_unit: oldAppointment.service_unit || resolveServiceUnit(practitioner) || undefined,
        notes: input.reason
          ? `إعادة جدولة: ${input.reason}`
          : `إعادة جدولة من الموعد السابق ${input.appointmentId}`,
        position_in_queue: bookingSequenceNumber,
      }
    );

    // 9. Update old appointment status to 'Rescheduled'
    const updatedOldNotes = oldAppointment.notes
      ? `${oldAppointment.notes} | تم إعادة الجدولة إلى: ${createdNew.name}`
      : `تم إعادة الجدولة إلى: ${createdNew.name}`;

    await erpnext.put(
      `/api/resource/Patient Appointment/${encodeURIComponent(input.appointmentId)}`,
      AppointmentMutationResponseSchema,
      {
        status: 'Rescheduled',
        notes: updatedOldNotes,
      }
    );

    // 10. Release Hold on new slot
    await releaseSlotHold(practitionerId, input.newDate, newSlotStartTime, patientEmail);

    // 11. Recalculate queues (for both old and new dates)
    try {
      const apptQueue = getAppointmentQueue();
      // New date queue
      await apptQueue.add(
        'recalculate-queue',
        { practitionerId, date: input.newDate },
        { jobId: `rq-${practitionerId}-${input.newDate}`, removeOnComplete: true }
      );
      // Old date queue (if old appointment was on a different date)
      if (oldAppointment.appointment_date !== input.newDate) {
        await apptQueue.add(
          'recalculate-queue',
          { practitionerId, date: oldAppointment.appointment_date },
          { jobId: `rq-${practitionerId}-${oldAppointment.appointment_date}`, removeOnComplete: true }
        );
      }
    } catch (qErr) {
      console.warn('[Reschedule] Queue recalculation enqueue notice:', qErr);
    }

    // 12. Enqueue notification to patient
    try {
      const notifQueue = getNotificationQueue();
      await notifQueue.add('appointment_rescheduled', {
        channel: 'email',
        to: patientEmail,
        type: 'appointment_reminder',
        templateData: {
          patientName: oldAppointment.patient_name || 'عزيزي العميل',
          serviceName: 'تعديل موعد استشارة',
          date: input.newDate,
          startTime: formatTime12h(newSlotStartTime, { locale: 'ar' }),
          durationMinutes: durationMinutes.toString(),
          bookingSequenceNumber: bookingSequenceNumber.toString(),
        },
      });
    } catch (notifErr) {
      console.warn('[Reschedule] Notification notice:', notifErr);
    }

    // 13. Audit Logging
    await logAudit({
      actor: input.actorEmail || patientEmail,
      actorRole: input.actorRole || 'patient',
      action: 'appointment.reschedule',
      targetType: 'Patient Appointment',
      targetId: input.appointmentId,
      metadata: {
        newAppointmentId: createdNew.name,
        patientId: oldAppointment.patient,
        practitionerId,
        oldDate: oldAppointment.appointment_date,
        oldTime: oldAppointment.appointment_time,
        newDate: input.newDate,
        newTime: newSlotStartTime,
        reason: input.reason,
      },
    });

    // 14. Invalidate caches
    revalidateTag('doctype-appointment', { expire: 0 });
    revalidateTag(`patient-${oldAppointment.patient}`, { expire: 0 });

    return {
      success: true,
      newAppointmentId: createdNew.name,
      bookingSequenceNumber,
      newDate: input.newDate,
      newSlotStartTime,
    };
  } catch (err) {
    // Always release slot hold on error
    await releaseSlotHold(practitionerId, input.newDate, newSlotStartTime, patientEmail);
    throw err;
  }
}
