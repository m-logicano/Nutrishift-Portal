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
import { getRequiredDefaultTenantId } from '@/config/communications';
import { logAudit } from '@/lib/audit/logger';
import { ServiceConfigurationError, SlotUnavailableError } from '@/lib/errors';
import { formatTime12h } from '@/lib/formatters/time';
import { QUEUE_CONFIG } from '@/config/queue';
import { assertAppointmentSchemaError } from '@/lib/erpnext/appointment-schema-guard';
import { ensureDurationAppointmentType } from '../infrastructure/appointment-type.repo';
import {
  OptionalNonNegativeIntSchema,
  PersistedAppointmentWriteResponseSchema,
  resolveBaseAppointmentType,
  verifyPersistedDurationOrRollback,
} from '../infrastructure/appointment-persistence-guard';
import {
  resolveAppointmentServiceLabel,
  resolvePersistedAppointmentDuration,
} from '../domain/appointment-duration-snapshot';
import { loadCatalogNameMap } from '@/modules/catalog/infrastructure/catalog-name-map';

const RescheduleInputSchema = z.object({
  tenantId: z.string().min(1).optional(),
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
  duration: OptionalNonNegativeIntSchema,
  custom_duration_minutes: OptionalNonNegativeIntSchema,
  status: z.string(),
  billing_item: z.string().optional().nullable(),
  custom_catalog_item_id: z.string().optional().nullable(),
  custom_price_snapshot: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
  service_unit: z.string().optional().nullable(),
  appointment_type: z.string().optional().nullable(),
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
  durationMinutes: number;
  serviceName: string;
}> {
  const input = RescheduleInputSchema.parse(rawInput);
  const newSlotStartTime = input.newSlotStartTime.slice(0, 5); // ensure HH:mm

  // 1. Fetch old appointment
  let oldAppointment;
  try {
    oldAppointment = await erpnext.get(
      `/api/resource/Patient Appointment/${encodeURIComponent(input.appointmentId)}`,
      ExistingAppointmentDetailSchema,
      { revalidate: 0 }
    );
  } catch (err) {
    assertAppointmentSchemaError(err);
    throw err;
  }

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
  const resolvedDuration = resolvePersistedAppointmentDuration(oldAppointment, {
    appointmentId: oldAppointment.name,
    allowLegacyNullFallback: true,
  });
  const durationMinutes = resolvedDuration.durationMinutes;
  if (!Number.isInteger(durationMinutes) || durationMinutes < 1) {
    throw new ServiceConfigurationError(
      oldAppointment.name,
      `Rescheduled appointment duration must be at least 1 minute (got ${durationMinutes}m)`
    );
  }

  // 4. Validate Practitioner + Schedule + Duration-Matched Appointment Type
  const [practitioner, defaults, catalogNameByCode] = await Promise.all([
    getPractitioner(practitionerId),
    getClinicDefaults(),
    loadCatalogNameMap(),
  ]);
  const workingWindows = await getPractitionerDaySchedule(practitioner, input.newDate);
  if (workingWindows.length === 0) {
    throw new Error(`لا توجد مواعيد عمل للطبيب ${practitioner.practitioner_name || practitioner.name} في هذا اليوم (${input.newDate}).`);
  }

  const baseType = resolveBaseAppointmentType(
    oldAppointment.appointment_type,
    defaults.defaultAppointmentType
  );
  const resolvedAppointmentType = await ensureDurationAppointmentType(baseType, durationMinutes);
  const serviceName = resolveAppointmentServiceLabel(oldAppointment, {
    parsedSnapshot: resolvedDuration.parsedSnapshot,
    catalogNameByCode,
  });
  const primaryCatalogItemId =
    oldAppointment.custom_catalog_item_id ||
    oldAppointment.billing_item ||
    resolvedDuration.parsedSnapshot?.lines[0]?.service_id ||
    undefined;

  // 5. Acquire Duration-Aware Slot Hold on new date & time
  const acquired = await acquireSlotHold(
    practitionerId,
    input.newDate,
    newSlotStartTime,
    QUEUE_CONFIG.redisTtl.slotHoldSeconds,
    patientEmail,
    durationMinutes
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

    // 7. Create new appointment linked to previous one (verify BEFORE side effects & source cancel)
    const appointmentTime = `${newSlotStartTime}:00`;
    const expectSnapshot = Boolean(oldAppointment.custom_price_snapshot?.trim());

    let createdNew;
    try {
      createdNew = await erpnext.post(
        '/api/resource/Patient Appointment',
        PersistedAppointmentWriteResponseSchema,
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
          custom_duration_minutes: durationMinutes,
          status: 'Open',
          appointment_type: resolvedAppointmentType.appointmentTypeName,
          custom_catalog_item_id: primaryCatalogItemId,
          billing_item: oldAppointment.billing_item || primaryCatalogItemId,
          custom_price_snapshot: oldAppointment.custom_price_snapshot || undefined,
          service_unit: oldAppointment.service_unit || resolveServiceUnit(practitioner) || undefined,
          notes: input.reason
            ? `إعادة جدولة: ${input.reason}`
            : `إعادة جدولة من الموعد السابق ${input.appointmentId}`,
        }
      );
    } catch (postErr) {
      assertAppointmentSchemaError(postErr);
      throw postErr;
    }

    // 8. Fail-loud persistence verification BEFORE cancelling old appointment or Redis INCR
    await verifyPersistedDurationOrRollback(createdNew, durationMinutes, expectSnapshot);

    // 9. Generate booking sequence number for new date now that persistence is verified
    const bookingSequenceNumber = await nextBookingSequence(
      practitionerId,
      input.newDate
    );

    // 10. Update old appointment status to 'Rescheduled'
    const updatedOldNotes = oldAppointment.notes
      ? `${oldAppointment.notes} | تم إعادة الجدولة إلى: ${createdNew.name}`
      : `تم إعادة الجدولة إلى: ${createdNew.name}`;

    await erpnext.put(
      `/api/resource/Patient Appointment/${encodeURIComponent(input.appointmentId)}`,
      PersistedAppointmentWriteResponseSchema,
      {
        status: 'Rescheduled',
        notes: updatedOldNotes,
      }
    );

    // 11. Release Hold on new slot
    await releaseSlotHold(practitionerId, input.newDate, newSlotStartTime, patientEmail);

    // 12. Recalculate queues (for both old and new dates)
    try {
      const apptQueue = getAppointmentQueue();
      await apptQueue.add(
        'recalculate-queue',
        { practitionerId, date: input.newDate },
        { jobId: `rq-${practitionerId}-${input.newDate}`, removeOnComplete: true }
      );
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

    // 13. Enqueue notification to patient
    try {
      const notifQueue = getNotificationQueue();
      await notifQueue.add('appointment_rescheduled', {
        tenantId: input.tenantId?.trim() || getRequiredDefaultTenantId(),
        channel: 'email',
        to: patientEmail,
        type: 'appointment_reminder',
        templateData: {
          patientName: oldAppointment.patient_name || 'عزيزي العميل',
          serviceName,
          date: input.newDate,
          startTime: formatTime12h(newSlotStartTime, { locale: 'ar' }),
          durationMinutes: durationMinutes.toString(),
          bookingSequenceNumber: bookingSequenceNumber.toString(),
          price: '—',
          assessmentUrl: '',
        },
      });
    } catch (notifErr) {
      console.warn('[Reschedule] Notification notice:', notifErr);
    }

    // 14. Audit Logging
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
        durationMinutes,
        serviceName,
        reason: input.reason,
      },
    });

    // 15. Invalidate caches
    revalidateTag('doctype-appointment', { expire: 0 });
    revalidateTag(`patient-${oldAppointment.patient}`, { expire: 0 });

    return {
      success: true,
      newAppointmentId: createdNew.name,
      bookingSequenceNumber,
      newDate: input.newDate,
      newSlotStartTime,
      durationMinutes,
      serviceName,
    };
  } catch (err) {
    // Always release slot hold on error
    await releaseSlotHold(practitionerId, input.newDate, newSlotStartTime, patientEmail);
    throw err;
  }
}
