'use server';

import { revalidateTag } from 'next/cache';
import { requireAuth } from '@/lib/auth/guards';
import { isStaffRoleId } from '@/config/permissions';
import { APPOINTMENTS_CONFIG, type BookingChannel, type BookingMode } from '@/config/appointments';
import { getAvailableSlots } from '@/modules/appointments/application/get-available-slots.action';
import { acquireSlotHold, releaseSlotHold } from '@/modules/appointments/infrastructure/queue.cache';
import { bookAppointment } from '@/modules/appointments/application/book-appointment.action';
import { cancelAppointment } from '@/modules/appointments/application/cancel-appointment.action';
import { rescheduleAppointment } from '@/modules/appointments/application/reschedule-appointment.action';
import { processEndOfDayNoShows } from '@/modules/appointments/application/process-no-shows.job';
import { getPractitionerDayStatus } from '@/modules/appointments/application/get-day-status.action';
import type { DayStatusMap } from '@/modules/appointments/domain/appointment.types';
import { BookingInputSchema, type Slot, type Appointment } from '@/modules/appointments/types';
import type { WorkingWindow } from '@/modules/appointments/infrastructure/schedule.repo';
import { getCatalogItems } from '@/modules/catalog/service';
import type { CatalogItem } from '@/modules/catalog/types';

export async function getAvailableSlotsAction(
  practitionerId: string,
  date: string,
  durationMinutes?: number,
  locale: string = 'ar',
  catalogItemId?: string
): Promise<
  | {
      success: true;
      slots: Slot[];
      workingWindows?: WorkingWindow[];
      isDayOff: boolean;
      scheduleSummary?: string;
      totalSlots: number;
      availableSlotsCount: number;
      durationMinutes?: number;
    }
  | { success: false; error: string }
> {
  try {
    const session = await requireAuth();
    const bookingChannel: BookingChannel =
      session.kind === 'staff' ? 'staff' : 'patient_portal';
    const result = await getAvailableSlots({
      practitionerId,
      date,
      durationMinutes,
      locale,
      catalogItemId,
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
      durationMinutes: result.durationMinutes,
    };
  } catch (err) {
    console.error('[Action getAvailableSlotsAction] Error:', err);
    return {
      success: false,
      error: err instanceof Error ? err.message : 'فشل تحميل المواعيد المتاحة',
    };
  }
}

export async function acquireSlotLeaseAction(
  practitionerId: string,
  date: string,
  startTime: string,
  durationMinutes: number = 30,
  bookingMode: BookingMode = 'time_slotted'
): Promise<{ success: boolean; leased: boolean }> {
  try {
    const session = await requireAuth();
    if (bookingMode === 'sequential') {
      return { success: true, leased: true };
    }
    const timeHHmm = startTime.slice(0, 5);
    const leased = await acquireSlotHold(
      practitionerId,
      date,
      timeHHmm,
      120,
      session.email,
      durationMinutes
    );
    return { success: true, leased };
  } catch (err) {
    console.error('[Action acquireSlotLeaseAction] Error:', err);
    return { success: false, leased: false };
  }
}

export async function releaseSlotLeaseAction(
  practitionerId: string,
  date: string,
  startTime: string
): Promise<{ success: boolean }> {
  try {
    const session = await requireAuth();
    const timeHHmm = startTime.slice(0, 5);
    await releaseSlotHold(practitionerId, date, timeHHmm, session.email);
    return { success: true };
  } catch (err) {
    console.error('[Action releaseSlotLeaseAction] Error:', err);
    return { success: false };
  }
}

export async function bookAppointmentAction(data: unknown): Promise<
  | {
      success: true;
      appointmentId: string;
      queueToken: number;
      bookingMode?: BookingMode;
      sequentialTurnNumber?: number;
      durationMinutes: number;
      serviceName: string;
      assessmentUrl?: string;
      assessmentDispatchStatus?: Appointment['assessmentDispatchStatus'];
      appointment: Appointment;
    }
  | { success: false; error: string }
> {
  try {
    const session = await requireAuth();
    const bookingChannel: BookingChannel =
      session.kind === 'staff' ? 'staff' : 'patient_portal';

    const parsed = BookingInputSchema.safeParse(data);
    if (!parsed.success) {
      return {
        success: false,
        error: parsed.error.issues.map((i) => i.message).join(', ') || 'بيانات الحجز غير صالحة',
      };
    }

    const confirmation = await bookAppointment(
      {
        practitionerId: parsed.data.practitionerId,
        services: parsed.data.services || (parsed.data.itemId ? [{ service_id: parsed.data.itemId, quantity: 1, is_primary: true }] : undefined),
        catalogItemId: parsed.data.itemId,
        appointmentDate: parsed.data.date,
        slotStartTime: parsed.data.startTime,
        periodIndex: parsed.data.periodIndex,
        bookingChannel,
        currency: parsed.data.currency,
        packageSubscriptionId: parsed.data.packageSubscriptionId,
        notes: parsed.data.notes,
        primaryGoal: parsed.data.primaryGoal,
      },
      session.email
    );

    const appointment: Appointment = {
      id: confirmation.appointmentId,
      patientId: confirmation.patientId || session.patientId,
      patientName: confirmation.patientName || session.name || 'عزيزي العميل',
      practitionerId: confirmation.practitionerId || parsed.data.practitionerId,
      practitionerName: confirmation.practitionerName || parsed.data.practitionerId,
      itemId:
        confirmation.itemId ||
        parsed.data.itemId ||
        parsed.data.services?.[0]?.service_id ||
        'unknown',
      serviceName: confirmation.serviceName || 'جلسة عيادة',
      appointmentDate: confirmation.appointmentDate || parsed.data.date,
      appointmentTime: confirmation.scheduledStartTime,
      durationMinutes: confirmation.durationMinutes,
      status: 'Scheduled',
      queueToken: confirmation.bookingSequenceNumber,
      bookingMode: confirmation.bookingMode,
      sequentialTurnNumber: confirmation.sequentialTurnNumber,
      notes: confirmation.notes,
      assessmentUrl: confirmation.assessmentUrl,
      assessmentDispatchStatus: confirmation.assessmentDispatchStatus,
    };

    return {
      success: true,
      appointmentId: confirmation.appointmentId,
      queueToken: confirmation.bookingSequenceNumber,
      bookingMode: confirmation.bookingMode,
      sequentialTurnNumber: confirmation.sequentialTurnNumber,
      durationMinutes: confirmation.durationMinutes,
      serviceName: appointment.serviceName,
      assessmentUrl: confirmation.assessmentUrl,
      assessmentDispatchStatus: confirmation.assessmentDispatchStatus,
      appointment,
    };
  } catch (err) {
    console.error('[Action bookAppointmentAction] Error:', err);
    return {
      success: false,
      error: err instanceof Error ? err.message : 'حدث خطأ أثناء إتمام الحجز. يرجى المحاولة مرة أخرى.',
    };
  }
}

export async function cancelAppointmentAction(
  appointmentId: string
): Promise<{ success: true } | { success: false; error: string }> {
  try {
    const session = await requireAuth();
    await cancelAppointment({
      appointmentId,
      patientId: session.patientId,
      actorEmail: session.email,
      actorRole: session.role || 'patient',
    });
    return { success: true };
  } catch (err) {
    console.error('[Action cancelAppointmentAction] Error:', err);
    return {
      success: false,
      error: err instanceof Error ? err.message : 'فشل إلغاء الموعد',
    };
  }
}

export async function getCatalogServicesAction(): Promise<
  | { success: true; items: CatalogItem[] }
  | { success: false; error: string }
> {
  try {
    await requireAuth();
    const items = await getCatalogItems();
    return { success: true, items };
  } catch (err) {
    console.error('[Action getCatalogServicesAction] Error:', err);
    return {
      success: false,
      error: err instanceof Error ? err.message : 'فشل تحميل قائمة الخدمات',
    };
  }
}

export async function rescheduleAppointmentAction(data: {
  appointmentId: string;
  newDate: string;
  newSlotStartTime: string;
  periodIndex?: number;
  reason?: string;
}): Promise<
  | {
      success: true;
      newAppointmentId: string;
      bookingSequenceNumber: number;
      newDate: string;
      newSlotStartTime: string;
      durationMinutes: number;
      serviceName: string;
      bookingMode?: BookingMode;
      sequentialTurnNumber?: number;
    }
  | { success: false; error: string }
> {
  try {
    const session = await requireAuth();
    const bookingChannel: BookingChannel =
      session.kind === 'staff' || isStaffRoleId(session.role) ? 'staff' : 'patient_portal';
    const result = await rescheduleAppointment(
      {
        ...data,
        bookingChannel,
        patientId: session.patientId,
        actorEmail: session.email,
        actorRole: session.role || 'patient',
      },
      session.email
    );
    return {
      success: true,
      newAppointmentId: result.newAppointmentId,
      bookingSequenceNumber: result.bookingSequenceNumber,
      newDate: result.newDate,
      newSlotStartTime: result.newSlotStartTime,
      durationMinutes: result.durationMinutes,
      serviceName: result.serviceName,
      bookingMode: result.bookingMode,
      sequentialTurnNumber: result.sequentialTurnNumber,
    };
  } catch (err) {
    console.error('[Action rescheduleAppointmentAction] Error:', err);
    return {
      success: false,
      error: err instanceof Error ? err.message : 'فشل إعادة جدولة الموعد',
    };
  }
}

export async function triggerEndOfDayNoShowsAction(
  targetDate?: string
): Promise<
  | { success: true; targetDate: string; processedCount: number; appointmentIds: string[] }
  | { success: false; error: string }
> {
  try {
    const session = await requireAuth();
    const isStaff =
      session.kind === 'staff' || isStaffRoleId(session.role);
    if (!isStaff) {
      return { success: false, error: 'غير مصرح: هذا الإجراء مخصص لموظفي العيادة فقط' };
    }

    const result = await processEndOfDayNoShows(targetDate, session.email);
    if (result.processedCount > 0) {
      revalidateTag(APPOINTMENTS_CONFIG.cache.tag, { expire: 0 });
    }
    return {
      success: true,
      targetDate: result.targetDate,
      processedCount: result.processedCount,
      appointmentIds: result.appointmentIds,
    };
  } catch (err) {
    console.error('[Action triggerEndOfDayNoShowsAction] Error:', err);
    return {
      success: false,
      error: err instanceof Error ? err.message : 'فشل تنفيذ معالجة الغياب اليومي',
    };
  }
}

export async function getPractitionerDayStatusAction(
  practitionerId: string,
  startDate: string,
  endDate: string
): Promise<
  | { success: true; days: DayStatusMap }
  | { success: false; error: string }
> {
  try {
    await requireAuth();
    const result = await getPractitionerDayStatus({
      practitionerId,
      startDate,
      endDate,
    });
    return {
      success: true,
      days: result.days,
    };
  } catch (err) {
    console.error('[Action getPractitionerDayStatusAction] Error:', err);
    return {
      success: false,
      error: err instanceof Error ? err.message : 'فشل جلب حالة التقويم اليومي',
    };
  }
}

