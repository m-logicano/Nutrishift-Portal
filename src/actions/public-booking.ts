'use server';

import { acquireSlotHold, releaseSlotHold } from '@/modules/appointments/infrastructure/queue.cache';
import { getAvailableSlots } from '@/modules/appointments/application/get-available-slots.action';
import { bookAppointment } from '@/modules/appointments/application/book-appointment.action';
import { getCatalogItems } from '@/modules/catalog/service';
import { resolvePatientIdentity } from '@/modules/patients/application/resolve-patient-identity';
import { syncMemberWithERPNext } from '@/lib/erpnext/services';
import { acquireIdempotencyLock } from '@/lib/redis/idempotency';
import { formatTime12h } from '@/lib/formatters/time';
import type { CatalogItem } from '@/modules/catalog/types';
import type { Slot } from '@/modules/appointments/types';
import type { WorkingWindow } from '@/modules/appointments/infrastructure/schedule.repo';
import {
  normalizeEgyptianPhone,
  PublicBookingInputSchema,
} from '@/modules/appointments/domain/public-booking.validator';
import type {
  PublicBookingInput,
  PublicBookingActionResult,
} from '../../specs/020-public-booking-and-confirmation-toggle/contracts/public-booking.contract';

/**
 * Public Server Action: Get public consultation services
 */
export async function getPublicServicesAction(): Promise<{
  success: boolean;
  services: CatalogItem[];
  error?: string;
}> {
  try {
    const items = await getCatalogItems();
    const publicServices = items.filter(
      (item) =>
        item.is_active &&
        (item.service_type === 'consultation' || item.service_type === 'follow_up')
    );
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
    const result = await getAvailableSlots({
      practitionerId,
      date,
      durationMinutes,
      locale,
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
  durationMinutes: number = 30
): Promise<{ success: boolean; leased: boolean }> {
  try {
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
    const validated = PublicBookingInputSchema.parse(input);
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
    const cleanNotes = validated.notes && validated.notes.trim() ? validated.notes.trim() : undefined;

    const confirmation = await bookAppointment(
      {
        practitionerId: validated.practitionerId,
        catalogItemId: validated.catalogItemId,
        appointmentDate: validated.appointmentDate,
        slotStartTime: validated.slotStartTime,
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

    const formattedTime = formatTime12h(validated.slotStartTime, { locale: 'ar' });

    return {
      success: true,
      appointmentId: confirmation.appointmentId,
      queueToken: confirmation.bookingSequenceNumber,
      patientId,
      patientName,
      patientPhone: normalizedPhone,
      practitionerId: validated.practitionerId,
      practitionerName: confirmation.practitionerName || validated.practitionerId,
      serviceId: validated.catalogItemId,
      serviceName,
      durationMinutes,
      appointmentDate: validated.appointmentDate,
      slotStartTime: validated.slotStartTime,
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
      error: error instanceof Error ? error.message : 'حدث خطأ أثناء حجز الموعد، يرجى المحاولة مرة أخرى.',
    };
  }
}
