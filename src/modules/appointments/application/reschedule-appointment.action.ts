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
  acquireSequentialPeriodLock,
  releaseSequentialPeriodLock,
  nextSequentialPeriodTurn,
} from '../infrastructure/queue.cache';
import { intervalsOverlap } from '../domain/slot-generator';
import {
  resolveTargetPeriodForBooking,
  validateAndPrepareSequentialAllocation,
} from '../domain/channel-policy-guard';
import { APPOINTMENTS_CONFIG, BOOKING_CHANNELS, type BookingMode } from '@/config/appointments';
import { MultiServicePriceSnapshotSchema } from '@/modules/catalog/domain/catalog.types';
import { getClinicToday, getClinicNowMinutes } from '@/lib/timezone';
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
import { resolvePersistedAppointmentAmounts } from '@/modules/billing/appointment-pricing-resolver';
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
  periodIndex: z.number().int().nonnegative().optional(),
  bookingChannel: z.enum(BOOKING_CHANNELS).default('staff'),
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
  custom_fee_gross: z.number().optional().nullable(),
  custom_discount_amount: z.number().optional().nullable(),
  custom_net_amount: z.number().optional().nullable(),
  custom_payment_status: z.string().optional().nullable(),
  paid_amount: z.number().optional().nullable(),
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
  bookingMode?: BookingMode;
  sequentialTurnNumber?: number;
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

  // 5. Enforce channel visibility & resolve target period (time_slotted vs sequential)
  const isToday = input.newDate === getClinicToday();
  const nowMinutes = isToday ? getClinicNowMinutes() : undefined;
  const leadTimeMinutes =
    defaults?.bookingPolicies?.leadTimeMinutesByChannel?.[input.bookingChannel] ??
    APPOINTMENTS_CONFIG.leadTimeMinutesByChannel[input.bookingChannel];

  const resolvedPeriod = resolveTargetPeriodForBooking({
    workingWindows,
    bookingChannel: input.bookingChannel,
    slotStartTime: newSlotStartTime,
    durationMinutes,
    periodIndex: input.periodIndex,
    isToday,
    nowMinutes,
    leadTimeMinutes,
  });
  const isSequential = resolvedPeriod.bookingMode === 'sequential';

  // 5.5 Acquire lock on new date & time/period
  if (isSequential) {
    const acquiredPeriodLock = await acquireSequentialPeriodLock(
      practitionerId,
      input.newDate,
      resolvedPeriod.periodIndex
    );
    if (!acquiredPeriodLock) {
      throw new SlotUnavailableError(newSlotStartTime);
    }
  } else {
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
  }

  let effectiveSlotStartTime = newSlotStartTime;
  let sequentialTurnNumber: number | undefined;

  try {
    // 6. Server-side overlap / sequential capacity check on new date
    const booked = await getBookedIntervals(practitionerId, input.newDate);
    if (isSequential) {
      const { rosterCacheRepo } = await import('@/modules/roster/infrastructure/roster-cache.repo');
      const rawBreaks = await rosterCacheRepo.getDoctorBreaks(practitionerId).catch(() => []);
      const dayOfWeekIndex = new Date(`${input.newDate}T00:00:00Z`).getUTCDay();
      const applicableBreaks = rawBreaks.filter(
        (b) => (b.date && b.date === input.newDate) || b.everyDay || Boolean(b.weeklyDays?.includes(dayOfWeekIndex))
      );

      const allocation = validateAndPrepareSequentialAllocation({
        window: resolvedPeriod.effectiveWindow,
        periodIndex: resolvedPeriod.periodIndex,
        booked,
        bookingChannel: input.bookingChannel,
        durationMinutes,
        isToday,
        nowMinutes,
        leadTimeMinutes,
        breaks: applicableBreaks,
      });
      effectiveSlotStartTime = allocation.estimatedSlotStartTime;
      sequentialTurnNumber = await nextSequentialPeriodTurn(
        practitionerId,
        input.newDate,
        resolvedPeriod.periodIndex,
        allocation.maxExistingTurn
      );
    } else {
      const [slotH, slotM] = newSlotStartTime.split(':').map(Number);
      const candidateStart = (slotH || 0) * 60 + (slotM || 0);
      const candidateEnd = candidateStart + durationMinutes;

      const hasConflict = booked.some((b) => {
        if (
          b.bookingMode === 'sequential' &&
          b.periodIndex !== undefined &&
          b.periodIndex !== resolvedPeriod.periodIndex
        ) {
          return false;
        }
        return intervalsOverlap(candidateStart, candidateEnd, b);
      });
      if (hasConflict) {
        throw new SlotUnavailableError(newSlotStartTime);
      }
    }

    // 7. Create new appointment linked to previous one (verify BEFORE side effects & source cancel)
    const appointmentTime = `${effectiveSlotStartTime}:00`;
    const expectSnapshot = Boolean(oldAppointment.custom_price_snapshot?.trim());
    let nextSnapshotJson = oldAppointment.custom_price_snapshot || undefined;
    if (isSequential && resolvedDuration.parsedSnapshot) {
      const updatedSnapshot = MultiServicePriceSnapshotSchema.parse({
        ...resolvedDuration.parsedSnapshot,
        appointment_date: input.newDate,
        slot_start_time: effectiveSlotStartTime,
        booking_mode: resolvedPeriod.bookingMode,
        period_index: resolvedPeriod.periodIndex,
        period_name: resolvedPeriod.effectiveWindow.periodName,
        sequential_turn_number: sequentialTurnNumber,
        booking_channel: input.bookingChannel,
      });
      nextSnapshotJson = JSON.stringify(updatedSnapshot);
    }

    const normalizedAmounts = resolvePersistedAppointmentAmounts({
      custom_fee_gross: oldAppointment.custom_fee_gross,
      custom_discount_amount: oldAppointment.custom_discount_amount,
      custom_net_amount: oldAppointment.custom_net_amount,
      parsedSnapshot: resolvedDuration.parsedSnapshot,
      custom_payment_status: oldAppointment.custom_payment_status,
    });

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
          position_in_queue: sequentialTurnNumber,
          appointment_type: resolvedAppointmentType.appointmentTypeName,
          custom_catalog_item_id: primaryCatalogItemId,
          billing_item: oldAppointment.billing_item || primaryCatalogItemId,
          custom_price_snapshot: nextSnapshotJson,
          custom_fee_gross: normalizedAmounts.grossFee,
          custom_discount_amount: normalizedAmounts.discountAmount,
          custom_net_amount: normalizedAmounts.netAmount,
          custom_payment_status: oldAppointment.custom_payment_status ?? 'Unpaid',
          paid_amount: oldAppointment.paid_amount ?? 0,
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

    // 11. Release lock/hold on new slot
    if (isSequential) {
      await releaseSequentialPeriodLock(
        practitionerId,
        input.newDate,
        resolvedPeriod.periodIndex
      );
    } else {
      await releaseSlotHold(practitionerId, input.newDate, newSlotStartTime, patientEmail);
    }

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
          startTime: formatTime12h(effectiveSlotStartTime, { locale: 'ar' }),
          durationMinutes: durationMinutes.toString(),
          bookingSequenceNumber: (sequentialTurnNumber ?? bookingSequenceNumber).toString(),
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
        newTime: effectiveSlotStartTime,
        durationMinutes,
        serviceName,
        bookingMode: resolvedPeriod.bookingMode,
        sequentialTurnNumber,
        reason: input.reason,
      },
    });

    // 15. Invalidate caches
    revalidateTag('doctype-appointment', { expire: 0 });
    revalidateTag(`patient-${oldAppointment.patient}`, { expire: 0 });

    return {
      success: true,
      newAppointmentId: createdNew.name,
      bookingSequenceNumber: sequentialTurnNumber ?? bookingSequenceNumber,
      newDate: input.newDate,
      newSlotStartTime: effectiveSlotStartTime,
      durationMinutes,
      serviceName,
      bookingMode: resolvedPeriod.bookingMode,
      sequentialTurnNumber,
    };
  } catch (err) {
    // Always release lock/hold on error
    if (isSequential) {
      await releaseSequentialPeriodLock(
        practitionerId,
        input.newDate,
        resolvedPeriod.periodIndex
      );
    } else {
      await releaseSlotHold(practitionerId, input.newDate, newSlotStartTime, patientEmail);
    }
    throw err;
  }
}
