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
  acquireSequentialPeriodLock,
  releaseSequentialPeriodLock,
  nextSequentialPeriodTurn,
} from '../infrastructure/queue.cache';
import { intervalsOverlap } from '../domain/slot-generator';
import {
  resolveTargetPeriodForBooking,
  validateAndPrepareSequentialAllocation,
} from '../domain/channel-policy-guard';
import { APPOINTMENTS_CONFIG, BOOKING_CHANNELS } from '@/config/appointments';
import { PatientPrimaryGoalSchema } from '@/config/clinical-profile';
import { getClinicToday, getClinicNowMinutes } from '@/lib/timezone';
import { resolveMultiServiceDuration } from '../domain/duration-resolver';
import {
  getCatalogServicesFromCache,
  getDoctorCustomizationsFromCache,
  getServiceDiscountRulesFromCache,
} from '@/modules/catalog/infrastructure/redis-catalog.repo';
import { resolveServiceDiscount } from '@/modules/catalog/domain/discount-resolver';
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
import { getRequiredDefaultTenantId } from '@/config/communications';
import { logAudit } from '@/lib/audit/logger';
import { SlotUnavailableError, PackageEntitlementError, CatalogError } from '@/lib/errors';
import { getClinicDefaults } from '@/modules/admin/clinic-settings';
import { QUEUE_CONFIG } from '@/config/queue';
import { companyAccountingGateway } from '@/modules/billing/infrastructure/company-accounting.gateway';
import { CARE_CONFIG } from '@/config/care';
import { ASSESSMENT_CONFIG } from '@/config/assessments';
import { formatTime12h } from '@/lib/formatters/time';
import { AssessmentDispatcherService } from '@/modules/assessments/application/dispatch-assessment-link.service';
import {
  buildDemographicsOnlyVitals,
  extractPatientDemographicsPrefill,
} from '@/modules/assessments/domain/prefill-vitals';
import { evaluateFormPrerequisites } from '@/modules/assessments/domain/evaluate-prerequisites';
import { assessmentDispatchRepository } from '@/modules/assessments/infrastructure/repositories/assessment-dispatch.repo';
import { assessmentRuleResolverService } from '@/modules/assessments/application/rule-resolver.service';
import { onAppointmentScheduledListener } from './listeners/appointment-scheduled.listener';
import {
  BookingServiceLineSchema,
  type BookingServiceLine,
  type BookingConfirmation,
} from '../domain/appointment.types';
import { ServiceConfigurationError } from '@/lib/errors';
import { assertAppointmentSchemaError } from '@/lib/erpnext/appointment-schema-guard';
import { ensureDurationAppointmentType } from '../infrastructure/appointment-type.repo';
import { resolveAppointmentServiceLabel } from '../domain/appointment-duration-snapshot';
import {
  PersistedAppointmentWriteResponseSchema as CreatedAppointmentSchema,
  type PersistedAppointmentWriteResponse as CreatedAppointmentDoc,
  resolveBaseAppointmentType,
  verifyPersistedDurationOrRollback,
} from '../infrastructure/appointment-persistence-guard';

export const BookAppointmentInputSchema = z
  .object({
    tenantId: z.string().min(1).optional(),
    practitionerId: z.string().min(1).max(140),
    services: z.array(BookingServiceLineSchema).min(1).optional(),
    catalogItemId: z.string().min(1).max(140).optional(),
    /** Optional: pre-resolved ERPNext Patient ID (PAT-XXXXX). Skips email lookup when provided. */
    patientId: z.string().max(140).optional(),
    appointmentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    slotStartTime: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/),
    periodIndex: z.number().int().nonnegative().optional(),
    bookingChannel: z.enum(BOOKING_CHANNELS).default('staff'),
    currency: z.enum(['EGP', 'USD']).default('EGP'),
    packageSubscriptionId: z.string().optional(),
    notes: z.string().max(500).optional(),
    primaryGoal: PatientPrimaryGoalSchema.optional(),
    custom_confirmation_status: z
      .enum(['Confirmed', 'Unconfirmed', 'Declined'])
      .optional()
      .default('Unconfirmed'),
    custom_modality: z.enum(['In-Clinic', 'Telehealth']).optional().default('In-Clinic'),
    custom_meeting_link: z.string().url().optional(),
  })
  .refine(
    (data) => (data.services && data.services.length > 0) || Boolean(data.catalogItemId),
    {
      message: 'Either services or catalogItemId must be provided',
    }
  );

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
    const profile = await getPatientProfile(input.patientId, { skipCache: true });
    if (!profile) {
      throw new Error(`Patient not found for ID: ${input.patientId}`);
    }
    patient = profile;
  } else {
    const resolved = await resolvePatientByIdentifier(patientEmail, { skipCache: true });
    if (!resolved.patient) {
      throw new Error(`Patient not found for: ${patientEmail}`);
    }
    patient = resolved.patient;
  }

  if ((patient.status || '').trim().toLowerCase() === 'disabled') {
    throw new Error(
      `[bookAppointment] Patient account ${patient.name} is disabled and cannot book appointments.`
    );
  }

  // 2. Resolve Catalog Services, Doctor Customizations, Active Discount Rules & Clinic Defaults
  const [catalogServices, customizations, discountRules, defaults] = await Promise.all([
    getCatalogServicesFromCache(),
    getDoctorCustomizationsFromCache(),
    getServiceDiscountRulesFromCache(),
    getClinicDefaults(),
  ]);
  const doctorCustomization = resolveDoctorCustomization(
    customizations,
    input.practitionerId,
    defaults.activePractitioners
  );

  // Map requested service lines to AppointmentServiceLine structures (doctor override -> time-bound promo)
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
    const baseUnitRate =
      override?.custom_rate_egp !== undefined
        ? override.custom_rate_egp
        : service.standard_rate_egp;

    const discountResolution = resolveServiceDiscount({
      serviceId: service.id,
      itemCode: service.item_code,
      baseRate: baseUnitRate,
      currency: input.currency,
      targetDate: appointmentDate,
      rules: discountRules,
    });

    return {
      service_id: service.id,
      service_name: service.item_name,
      quantity: line.quantity,
      unit_rate_egp: discountResolution.finalUnitRate,
      base_unit_rate_egp: baseUnitRate,
      promo_discount_amount_egp: discountResolution.discountAmount,
      applied_discount_rule_id: discountResolution.appliedDiscount?.rule_id,
      applied_discount_label: discountResolution.appliedDiscount?.title,
      applied_discount_valid_upto: discountResolution.appliedDiscount?.valid_upto,
      unit_duration_minutes: unitDuration,
      total_duration_minutes: unitDuration * line.quantity,
      is_primary: Boolean(line.is_primary),
    };
  });

  // 3. Validate Package Entitlement Deduction (defer Redis commit until ERPNext duration verification passes)
  let pendingEntitlementRedisUpdate: { key: string; payload: string } | null = null;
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

    // Apply 0 EGP copay and clear promo discounts for lines covered by this entitlement
    for (const line of appointmentLines) {
      if ((target.remaining_quotas[line.service_id] || 0) >= line.quantity) {
        line.unit_rate_egp = 0;
        line.promo_discount_amount_egp = 0;
        line.applied_discount_rule_id = undefined;
        line.applied_discount_label = undefined;
        line.applied_discount_valid_upto = undefined;
      }
    }

    const updatedList = entitlements.map((e) =>
      e.id === updatedEntitlement.id ? updatedEntitlement : e
    );
    pendingEntitlementRedisUpdate = {
      key: `clinic:entitlements:${patient.name}`,
      payload: JSON.stringify(updatedList),
    };
  }

  // 4. Calculate Total Required Duration & enforce schedulable minimum (>= 1 min)
  const durationMinutes = resolveMultiServiceDuration(
    catalogServices,
    normalizedServices,
    doctorCustomization?.service_overrides
  );
  if (!Number.isInteger(durationMinutes) || durationMinutes < 1) {
    throw new ServiceConfigurationError(
      normalizedServices[0]?.service_id || input.catalogItemId || 'appointment',
      `Schedulable appointment duration must be at least 1 minute (resolved ${durationMinutes}m)`
    );
  }

  // 5. Validate Practitioner + Schedule + Duration-Matched Appointment Type
  const practitioner = await getPractitioner(input.practitionerId);
  const workingWindows = await getPractitionerDaySchedule(practitioner, appointmentDate);
  if (workingWindows.length === 0) {
    throw new Error(
      `لا توجد مواعيد عمل للطبيب ${practitioner.practitioner_name || practitioner.name} في هذا اليوم (${appointmentDate}).`
    );
  }

  const baseAppointmentType = resolveBaseAppointmentType(undefined, defaults.defaultAppointmentType);
  const resolvedAppointmentType = await ensureDurationAppointmentType(
    baseAppointmentType,
    durationMinutes
  );

  // 5.5 Enforce channel visibility, lead-time, and resolve bookingMode (time_slotted vs sequential)
  const isToday = appointmentDate === getClinicToday();
  const nowMinutes = isToday ? getClinicNowMinutes() : undefined;
  const leadTimeMinutes =
    defaults?.bookingPolicies?.leadTimeMinutesByChannel?.[input.bookingChannel] ??
    APPOINTMENTS_CONFIG.leadTimeMinutesByChannel[input.bookingChannel];

  const resolvedPeriod = resolveTargetPeriodForBooking({
    workingWindows,
    bookingChannel: input.bookingChannel,
    slotStartTime,
    durationMinutes,
    periodIndex: input.periodIndex,
    isToday,
    nowMinutes,
    leadTimeMinutes,
  });
  const isSequential = resolvedPeriod.bookingMode === 'sequential';

  // 6. Acquire Concurrency Lock (per-period lock for sequential, duration-aware HH:mm hold for time_slotted)
  if (isSequential) {
    const acquiredPeriodLock = await acquireSequentialPeriodLock(
      input.practitionerId,
      appointmentDate,
      resolvedPeriod.periodIndex
    );
    if (!acquiredPeriodLock) {
      throw new SlotUnavailableError(slotStartTime);
    }
  } else {
    const acquired = await acquireSlotHold(
      input.practitionerId,
      appointmentDate,
      slotStartTime,
      QUEUE_CONFIG.redisTtl.slotHoldSeconds,
      patientEmail,
      durationMinutes
    );
    if (!acquired) {
      throw new SlotUnavailableError(slotStartTime);
    }
  }

  let effectiveSlotStartTime = slotStartTime;
  let sequentialTurnNumber: number | undefined;

  try {
    // 7. Server-Side Capacity / Overlap Validation
    const booked = await getBookedIntervals(input.practitionerId, appointmentDate);
    if (isSequential) {
      const { rosterCacheRepo } = await import('@/modules/roster/infrastructure/roster-cache.repo');
      const rawBreaks = await rosterCacheRepo.getDoctorBreaks(input.practitionerId).catch(() => []);
      const dayOfWeekIndex = new Date(`${appointmentDate}T00:00:00Z`).getUTCDay();
      const applicableBreaks = rawBreaks.filter(
        (b) => (b.date && b.date === appointmentDate) || b.everyDay || Boolean(b.weeklyDays?.includes(dayOfWeekIndex))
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
        input.practitionerId,
        appointmentDate,
        resolvedPeriod.periodIndex,
        allocation.maxExistingTurn
      );
    } else {
      const [slotH, slotM] = slotStartTime.split(':').map(Number);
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
        throw new SlotUnavailableError(slotStartTime);
      }
    }

    // 8. Capture Unified Multi-Service Price Snapshot
    const multiServiceSnapshot = generateMultiServicePriceSnapshot({
      practitionerId: input.practitionerId,
      appointmentDate,
      slotStartTime: effectiveSlotStartTime,
      lines: appointmentLines,
      currency: input.currency,
      packageSubscriptionId: input.packageSubscriptionId,
      bookingMode: resolvedPeriod.bookingMode,
      periodIndex: resolvedPeriod.periodIndex,
      periodName: resolvedPeriod.effectiveWindow.periodName,
      sequentialTurnNumber,
      bookingChannel: input.bookingChannel,
    });

    // 9. Resolve Active Accounting Profile & Prepare Payload
    const companyProfile = await companyAccountingGateway.getActiveCompanyProfile();

    // 10. Write to ERPNext (before mutating Redis sequence, package quotas, or queues)
    const appointmentTime = `${effectiveSlotStartTime}:00`; // HH:mm → HH:mm:ss
    const primaryLine = appointmentLines.find((l) => l.is_primary) || appointmentLines[0];
    const serializedSnapshot = JSON.stringify(multiServiceSnapshot);
    const displayServiceName = resolveAppointmentServiceLabel(
      {
        custom_catalog_item_id: primaryLine.service_id,
        billing_item: primaryLine.service_id,
        custom_price_snapshot: serializedSnapshot,
      },
      { parsedSnapshot: multiServiceSnapshot }
    );

    const rawNotes =
      input.notes && input.notes !== '$undefined' && input.notes.trim()
        ? input.notes.trim()
        : undefined;
    const onlineSegments: string[] = [];
    if (input.custom_modality === 'Telehealth') {
      onlineSegments.push(CARE_CONFIG.erpnext.noteMarkers.onlineSessionLabel);
      if (input.custom_meeting_link?.trim()) {
        onlineSegments.push(
          `${CARE_CONFIG.erpnext.noteMarkers.meetingLinkLabel} ${input.custom_meeting_link.trim()}`
        );
      }
    }
    const cleanNotes = [rawNotes, ...onlineSegments].filter(Boolean).join(' | ') || undefined;

    let created: CreatedAppointmentDoc;
    try {
      created = await erpnext.post(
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
          appointment_type: resolvedAppointmentType.appointmentTypeName,
          custom_catalog_item_id: primaryLine.service_id,
          billing_item: primaryLine.service_id,
          service_unit: resolveServiceUnit(practitioner) || undefined,
          paid_amount: 0,
          custom_fee_gross: multiServiceSnapshot.gross_amount_egp ?? multiServiceSnapshot.total_amount_egp,
          custom_discount_amount: multiServiceSnapshot.promo_discount_total_egp ?? 0,
          custom_net_amount: multiServiceSnapshot.total_amount_egp,
          custom_payment_status: 'Unpaid',
          custom_price_snapshot: serializedSnapshot,
          notes: cleanNotes,
          ...(input.primaryGoal ? { custom_primary_goal: input.primaryGoal } : {}),
          position_in_queue: sequentialTurnNumber,
          custom_confirmation_status: input.custom_confirmation_status || 'Unconfirmed',
          custom_modality: input.custom_modality || 'In-Clinic',
          custom_meeting_link: input.custom_meeting_link || undefined,
        }
      );
    } catch (postErr) {
      assertAppointmentSchemaError(postErr);
      throw postErr;
    }

    // 11. Fail-Loud Post-Create Verification & Rollback BEFORE Side Effects
    await verifyPersistedDurationOrRollback(created, durationMinutes, true);

    // 11b. Keep Patient.custom_primary_goal synchronized with the latest booked goal
    if (input.primaryGoal) {
      try {
        await erpnext.put(
          `/api/resource/Patient/${encodeURIComponent(patient.name)}`,
          z.unknown(),
          { custom_primary_goal: input.primaryGoal }
        );
        revalidateTag(`patient-${patient.name}`, { expire: 0 });
      } catch (goalSyncErr) {
        console.error(
          `[bookAppointment] Failed to sync custom_primary_goal="${input.primaryGoal}" onto Patient ${patient.name}:`,
          goalSyncErr
        );
      }
    }

    // 12. Commit Redis Side Effects (Package Quotas + Sequence) & Release Hold
    if (pendingEntitlementRedisUpdate) {
      await redis.set(pendingEntitlementRedisUpdate.key, pendingEntitlementRedisUpdate.payload);
    }
    const bookingSequenceNumber = await nextBookingSequence(
      input.practitionerId,
      appointmentDate
    );
    if (isSequential) {
      await releaseSequentialPeriodLock(
        input.practitionerId,
        appointmentDate,
        resolvedPeriod.periodIndex
      );
    } else {
      await releaseSlotHold(input.practitionerId, appointmentDate, slotStartTime, patientEmail);
    }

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

    // 13.5 Dynamically Resolve Assessment Forms via AssessmentRuleResolverService
    const dispatcher = new AssessmentDispatcherService();
    const patientDisplayName = patient.patient_name || patient.name;
    const patientPhone = patient.mobile || '';
    const rawPatientEmail = patient.email || patientEmail;
    const isSyntheticEmail = rawPatientEmail
      .toLowerCase()
      .endsWith(ASSESSMENT_CONFIG.syntheticEmailDomain);

    const primaryServiceDef = catalogServices.find(
      (s) => s.id === primaryLine.service_id || s.item_code === primaryLine.service_id
    );
    if (!primaryServiceDef) {
      throw new CatalogError(
        primaryLine.service_id,
        `[Book Appointment] Primary service '${primaryLine.service_id}' not found in catalog`
      );
    }
    if (!primaryServiceDef.service_type) {
      console.warn(
        `[Book Appointment] Warning: Service '${primaryServiceDef.id}' does not have a configured service_type.`
      );
    }

    const allServiceTypes: string[] = appointmentLines
      .map((l) => {
        const s = catalogServices.find(
          (cs) => cs.id === l.service_id || cs.item_code === l.service_id
        );
        return s?.service_type;
      })
      .filter((st): st is NonNullable<typeof st> => Boolean(st));

    const appointmentModality = input.custom_modality === 'Telehealth' ? 'online-care' : 'physical-clinic';
    const resolvedFormAssignments = await assessmentRuleResolverService.resolveFormsForAppointment({
      serviceId: primaryLine.service_id,
      serviceType: primaryServiceDef.service_type,
      serviceTypes: allServiceTypes,
      modality: appointmentModality,
      appointmentType: created.appointment_type,
    });

    if (resolvedFormAssignments.length === 0) {
      console.warn(
        `[Book Appointment:AssessmentRuleResolver] Warning: No active assessment assignment rules matched appointment ${created.name} (serviceId=${primaryLine.service_id}, serviceType=${primaryServiceDef.service_type}, modality=${input.custom_modality}, appointmentType=${created.appointment_type}). No forms attached.`
      );
    }

    let primaryAssessmentUrl = '';
    let assessmentDispatchStatus: BookingConfirmation['assessmentDispatchStatus'] = 'pending';
    const patientDemographics = extractPatientDemographicsPrefill(patient);
    const bookingPrefillVitals = buildDemographicsOnlyVitals(patientDemographics);
    const nonSyntheticEmail = isSyntheticEmail ? null : rawPatientEmail;

    for (let i = 0; i < resolvedFormAssignments.length; i++) {
      const assignment = resolvedFormAssignments[i];
      const prereqEval = evaluateFormPrerequisites({
        formSchema: assignment.formSchema,
        modality: appointmentModality,
        prefill: {
          patientCode: patient.name,
          appointmentId: created.name,
          patientPhone,
          patientName: patientDisplayName,
          patientEmail: nonSyntheticEmail,
          vitals: bookingPrefillVitals,
        },
      });
      const isBlockedByPrereqs = !prereqEval.satisfied && prereqEval.blockDispatch;
      const shouldAutoDispatch = assignment.assignmentMode === 'auto_on_booking';
      const channels =
        assignment.dispatchChannels.length > 0
          ? assignment.dispatchChannels
          : [ASSESSMENT_CONFIG.dispatch.primaryChannel];

      const formUrl = isBlockedByPrereqs
        ? ''
        : dispatcher.generatePersonalizedAssessmentUrl({
            appointmentId: created.name,
            patientId: patient.name,
            patientName: patientDisplayName,
            patientPhone,
            patientEmail: nonSyntheticEmail,
            vitals: bookingPrefillVitals,
            modality: appointmentModality,
            formId: assignment.formId,
            baseFormUrl: assignment.baseUrl,
            urlParamsMapping: assignment.urlParams,
            formSchema: assignment.formSchema,
          });

      if (!isBlockedByPrereqs && !primaryAssessmentUrl) {
        primaryAssessmentUrl = formUrl;
      }

      try {
        const dispatchRow = await assessmentDispatchRepository.upsertForAppointmentForm({
          appointmentId: created.name,
          patientId: patient.name,
          patientName: patientDisplayName,
          patientPhone: patientPhone || null,
          patientEmail: nonSyntheticEmail,
          formId: assignment.formId,
          assessmentUrl: formUrl,
          primaryChannel: channels[0],
          dispatchStatus: isBlockedByPrereqs ? 'awaiting_prerequisites' : 'pending',
          assignmentSource: 'rule_auto',
          autoDispatchWhenReady: isBlockedByPrereqs && shouldAutoDispatch,
          autoDispatchChannels: isBlockedByPrereqs && shouldAutoDispatch ? channels : null,
        });
        if (i === 0) {
          assessmentDispatchStatus = dispatchRow.dispatchStatus;
        }
      } catch (dispatchErr) {
        console.error(
          `[Book Appointment] Failed persisting assessment dispatch row for form ${assignment.formId}:`,
          dispatchErr
        );
        if (i === 0) {
          assessmentDispatchStatus = 'failed';
        }
      }

      // Trigger auto-send for forms with assignmentMode === 'auto_on_booking' only when prerequisites are satisfied
      if (shouldAutoDispatch && !isBlockedByPrereqs) {
        void onAppointmentScheduledListener({
          appointmentId: created.name,
          patientId: patient.name,
          patientName: patientDisplayName,
          patientPhone,
          patientEmail: nonSyntheticEmail,
          customerId: patient.customer || '',
          tenantId: input.tenantId?.trim() || undefined,
          formId: assignment.formId,
          baseFormUrl: assignment.baseUrl,
          urlParamsMapping: assignment.urlParams,
          formSchema: assignment.formSchema,
          vitals: bookingPrefillVitals,
          modality: appointmentModality,
          autoDispatchOnUnlock: true,
          channel: channels[0],
          targetChannels: channels,
        }).catch((err) => {
          console.error(`[Book Appointment] Assessment dispatch listener failure for ${assignment.formId}:`, err);
        });
      }
    }

    // 14. Enqueue Booking Confirmation Notification (skip synthetic fallback emails)
    if (!isSyntheticEmail && rawPatientEmail) {
      try {
        const notifQueue = getNotificationQueue();
        await notifQueue.add('appointment_booked', {
          tenantId: input.tenantId?.trim() || getRequiredDefaultTenantId(),
          channel: 'email',
          to: rawPatientEmail,
          type: 'appointment_reminder',
          templateData: {
            patientName: patient.patient_name || 'عزيزي العميل',
            serviceName: displayServiceName,
            date: appointmentDate,
            startTime: formatTime12h(effectiveSlotStartTime, { locale: 'ar' }),
            durationMinutes: durationMinutes.toString(),
            price: `${multiServiceSnapshot.total_amount_egp} ${input.currency || 'EGP'}`,
            bookingSequenceNumber: (sequentialTurnNumber ?? bookingSequenceNumber).toString(),
            assessmentUrl: primaryAssessmentUrl,
          },
        });
      } catch (notifErr) {
        console.warn('[Book Appointment] Notification enqueue notice:', notifErr);
      }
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
        slotStartTime: effectiveSlotStartTime,
        durationMinutes,
        bookingSequenceNumber,
        bookingMode: resolvedPeriod.bookingMode,
        sequentialTurnNumber,
        bookingChannel: input.bookingChannel,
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
      bookingSequenceNumber: sequentialTurnNumber ?? bookingSequenceNumber,
      scheduledStartTime: effectiveSlotStartTime,
      durationMinutes,
      bookingMode: resolvedPeriod.bookingMode,
      sequentialTurnNumber,
      periodIndex: resolvedPeriod.periodIndex,
      periodName: resolvedPeriod.effectiveWindow.periodName,
      bookingChannel: input.bookingChannel,
      priceSnapshot: legacySnapshot,
      multiServicePriceSnapshot: multiServiceSnapshot,
      patientId: patient.name,
      patientName: patient.patient_name || patient.name,
      practitionerId: input.practitionerId,
      practitionerName: practitioner.practitioner_name,
      itemId: primaryLine.service_id,
      serviceName: displayServiceName,
      appointmentDate,
      notes: cleanNotes,
      assessmentUrl: primaryAssessmentUrl,
      assessmentDispatchStatus,
    };
  } catch (err) {
    if (isSequential) {
      await releaseSequentialPeriodLock(
        input.practitionerId,
        appointmentDate,
        resolvedPeriod.periodIndex
      );
    } else {
      await releaseSlotHold(input.practitionerId, appointmentDate, slotStartTime, patientEmail);
    }
    throw err;
  }
}
