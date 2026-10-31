'use server';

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
import { resolveEffectiveDuration } from '../domain/duration-resolver';
import { getCatalogItems, getPractitionerOverrides } from '@/modules/catalog/service';
import { captureSnapshot } from '@/modules/catalog/pricing';
import { resolvePatientByIdentifier, getPatientProfile } from '@/lib/erpnext/services';
import { getNotificationQueue, getAppointmentQueue } from '@/lib/queue/client';
import { logAudit } from '@/lib/audit/logger';
import { SlotUnavailableError } from '@/lib/errors';
import { getClinicDefaults } from '@/modules/admin/clinic-settings';
import type { BookingConfirmation } from '../domain/appointment.types';

const BookAppointmentInputSchema = z
  .object({
    practitionerId: z.string().min(1).max(140),
    catalogItemId: z.string().min(1).max(140).optional(),
    itemId: z.string().min(1).max(140).optional(),
    /** Optional: pre-resolved ERPNext Patient ID (PAT-XXXXX). Skips email lookup when provided. */
    patientId: z.string().max(140).optional(),
    appointmentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    slotStartTime: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/).optional(),
    startTime: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/).optional(),
    currency: z.enum(['EGP', 'USD']).default('EGP'),
    notes: z.string().max(500).optional(),
  })
  .refine((d) => d.catalogItemId || d.itemId, {
    message: 'Must provide either catalogItemId or itemId',
  })
  .refine((d) => d.appointmentDate || d.date, {
    message: 'Must provide either appointmentDate or date',
  })
  .refine((d) => d.slotStartTime || d.startTime, {
    message: 'Must provide either slotStartTime or startTime',
  });

const CreatedAppointmentSchema = z.object({ name: z.string() });

export async function bookAppointment(
  rawInput: unknown,
  patientEmail: string
): Promise<BookingConfirmation> {
  const input = BookAppointmentInputSchema.parse(rawInput);
  const catalogItemId = input.catalogItemId || input.itemId!;
  const appointmentDate = input.appointmentDate || input.date!;
  const rawStartTime = input.slotStartTime || input.startTime!;
  const slotStartTime = rawStartTime.slice(0, 5); // ensure HH:mm

  // 1. Resolve Patient (by direct ID if provided, otherwise by email identifier)
  let patient;
  if (input.patientId) {
    const profile = await getPatientProfile(input.patientId);
    if (!profile) {
      throw new Error(`Patient not found for ID: ${input.patientId}`);
    }
    patient = profile;
  } else {
    const resolved = await resolvePatientByIdentifier(patientEmail);
    if (!resolved.patient) {
      throw new Error(`Patient not found for: ${patientEmail}`);
    }
    patient = resolved.patient;
  }

  // 2. Resolve Service + Duration
  const catalog = await getCatalogItems();
  const item = catalog.find(
    (i) => i.id === catalogItemId || i.item_code === catalogItemId
  );
  if (!item) {
    throw new Error(`Catalog item not found: ${catalogItemId}`);
  }

  let override;
  try {
    const overrides = await getPractitionerOverrides(input.practitionerId);
    override = overrides.find((o) => o.item_id === item.id);
  } catch {
    // no override
  }

  const effectiveDuration = resolveEffectiveDuration(item, override, undefined);
  const durationMinutes = effectiveDuration.durationMinutes;

  // 3. Validate Practitioner + Schedule (throws ConfigurationError if missing)
  const practitioner = await getPractitioner(input.practitionerId);
  const workingWindows = await getPractitionerDaySchedule(practitioner, appointmentDate);
  if (workingWindows.length === 0) {
    throw new Error(`لا توجد مواعيد عمل للطبيب ${practitioner.practitioner_name || practitioner.name} في هذا اليوم (${appointmentDate}).`);
  }

  // 4. Acquire Slot Hold (Redis NX — 90s TTL, re-entrant for current patient)
  const acquired = await acquireSlotHold(
    input.practitionerId,
    appointmentDate,
    slotStartTime,
    90,
    patientEmail
  );
  if (!acquired) {
    throw new SlotUnavailableError(slotStartTime);
  }

  try {
    // 5. Server-Side Overlap Validation (race condition guard)
    const booked = await getBookedIntervals(input.practitionerId, appointmentDate);
    const [slotH, slotM] = slotStartTime.split(':').map(Number);
    const candidateStart = (slotH || 0) * 60 + (slotM || 0);
    const candidateEnd = candidateStart + durationMinutes;

    const hasConflict = booked.some((b) =>
      intervalsOverlap(candidateStart, candidateEnd, b)
    );
    if (hasConflict) {
      throw new SlotUnavailableError(slotStartTime);
    }

    // 6. Capture Price Snapshot
    const snapshot = captureSnapshot(item, input.practitionerId, override, input.currency);

    // 7. Generate Booking Sequence Number
    const bookingSequenceNumber = await nextBookingSequence(
      input.practitionerId,
      appointmentDate
    );

    // 8. Resolve Clinic Defaults (appointment_type, service_unit)
    const defaults = await getClinicDefaults();

    // 9. Write to ERPNext
    const appointmentTime = `${slotStartTime}:00`; // HH:mm → HH:mm:ss

    const cleanNotes = (input.notes && input.notes !== '$undefined' && input.notes.trim())
      ? input.notes.trim()
      : undefined;

    const created = await erpnext.post(
      '/api/resource/Patient Appointment',
      CreatedAppointmentSchema,
      {
        // Native ERPNext fields
        patient: patient.name,
        patient_name: patient.patient_name || patient.name,
        appointment_for: 'Practitioner',
        practitioner: practitioner.name,
        practitioner_name: practitioner.practitioner_name || practitioner.name,
        department: practitioner.department || undefined,
        appointment_date: appointmentDate,
        appointment_time: appointmentTime,
        duration: durationMinutes, // native field (minutes)
        status: 'Open',
        appointment_type: defaults.defaultAppointmentType || 'Nutrition Consultation',
        service_unit: resolveServiceUnit(practitioner) || undefined,
        paid_amount: snapshot.applied_amount,
        notes: cleanNotes,

        // Custom fields / queue
        position_in_queue: bookingSequenceNumber,
      }
    );

    // 10. Release Hold
    await releaseSlotHold(input.practitionerId, appointmentDate, slotStartTime, patientEmail);

    // 11. Trigger Queue Recomputation (async BullMQ)
    try {
      const apptQueue = getAppointmentQueue();
      await apptQueue.add(
        'recalculate-queue',
        { practitionerId: input.practitionerId, date: appointmentDate },
        {
          jobId: `rq-${input.practitionerId}-${appointmentDate}`,
          removeOnComplete: true,
        }
      );
    } catch (qErr) {
      console.warn('[Book Appointment] Could not enqueue recalculate-queue:', qErr);
    }

    // 12. Enqueue Booking Confirmation Notification
    try {
      const notifQueue = getNotificationQueue();
      await notifQueue.add('appointment_booked', {
        channel: 'email',
        to: patient.email || patientEmail,
        type: 'appointment_reminder',
        templateData: {
          patientName: patient.patient_name || 'عزيزي العميل',
          serviceName: item.item_name,
          date: appointmentDate,
          startTime: slotStartTime,
          durationMinutes: durationMinutes.toString(),
          price: `${snapshot.applied_amount} ${snapshot.currency}`,
          bookingSequenceNumber: bookingSequenceNumber.toString(),
        },
      });
    } catch (notifErr) {
      console.warn('[Book Appointment] Notification enqueue notice:', notifErr);
    }

    // 13. Audit Logging
    await logAudit({
      actor: patientEmail,
      actorRole: 'patient',
      action: 'appointment.create',
      targetType: 'Patient Appointment',
      targetId: created.name,
      metadata: {
        patientId: patient.name,
        practitionerId: input.practitionerId,
        appointmentDate,
        slotStartTime,
        durationMinutes,
        bookingSequenceNumber,
      },
    });

    // 14. Invalidate Cache Tags
    revalidateTag('doctype-appointment', { expire: 0 });
    revalidateTag(`patient-${patient.name}`, { expire: 0 });

    return {
      appointmentId: created.name,
      bookingSequenceNumber,
      scheduledStartTime: slotStartTime,
      durationMinutes,
      priceSnapshot: snapshot,
      patientId: patient.name,
      patientName: patient.patient_name || patient.name,
      practitionerId: input.practitionerId,
      practitionerName: practitioner.practitioner_name,
      itemId: item.id,
      serviceName: item.item_name,
      appointmentDate,
      notes: cleanNotes,
    };
  } catch (err) {
    // On any error after hold acquisition: release hold
    await releaseSlotHold(input.practitionerId, appointmentDate, slotStartTime, patientEmail);
    throw err;
  }
}
