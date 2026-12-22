'use server';

import { acquireSlotHold, releaseSlotHold } from '@/modules/appointments/infrastructure/queue.cache';
import { getAvailableSlots } from '@/modules/appointments/application/get-available-slots.action';
import { bookAppointment } from '@/modules/appointments/application/book-appointment.action';
import { auth } from '@/auth';
import type { BookingChannel, BookingMode } from '@/config/appointments';
import { getCatalogItems } from '@/modules/catalog/service';
import { resolvePatientIdentity } from '@/modules/patients/application/resolve-patient-identity';
import { syncMemberWithERPNext, getPatientProfile } from '@/lib/erpnext/services';
import { logAudit } from '@/lib/audit/logger';
import { acquireIdempotencyLock } from '@/lib/redis/idempotency';
import { formatTime12h } from '@/lib/formatters/time';
import type { CatalogItem } from '@/modules/catalog/types';
import type { Slot } from '@/modules/appointments/types';
import type { WorkingWindow } from '@/modules/appointments/infrastructure/schedule.repo';
import {
  normalizeEgyptianPhone,
  PublicBookingInputSchema,
} from '@/modules/appointments/domain/public-booking.validator';
import { formatZodError } from '@/lib/validation/zod-error';
import type {
  PublicBookingInput,
  PublicBookingActionResult,
} from '../../specs/020-public-booking-and-confirmation-toggle/contracts/public-booking.contract';
import { getDoctorCustomizationsFromCache } from '@/modules/catalog/infrastructure/redis-catalog.repo';
import {
  resolveDoctorCustomization,
  resolveEffectiveCatalogItems,
} from '@/modules/catalog/domain/practitioner-customization-resolver';
import { getClinicDefaults } from '@/modules/admin/clinic-settings';
import { erpnext } from '@/lib/erpnext/client';
import { z } from 'zod';
import {
  SubmitPaymentProofInputSchema,
  ConfirmPatientProfileContactUpdateInputSchema,
  type AppointmentPaymentProof,
} from '@/modules/appointments/domain/payment-proof.types';
import {
  saveAppointmentPaymentProof,
  getAppointmentPaymentProof,
  acquirePaymentProofSubmissionLock,
} from '@/modules/appointments/infrastructure/payment-proof.repo';

export interface PublicCatalogServiceItem extends CatalogItem {
  has_rate_override?: boolean;
  has_duration_override?: boolean;
  base_rate_egp?: number;
  base_duration_minutes?: number;
}

/**
 * Public Server Action: Get public consultation services, with practitioner customizations applied if doctor is selected.
 */
export async function getPublicServicesAction(practitionerId?: string): Promise<{
  success: boolean;
  services: PublicCatalogServiceItem[];
  error?: string;
}> {
  try {
    const [items, customizationsMap, defaults] = await Promise.all([
      getCatalogItems(),
      getDoctorCustomizationsFromCache().catch(() => ({})),
      getClinicDefaults().catch(() => null),
    ]);

    const publicServices = items.filter(
      (item) =>
        item.is_active &&
        (item.service_type === 'consultation' ||
          item.service_type === 'follow_up' ||
          item.service_type === 'package_session' ||
          item.service_type === 'online_nutrition_program' ||
          item.is_subscription_package === true)
    );

    if (practitionerId) {
      const docCust = resolveDoctorCustomization(
        customizationsMap,
        practitionerId,
        defaults?.activePractitioners
      );
      const effectiveItems = resolveEffectiveCatalogItems(publicServices, docCust);
      const availableDoctorServices: PublicCatalogServiceItem[] = effectiveItems
        .filter((i) => i.is_available_for_doctor)
        .map((i) => ({
          id: i.id,
          item_code: i.item_code,
          item_name: i.item_name,
          item_group: i.item_group,
          description: i.description,
          service_type: i.service_type,
          duration_minutes: i.effective_duration_minutes,
          standard_rate_egp: i.effective_rate_egp,
          standard_rate_usd: i.effective_rate_usd,
          is_active: i.is_active,
          is_subscription_package:
            i.service_type === 'package_session' ||
            i.service_type === 'online_nutrition_program',
          has_rate_override: i.has_rate_override,
          has_duration_override: i.has_duration_override,
          base_rate_egp: i.base_rate_egp,
          base_duration_minutes: i.base_duration_minutes,
        }));

      return {
        success: true,
        services: availableDoctorServices,
      };
    }

    return {
      success: true,
      services: publicServices,
    };
  } catch (error) {
    console.error('[PublicBooking] Error fetching public services:', error);
    return {
      success: false,
      services: [],
      error: error instanceof Error ? error.message : 'فشل تحميل قائمة الخدمات',
    };
  }
}

/**
 * Public Server Action: Get available slots for practitioner without requiring staff login
 */
export async function getPublicAvailableSlotsAction(
  practitionerId: string,
  date: string,
  durationMinutes: number,
  locale: string = 'ar'
): Promise<
  | {
      success: true;
      slots: Slot[];
      workingWindows?: WorkingWindow[];
      isDayOff: boolean;
      scheduleSummary?: string;
      totalSlots?: number;
      availableSlotsCount?: number;
    }
  | { success: false; error: string }
> {
  try {
    const session = await auth().catch(() => null);
    const bookingChannel: BookingChannel = session?.user ? 'patient_portal' : 'public';
    const result = await getAvailableSlots({
      practitionerId,
      date,
      durationMinutes,
      locale,
      bookingChannel,
    });

    const slots: Slot[] = result.slots.map((s) => ({
      startTime: `${date}T${s.startTime}:00`,
      endTime: `${date}T${s.endTime}:00`,
      practitionerId,
      isAvailable: s.isAvailable,
      status: s.status,
      reservedMinutes: s.reservedMinutes,
      reservedPercentage: s.reservedPercentage,
      conflicts: s.conflicts,
      canAccommodate: s.canAccommodate,
      canAccommodateReason: s.canAccommodateReason,
      isHeld: s.isHeld,
      holdExpiresAt: s.holdExpiresAt,
      hasConfirmedConflict: s.hasConfirmedConflict,
      periodIndex: s.periodIndex,
      periodName: s.periodName,
      bookingMode: s.bookingMode,
      sequentialTurnNumber: s.sequentialTurnNumber,
      bookedCount: s.bookedCount,
      maxCapacity: s.maxCapacity,
      remainingCapacity: s.remainingCapacity,
      periodFromTime: s.periodFromTime,
      periodToTime: s.periodToTime,
      onlineQuotaRemaining: s.onlineQuotaRemaining,
      onlineMaxCapacity: s.onlineMaxCapacity,
    }));

    return {
      success: true,
      slots,
      workingWindows: result.workingWindows,
      isDayOff: result.isDayOff,
      scheduleSummary: result.scheduleSummary,
      totalSlots: result.totalSlots,
      availableSlotsCount: result.availableSlotsCount,
    };
  } catch (error) {
    console.error('[PublicBooking] Error fetching available slots:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'فشل تحميل المواعيد المتاحة',
    };
  }
}

/**
 * Public Server Action: Acquire 120-second lease hold on a slot while visitor fills form
 */
export async function acquirePublicSlotLeaseAction(
  practitionerId: string,
  date: string,
  startTime: string,
  phone: string,
  durationMinutes: number = 30,
  bookingMode: BookingMode = 'time_slotted'
): Promise<{ success: boolean; leased: boolean }> {
  try {
    if (bookingMode === 'sequential') {
      return { success: true, leased: true };
    }
    const normalizedPhone = normalizeEgyptianPhone(phone);
    const leased = await acquireSlotHold(
      practitionerId,
      date,
      startTime,
      120, // 2 minutes TTL
      normalizedPhone,
      durationMinutes
    );
    return { success: true, leased };
  } catch (err) {
    console.error('[PublicBooking] Failed to acquire slot hold:', err);
    return { success: false, leased: false };
  }
}

/**
 * Public Server Action: Release public slot lease hold
 */
export async function releasePublicSlotLeaseAction(
  practitionerId: string,
  date: string,
  startTime: string,
  phone?: string
): Promise<{ success: boolean }> {
  try {
    const holderId = phone ? normalizeEgyptianPhone(phone) : undefined;
    await releaseSlotHold(practitionerId, date, startTime, holderId);
    return { success: true };
  } catch (err) {
    console.error('[PublicBooking] Failed to release slot hold:', err);
    return { success: false };
  }
}

/**
 * Public Server Action: Book appointment online (Unauthenticated, creates Unconfirmed status)
 */
export type PublicBookingActionWithAssessmentResult =
  | (Extract<PublicBookingActionResult, { success: true }> & {
      assessmentUrl?: string;
      assessmentDispatchStatus?: 'pending' | 'sent' | 'partial' | 'skipped_no_provider' | 'failed';
    })
  | Extract<PublicBookingActionResult, { success: false }>;

export async function publicBookAppointmentAction(
  input: PublicBookingInput
): Promise<PublicBookingActionWithAssessmentResult> {
  try {
    const parsed = PublicBookingInputSchema.safeParse(input);
    if (!parsed.success) {
      return {
        success: false,
        error: formatZodError(parsed.error),
      };
    }
    const validated = parsed.data;
    const normalizedPhone = normalizeEgyptianPhone(validated.phone);

    // 1. Anti-spam & Idempotency Lock (30-second TTL prevents double submissions)
    const lockKey = `public_lock:${normalizedPhone}:${validated.appointmentDate}:${validated.slotStartTime}`;
    const acquiredLock = await acquireIdempotencyLock(lockKey, 30);
    if (!acquiredLock) {
      return {
        success: false,
        error: 'تم استلام طلب حجز مماثل لهذا الموعد بالفعل، يرجى الانتظار دقيقة قبل المحاولة مرة أخرى.',
      };
    }

    // 2. Resolve or Create Patient in ERPNext by normalized Egyptian Phone via Centralized 3-Tier Resolver (T022)
    let patientId: string;
    let patientName: string;
    let patientEmail: string;

    const identityRes = await resolvePatientIdentity({
      phone: normalizedPhone,
      fullName: validated.patientName,
      gender: validated.sex,
    });

    if (identityRes.resolvedPatient) {
      patientId = identityRes.resolvedPatient.patientId;
      patientName = identityRes.resolvedPatient.patientName || validated.patientName;
      patientEmail = validated.email && validated.email.trim()
        ? validated.email.trim()
        : `${normalizedPhone}@portal.nutri-shift.com`;
    } else {
      // Create or sync patient via syncMemberWithERPNext
      const emailForSync = validated.email && validated.email.trim()
        ? validated.email.trim()
        : `${normalizedPhone}@portal.nutri-shift.com`;

      const syncResult = await syncMemberWithERPNext({
        email: emailForSync,
        name: validated.patientName,
        phone: normalizedPhone,
        sex: validated.sex || 'Female',
        country: 'Egypt',
        countryCode: 'EG',
      });

      if (!syncResult.patient?.name) {
        throw new Error('فشل تسجيل بيانات المريض في النظام الطبي.');
      }

      patientId = syncResult.patient.name;
      patientName = syncResult.patient.patient_name || validated.patientName;
      patientEmail = emailForSync;
    }

    // 3. Book appointment in ERPNext with Unconfirmed confirmation status
    const session = await auth().catch(() => null);
    const bookingChannel: BookingChannel = session?.user ? 'patient_portal' : 'public';
    const cleanNotes = validated.notes && validated.notes.trim() ? validated.notes.trim() : undefined;

    const confirmation = await bookAppointment(
      {
        practitionerId: validated.practitionerId,
        catalogItemId: validated.catalogItemId,
        appointmentDate: validated.appointmentDate,
        slotStartTime: validated.slotStartTime,
        periodIndex: validated.periodIndex,
        bookingChannel,
        currency: 'EGP',
        patientId,
        custom_confirmation_status: 'Unconfirmed',
        notes: cleanNotes,
      },
      patientEmail
    );

    let serviceName = confirmation.serviceName;
    if (!serviceName) {
      const catalogServices = await getCatalogItems();
      const service = catalogServices.find((s) => s.id === validated.catalogItemId);
      serviceName = service?.item_name || 'استشارة طبية';
    }
    const durationMinutes = confirmation.durationMinutes;
    const confirmedStartTime = confirmation.scheduledStartTime || validated.slotStartTime;
    const formattedTime = formatTime12h(confirmedStartTime, { locale: 'ar' });

    return {
      success: true,
      appointmentId: confirmation.appointmentId,
      queueToken: confirmation.bookingSequenceNumber,
      bookingMode: confirmation.bookingMode,
      sequentialTurnNumber: confirmation.sequentialTurnNumber,
      patientId,
      patientName,
      patientPhone: normalizedPhone,
      practitionerId: validated.practitionerId,
      practitionerName: confirmation.practitionerName || validated.practitionerId,
      serviceId: validated.catalogItemId,
      serviceName,
      durationMinutes,
      appointmentDate: validated.appointmentDate,
      slotStartTime: confirmedStartTime,
      formattedTime12h: formattedTime,
      confirmationStatus: 'Unconfirmed',
      notes: cleanNotes,
      assessmentUrl: confirmation.assessmentUrl,
      assessmentDispatchStatus: confirmation.assessmentDispatchStatus,
    };
  } catch (error) {
    console.error('[PublicBooking] publicBookAppointmentAction error:', error);
    return {
      success: false,
      error: formatZodError(error, 'حدث خطأ أثناء حجز الموعد، يرجى المحاولة مرة أخرى.'),
    };
  }
}

const AppointmentLookupSchema = z.object({
  name: z.string(),
  patient: z.string(),
  patient_name: z.string().optional().nullable(),
  custom_phone: z.string().optional().nullable(),
  phone: z.string().optional().nullable(),
  status: z.string().optional().nullable(),
  custom_payment_status: z.string().optional().nullable(),
  custom_confirmation_status: z.string().optional().nullable(),
});

/**
 * Public Server Action: Submit Advance Payment Proof for an Appointment
 */
export async function submitAppointmentPaymentProofAction(rawInput: unknown): Promise<{
  success: boolean;
  proofId?: string;
  appointmentId?: string;
  status?: 'pending_review';
  message?: string;
  error?: string;
  profileUpdatePrompt?: {
    patientId: string;
    currentPhone?: string;
    newPhone: string;
  };
}> {
  const parsed = SubmitPaymentProofInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || 'بيانات إثبات السداد غير صالحة.',
    };
  }

  const input = parsed.data;

  try {
    // 1. Check 30s submission lock to prevent duplicate clicks/spam
    const lockAcquired = await acquirePaymentProofSubmissionLock(input.appointmentId, 30);
    if (!lockAcquired) {
      return {
        success: false,
        error: 'تم استلام طلبك بالفعل، يرجى الانتظار 30 ثانية قبل إعادة المحاولة.',
      };
    }

    // 2. Verify appointment exists in ERPNext
    const appt = await erpnext.get(
      `/api/resource/Patient Appointment/${encodeURIComponent(input.appointmentId)}`,
      AppointmentLookupSchema
    );

    if (!appt || !appt.name) {
      return {
        success: false,
        error: 'لم يتم العثور على الحجز المحدد.',
      };
    }

    // 3. Verify payment channel is active in Clinic Defaults
    const defaults = await getClinicDefaults();
    const channels = defaults.manualPaymentSettings?.channels || [];
    const channel = channels.find((c) => c.id === input.channelId && c.active);
    if (!channel) {
      return {
        success: false,
        error: 'طريقة التحويل المختارة غير مفعلة أو غير متوفرة حالياً.',
      };
    }

    // 4. Check if existing proof is already verified
    const existingProof = await getAppointmentPaymentProof(input.appointmentId);
    if (existingProof?.status === 'verified') {
      return {
        success: false,
        error: 'تم بالفعل تأكيد واعتماد سداد هذا الحجز مسبقاً.',
      };
    }

    // 4.5. Resolve patient contact details from linked Patient Doc (Single Source of Truth)
    let patientDoc: { mobile?: string | null; patient_name?: string } | null = null;
    if (appt.patient) {
      try {
        patientDoc = await getPatientProfile(appt.patient);
      } catch (err) {
        console.warn(`[submitAppointmentPaymentProofAction] Could not fetch patient profile for ${appt.patient}:`, err);
      }
    }

    const currentProfilePhone = patientDoc?.mobile || undefined;
    const providedPhone = input.patientPhone?.trim() || input.senderPhone?.trim() || undefined;

    // Auto-backfill if Patient in ERPNext has no mobile number
    if (!currentProfilePhone && providedPhone && appt.patient) {
      try {
        await erpnext.put(
          `/api/resource/Patient/${encodeURIComponent(appt.patient)}`,
          z.any(),
          { mobile: providedPhone }
        );
        await logAudit({
          action: 'patient.profile_auto_backfill_mobile',
          actor: 'public_portal',
          actorRole: 'patient',
          targetId: appt.patient,
          targetType: 'Patient',
          metadata: { autoFilledMobile: providedPhone, source: 'submitPaymentProof' },
        });
      } catch (backfillErr) {
        console.warn('[submitAppointmentPaymentProofAction] Patient mobile backfill failed:', backfillErr);
      }
    }

    // Check for divergence if patient already has a mobile number
    let profileUpdatePrompt: { patientId: string; currentPhone?: string; newPhone: string } | undefined;
    if (
      currentProfilePhone &&
      providedPhone &&
      providedPhone !== currentProfilePhone &&
      appt.patient
    ) {
      profileUpdatePrompt = {
        patientId: appt.patient,
        currentPhone: currentProfilePhone,
        newPhone: providedPhone,
      };
    }

    const finalPatientPhone =
      providedPhone ||
      currentProfilePhone ||
      appt.custom_phone ||
      appt.phone ||
      '';

    // 5. Construct and persist payment proof in Redis
    const proofId = `proof_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const proof: AppointmentPaymentProof = {
      proofId,
      appointmentId: input.appointmentId,
      patientId: appt.patient,
      patientName: appt.patient_name || patientDoc?.patient_name || 'Patient',
      patientPhone: finalPatientPhone,
      channelId: channel.id,
      channelType: channel.type,
      accountIdentifier: channel.accountIdentifier,
      transactionRef: input.transactionRef.trim(),
      senderPhone: input.senderPhone?.trim() || undefined,
      amount: input.amount,
      currency: 'EGP',
      receiptImageUrl: input.receiptImageUrl,
      notes: input.notes?.trim() || undefined,
      status: 'pending_review',
      submittedAt: new Date().toISOString(),
    };

    await saveAppointmentPaymentProof(proof);

    // 6. Update ERPNext custom_payment_status to Under Review
    try {
      await erpnext.put(
        `/api/resource/Patient Appointment/${encodeURIComponent(input.appointmentId)}`,
        z.any(),
        { custom_payment_status: 'Under Review' }
      );
    } catch (erpErr) {
      console.warn('[submitAppointmentPaymentProofAction] ERPNext custom_payment_status update skipped:', erpErr);
    }

    return {
      success: true,
      proofId: proof.proofId,
      appointmentId: proof.appointmentId,
      status: 'pending_review',
      message: 'تم استلام إثبات التحويل بنجاح وجارٍ مراجعته وتأكيد الحجز من العيادة.',
      profileUpdatePrompt,
    };
  } catch (error: unknown) {
    console.error('[submitAppointmentPaymentProofAction] Error:', error);
    return {
      success: false,
      error: formatZodError(error, 'حدث خطأ أثناء تسجيل إثبات التحويل.'),
    };
  }
}

/**
 * Public Server Action: Confirm Patient Profile Contact Update
 * Called when a patient approves updating their permanent profile phone number
 */
export async function confirmPatientProfileContactUpdateAction(rawInput: unknown): Promise<{
  success: boolean;
  patientId?: string;
  message?: string;
  error?: string;
}> {
  const parsed = ConfirmPatientProfileContactUpdateInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      success: false,
      error: formatZodError(parsed.error, 'بيانات تحديث الملف الشخصي غير صالحة.'),
    };
  }

  const { patientId, mobile, email } = parsed.data;

  try {
    const updatePayload: Record<string, string> = { mobile };
    if (email) {
      updatePayload.email = email;
    }

    await erpnext.put(
      `/api/resource/Patient/${encodeURIComponent(patientId)}`,
      z.any(),
      updatePayload
    );

    await logAudit({
      action: 'patient.profile_confirmed_update',
      actor: 'patient_self',
      actorRole: 'patient',
      targetId: patientId,
      targetType: 'Patient',
      metadata: updatePayload,
    });

    return {
      success: true,
      patientId,
      message: 'تم تحديث رقم الهاتف في ملفك الطبي بنجاح.',
    };
  } catch (error) {
    console.error('[confirmPatientProfileContactUpdateAction] Error:', error);
    return {
      success: false,
      error: formatZodError(error, 'فشل تحديث بيانات الملف الطبي.'),
    };
  }
}

/**
 * Public Server Action: Query Appointment Payment Proof Status
 */
export async function getAppointmentPaymentProofAction(appointmentId: string): Promise<{
  success: boolean;
  proof?: AppointmentPaymentProof | null;
  error?: string;
}> {
  if (!appointmentId) {
    return { success: false, error: 'معرف الموعد مطلوب.' };
  }

  try {
    const proof = await getAppointmentPaymentProof(appointmentId);
    return { success: true, proof };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'تعذر استرجاع حالة إثبات الدفع.',
    };
  }
}
