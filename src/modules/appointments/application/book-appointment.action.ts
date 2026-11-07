import 'server-only';

import { z } from 'zod';
import { revalidateTag } from 'next/cache';
import { erpnext } from '@/lib/erpnext/client';
import { redis } from '@/lib/redis/client';
import { getPractitioner, resolveServiceUnit } from '../infrastructure/practitioner.repo';
import { getPractitionerDaySchedule } from '../infrastructure/schedule.repo';
import { getBookedIntervals } from '../infrastructure/appointment.repo';
import {
  acquireSlotHold,
  releaseSlotHold,
  nextBookingSequence,
} from '../infrastructure/queue.cache';
import { intervalsOverlap } from '../domain/slot-generator';
import { resolveMultiServiceDuration } from '../domain/duration-resolver';
import { getCatalogServicesFromCache, getDoctorCustomizationsFromCache } from '@/modules/catalog/infrastructure/redis-catalog.repo';
import { resolveDoctorCustomization } from '@/modules/catalog/domain/practitioner-customization-resolver';
import { getCatalogItems, getPractitionerOverrides, getLocalPractitionerOverride } from '@/modules/catalog/service';
import { captureSnapshot } from '@/modules/catalog/pricing';
import {
  generateMultiServicePriceSnapshot,
} from '@/modules/catalog/domain/multi-service-calculator';
import { verifyAndDecrementEntitlement } from '@/modules/catalog/domain/package-pricing-engine';
import { getPatientPackageEntitlementsAction } from '@/actions/catalog';
import type { AppointmentServiceLine } from '@/modules/catalog/domain/catalog.types';
import { resolvePatientByIdentifier, getPatientProfile } from '@/lib/erpnext/services';
import { getNotificationQueue, getAppointmentQueue } from '@/lib/queue/client';
import { logAudit } from '@/lib/audit/logger';
import { SlotUnavailableError, PackageEntitlementError, CatalogError } from '@/lib/errors';
import { getClinicDefaults } from '@/modules/admin/clinic-settings';
import { QUEUE_CONFIG } from '@/config/queue';
import { companyAccountingGateway } from '@/modules/billing/infrastructure/company-accounting.gateway';
import { formatTime12h } from '@/lib/formatters/time';
import {
  BookingServiceLineSchema,
  type BookingServiceLine,
  type BookingConfirmation,
} from '../domain/appointment.types';

export const BookAppointmentInputSchema = z
  .object({
    practitionerId: z.string().min(1).max(140),
    services: z.array(BookingServiceLineSchema).min(1).optional(),
    catalogItemId: z.string().min(1).max(140).optional(),
    /** Optional: pre-resolved ERPNext Patient ID (PAT-XXXXX). Skips email lookup when provided. */
    patientId: z.string().max(140).optional(),
    appointmentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    slotStartTime: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/),
    currency: z.enum(['EGP', 'USD']).default('EGP'),
    packageSubscriptionId: z.string().optional(),
    notes: z.string().max(500).optional(),
    custom_confirmation_status: z
      .enum(['Confirmed', 'Unconfirmed', 'Declined'])
      .optional()
      .default('Unconfirmed'),
  })
  .refine(
    (data) => (data.services && data.services.length > 0) || Boolean(data.catalogItemId),
    {
      message: 'Either services or catalogItemId must be provided',
    }
  );

const CreatedAppointmentSchema = z.object({ name: z.string() });

export async function bookAppointment(
  rawInput: unknown,
  patientEmail: string
): Promise<BookingConfirmation> {
  const input = BookAppointmentInputSchema.parse(rawInput);
  const appointmentDate = input.appointmentDate;
  const slotStartTime = input.slotStartTime.slice(0, 5); // ensure HH:mm

  // Normalize multi-service lines
  const normalizedServices: BookingServiceLine[] =
    input.services && input.services.length > 0
      ? input.services
      : [{ service_id: input.catalogItemId!, quantity: 1, is_primary: true }];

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

  // 2. Resolve Catalog Services & Doctor Customizations
  const catalogServices = await getCatalogServicesFromCache();
  const customizations = await getDoctorCustomizationsFromCache();
  const doctorCustomization = resolveDoctorCustomization(customizations, input.practitionerId);

  // Map requested service lines to AppointmentServiceLine structures
  const appointmentLines: AppointmentServiceLine[] = normalizedServices.map((line) => {
    const service = catalogServices.find(
      (s) => s.id === line.service_id || s.item_code === line.service_id
    );
    if (!service) {
      throw new CatalogError(line.service_id, `Service '${line.service_id}' not found in catalog`);
    }

    const override =
      doctorCustomization?.service_overrides?.[line.service_id] ||
      doctorCustomization?.service_overrides?.[service.id] ||
      (service.item_code ? doctorCustomization?.service_overrides?.[service.item_code] : undefined);

    const unitDuration =
      override?.custom_duration_minutes !== undefined
        ? override.custom_duration_minutes
        : service.duration_minutes;
    const unitRate =
      override?.custom_rate_egp !== undefined
        ? override.custom_rate_egp
        : service.standard_rate_egp;

    return {
      service_id: service.id,
      service_name: service.item_name,
      quantity: line.quantity,
      unit_rate_egp: unitRate,
      unit_duration_minutes: unitDuration,
      total_duration_minutes: unitDuration * line.quantity,
      is_primary: Boolean(line.is_primary),
    };
  });

  // 3. Handle Package Entitlement Deduction (US4) if packageSubscriptionId is specified
  if (input.packageSubscriptionId) {
    const entitlements = await getPatientPackageEntitlementsAction(patient.name);
    const target = entitlements.find((e) => e.id === input.packageSubscriptionId);
    if (!target) {
      throw new PackageEntitlementError(
        input.packageSubscriptionId,
        'all',
        'باقة المشترك غير موجودة أو غير مسجلة في ملف المريض'
      );
    }

    const updatedEntitlement = verifyAndDecrementEntitlement(
      target,
      appointmentLines,
      appointmentDate
    );

    // Apply 0 EGP copay to all lines covered by this entitlement
    for (const line of appointmentLines) {
      if ((target.remaining_quotas[line.service_id] || 0) >= line.quantity) {
        line.unit_rate_egp = 0;
      }
    }

    // Persist updated entitlement to Redis
    const updatedList = entitlements.map((e) =>
      e.id === updatedEntitlement.id ? updatedEntitlement : e
    );
    await redis.set(`clinic:entitlements:${patient.name}`, JSON.stringify(updatedList));
  }

  // 4. Calculate Total Required Duration (multi-service sum with 0-min auxiliary handling)
  const durationMinutes = resolveMultiServiceDuration(
    catalogServices,
    normalizedServices,
    doctorCustomization?.service_overrides
  );

  // 5. Validate Practitioner + Schedule (throws ConfigurationError if missing)
  const practitioner = await getPractitioner(input.practitionerId);
  const workingWindows = await getPractitionerDaySchedule(practitioner, appointmentDate);
  if (workingWindows.length === 0) {
    throw new Error(
      `لا توجد مواعيد عمل للطبيب ${practitioner.practitioner_name || practitioner.name} في هذا اليوم (${appointmentDate}).`
    );
  }

  // 6. Acquire Slot Hold (Redis NX — configured TTL, re-entrant for current patient)
  const acquired = await acquireSlotHold(
    input.practitionerId,
    appointmentDate,
    slotStartTime,
    QUEUE_CONFIG.redisTtl.slotHoldSeconds,
    patientEmail
  );
  if (!acquired) {
    throw new SlotUnavailableError(slotStartTime);
  }

  try {
    // 7. Server-Side Overlap Validation for the total required contiguous duration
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

    // 8. Capture Unified Multi-Service Price Snapshot
    const multiServiceSnapshot = generateMultiServicePriceSnapshot({
      practitionerId: input.practitionerId,
      appointmentDate,
      slotStartTime,
      lines: appointmentLines,
      currency: input.currency,
      packageSubscriptionId: input.packageSubscriptionId,
    });

    // 9. Generate Booking Sequence Number
    const bookingSequenceNumber = await nextBookingSequence(
      input.practitionerId,
      appointmentDate
    );

    // 10. Resolve Clinic Defaults & Active Accounting Profile
    const [defaults, companyProfile] = await Promise.all([
      getClinicDefaults(),
      companyAccountingGateway.getActiveCompanyProfile(),
    ]);

    // 11. Write to ERPNext
    const appointmentTime = `${slotStartTime}:00`; // HH:mm → HH:mm:ss
    const primaryLine = appointmentLines.find((l) => l.is_primary) || appointmentLines[0];

    const cleanNotes =
      input.notes && input.notes !== '$undefined' && input.notes.trim()
        ? input.notes.trim()
        : undefined;

    const created = await erpnext.post(
      '/api/resource/Patient Appointment',
      CreatedAppointmentSchema,
      {
        company: companyProfile.companyName,
        patient: patient.name,
        patient_name: patient.patient_name || patient.name,
        appointment_for: 'Practitioner',
        practitioner: practitioner.name,
        practitioner_name: practitioner.practitioner_name || practitioner.name,
        department: practitioner.department || undefined,
        appointment_date: appointmentDate,
        appointment_time: appointmentTime,
        duration: durationMinutes,
        custom_duration_minutes: durationMinutes,
        status: 'Open',
        appointment_type: defaults.defaultAppointmentType || 'Nutrition Consultation',
        service_unit: resolveServiceUnit(practitioner) || undefined,
        paid_amount: multiServiceSnapshot.total_amount_egp,
        custom_price_snapshot: JSON.stringify(multiServiceSnapshot),
        notes: cleanNotes,
        position_in_queue: bookingSequenceNumber,
        custom_confirmation_status: input.custom_confirmation_status || 'Unconfirmed',
      }
    );

    // 12. Release Hold
    await releaseSlotHold(input.practitionerId, appointmentDate, slotStartTime, patientEmail);

    // 13. Trigger Queue Recomputation (async BullMQ)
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

    // 14. Enqueue Booking Confirmation Notification
    try {
      const notifQueue = getNotificationQueue();
      await notifQueue.add('appointment_booked', {
        channel: 'email',
        to: patient.email || patientEmail,
        type: 'appointment_reminder',
        templateData: {
          patientName: patient.patient_name || 'عزيزي العميل',
          serviceName: primaryLine.service_name,
          date: appointmentDate,
          startTime: formatTime12h(slotStartTime, { locale: 'ar' }),
          durationMinutes: durationMinutes.toString(),
          price: `${multiServiceSnapshot.total_amount_egp} ${input.currency || 'EGP'}`,
          bookingSequenceNumber: bookingSequenceNumber.toString(),
        },
      });
    } catch (notifErr) {
      console.warn('[Book Appointment] Notification enqueue notice:', notifErr);
    }

    // 15. Audit Logging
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
        servicesCount: appointmentLines.length,
      },
    });

    // 16. Invalidate Cache Tags
    revalidateTag('doctype-appointment', { expire: 0 });
    revalidateTag(`patient-${patient.name}`, { expire: 0 });

    // Legacy price snapshot compatibility for portal/receipt consumers
    let legacySnapshot;
    try {
      const legacyCatalog = await getCatalogItems();
      const legacyItem = legacyCatalog.find((i) => i.id === primaryLine.service_id);
      if (legacyItem) {
        let legacyOverride = getLocalPractitionerOverride(input.practitionerId, legacyItem.item_code, defaults);
        if (!legacyOverride) {
          try {
            const overrides = await getPractitionerOverrides(input.practitionerId);
            legacyOverride = overrides.find((o) => o.item_id === legacyItem.id);
          } catch {
            // ignore
          }
        }
        legacySnapshot = captureSnapshot(legacyItem, input.practitionerId, legacyOverride, input.currency);
      }
    } catch {
      // ignore
    }

    return {
      appointmentId: created.name,
      bookingSequenceNumber,
      scheduledStartTime: slotStartTime,
      durationMinutes,
      priceSnapshot: legacySnapshot,
      multiServicePriceSnapshot: multiServiceSnapshot,
      patientId: patient.name,
      patientName: patient.patient_name || patient.name,
      practitionerId: input.practitionerId,
      practitionerName: practitioner.practitioner_name,
      itemId: primaryLine.service_id,
      serviceName: primaryLine.service_name,
      appointmentDate,
      notes: cleanNotes,
    };
  } catch (err) {
    await releaseSlotHold(input.practitionerId, appointmentDate, slotStartTime, patientEmail);
    throw err;
  }
}
