'use server';

import { requireStaff } from '@/lib/auth/guards';
import { PATIENT_CACHE_TAGS } from '@/config/cache-tags';
import { STAFF_ROLE_GROUPS } from '@/config/permissions';
import { requirePermission } from '@/modules/auth/application/permission-engine';
import { assertNotImpersonating } from '@/modules/auth/application/impersonation.service';
import { resolveAuthorizedTenantId } from '@/modules/tenants/application/resolve-authorized-tenant';
import type { PatientPrimaryGoal } from '@/config/clinical-profile';
import {
  DeskAppointmentDocSchema,
  updateAppointmentStatus,
  getAppointmentsList,
  type AppointmentFilters,
  type TodayAppointmentItem,
} from '@/modules/admin/appointment-desk';
import {
  type ConfirmationStatus,
  type UpdateAppointmentStatusResult,
  CONFIRMATION_STATUSES,
  validateAppointmentTransition,
} from '@/modules/appointments/domain/appointment.types';
import {
  getClinicDefaults,
  updateClinicDefaults,
  ClinicDefaults,
  ClinicProfile,
  BookingPolicies,
  BookingPoliciesSchema,
  type BookingLeadTimeByChannel,
  CurrencySettings,
  QueueTimingSettings,
  PublicQueueDisplaySettings,
} from '@/modules/admin/clinic-settings';
import { searchFamilyAccounts } from '@/modules/admin/patient-directory';
import {
  overridePatientTier,
  type TierOverrideInput,
} from '@/modules/admin/subscription-override';
import {
  ManualPaymentSettingsSchema,
  RejectPaymentProofInputSchema,
} from '@/modules/appointments/domain/payment-proof.types';
import {
  getAppointmentPaymentProof,
  updateAppointmentPaymentProofStatus,
  getPendingAppointmentPaymentProofs,
} from '@/modules/appointments/infrastructure/payment-proof.repo';
import { bookAppointment } from '@/modules/appointments/application/book-appointment.action';
import { cancelAppointment } from '@/modules/appointments/application/cancel-appointment.action';
import { deleteAppointment } from '@/modules/appointments/application/delete-appointment.action';
import { rescheduleAppointment } from '@/modules/appointments/application/reschedule-appointment.action';
import { syncMemberWithERPNext, getPatientProfile, getPatientInvoices } from '@/lib/erpnext/services';
import { CreateWalkInPatientInputSchema, type CreateWalkInPatientInput, AppointmentDocSchema, type AppointmentDoc } from '@/lib/erpnext/types';
import { revalidatePath, revalidateTag } from 'next/cache';
import {
  getFinancialOverview,
  getSalesInvoicesList,
  getDailyShiftSummary,
  saveDailyShiftCloseout,
  compileReceiptData,
} from '@/modules/admin/financial';
import {
  RecordPaymentInputSchema,
  type RecordPaymentInput,
  type FinancialOverviewMetrics,
  type SalesInvoiceRecord,
  type ShiftCloseoutSummary,
  type ReceiptData,
} from '@/modules/admin/financial-types';
import {
  CollectAppointmentPaymentSchema,
  type CollectAppointmentPaymentInput,
  type PatientQuickCardData,
  type AppointmentFinancialSnapshot,
  type FinancialPaymentStatus,
  type PaymentMode,
} from '@/modules/billing/types';
import { calculateAppointmentFinancials } from '@/modules/billing/financial-calculator';
import { resolveModeOfPayment } from '@/modules/billing/service';
import { companyAccountingGateway } from '@/modules/billing/infrastructure/company-accounting.gateway';
import { z } from 'zod';
import { issueRefund } from '@/modules/billing/refund';
import { acquireIdempotencyLock } from '@/lib/redis/idempotency';
import { erpnext } from '@/lib/erpnext/client';
import { getClinicToday } from '@/lib/timezone';
import { logAudit } from '@/lib/audit/logger';
import { getDoctorCustomizationsFromCache } from '@/modules/catalog/infrastructure/redis-catalog.repo';
import { resolveDoctorCustomization } from '@/modules/catalog/domain/practitioner-customization-resolver';
import { assertAppointmentSchemaError } from '@/lib/erpnext/appointment-schema-guard';
import {
  resolveAppointmentServiceLabel,
  resolvePersistedAppointmentDuration,
} from '@/modules/appointments/domain/appointment-duration-snapshot';
import { MultiServicePriceSnapshotSchema } from '@/modules/catalog/domain/catalog.types';
import { loadCatalogNameMap } from '@/modules/catalog/infrastructure/catalog-name-map';

/**
 * Receptionist Booking Input (new clean-architecture schema)
 */
import type { BookingServiceLine } from '@/modules/appointments/domain/appointment.types';

export interface ReceptionBookingInput {
  /** Resolved ERPNext patient ID (PAT-XXXXX) */
  patientId: string;
  patientName: string;
  patientEmail: string;
  practitionerId: string;
  /** Service catalog item ID (for single service legacy compatibility) */
  catalogItemId?: string;
  /** Multi-service lines */
  services?: BookingServiceLine[];
  appointmentDate: string; // YYYY-MM-DD
  slotStartTime: string;   // HH:mm
  periodIndex?: number;
  currency?: 'EGP' | 'USD';
  packageSubscriptionId?: string;
  notes?: string;
  primaryGoal?: PatientPrimaryGoal;
  financialSnapshot?: AppointmentFinancialSnapshot;
  /** Receptionist confirmation status toggle: defaults to true (Confirmed) */
  isConfirmed?: boolean;
  /** Appointment modality (In-Clinic physical visit vs Online Telehealth) */
  custom_modality?: 'In-Clinic' | 'Telehealth';
  custom_meeting_link?: string;
}

function reconcileUncollectedSnapshot(
  snap: AppointmentFinancialSnapshot
): AppointmentFinancialSnapshot {
  return calculateAppointmentFinancials({
    serviceFeeGross: snap.serviceFeeGross,
    discountType: snap.discountType,
    discountValue: snap.discountValue,
    paidAmount: 0,
    currency: snap.currency,
    paymentMode: snap.paymentMode,
    referenceNo: snap.referenceNo,
    insuranceCompany: snap.insuranceCompany,
    insurancePlan: snap.insurancePlan,
    insurancePolicyNo: snap.insurancePolicyNo,
    copayAmount: snap.copayAmount,
  });
}

/**
 * Server Action: New Reception Booking (Clean Architecture)
 * Replaces legacy quickBookAppointmentAction for the rebuilt form.
 */
export async function receptionBookAppointmentAction(data: ReceptionBookingInput) {
  await requireStaff(...STAFF_ROLE_GROUPS.frontdeskOps);

  try {
    // Resolve patient email from ERPNext (needed by bookAppointment to resolve the patient)
    let resolvedEmail = data.patientEmail;
    if (!resolvedEmail || resolvedEmail.includes('@portal.nutri-shift.com')) {
      // Try to get real email from ERPNext patient profile
      const profile = await getPatientProfile(data.patientId);
      if (profile?.email && !profile.email.includes('@portal.nutri-shift.com')) {
        resolvedEmail = profile.email;
      } else {
        // Fall back to patientId-based stub (bookAppointment will fetch by this email if it works,
        // or we pass the patientEmail stub and the patient will be resolved by phone in ERPNext)
        resolvedEmail = data.patientEmail;
      }
    }

    const cleanNotes = (data.notes && data.notes !== '$undefined' && data.notes.trim())
      ? data.notes.trim()
      : undefined;

    const confirmation = await bookAppointment(
      {
        practitionerId: data.practitionerId,
        catalogItemId: data.catalogItemId,
        services: data.services,
        appointmentDate: data.appointmentDate,
        slotStartTime: data.slotStartTime,
        periodIndex: data.periodIndex,
        bookingChannel: 'staff',
        currency: data.currency ?? 'EGP',
        packageSubscriptionId: data.packageSubscriptionId,
        notes: cleanNotes,
        primaryGoal: data.primaryGoal,
        // Pass resolved patientId so bookAppointment skips email lookup
        patientId: data.patientId,
        custom_confirmation_status: data.isConfirmed !== false ? 'Confirmed' : 'Unconfirmed',
        custom_modality: data.custom_modality || 'In-Clinic',
        custom_meeting_link: data.custom_meeting_link,
      },
      resolvedEmail
    );

    // Anchor pricing strictly to server-computed snapshot (never trust client gross/promo values).
    // Client financialSnapshot may only contribute an optional additive manual waiver.
    let persistedSnapshot: AppointmentFinancialSnapshot | undefined = data.financialSnapshot;
    let paymentWarning: string | undefined = undefined;
    const serverPriceSnapshot = confirmation.multiServicePriceSnapshot;
    if (data.financialSnapshot || serverPriceSnapshot) {
      const snap = data.financialSnapshot;
      const authoritativeGross =
        serverPriceSnapshot?.gross_amount_egp ??
        serverPriceSnapshot?.total_amount_egp ??
        snap?.serviceFeeGross ??
        0;
      const serverPromoDiscount = serverPriceSnapshot?.promo_discount_total_egp ?? 0;

      // Recompute any additional manual waiver safely on top of the server-computed subtotal
      const afterPromo = Math.max(0, authoritativeGross - serverPromoDiscount);
      let manualDiscount = 0;
      if (snap && snap.discountType === 'percent' && snap.discountValue > 0) {
        const pct = Math.min(100, Math.max(0, snap.discountValue));
        manualDiscount = Math.min(afterPromo, Math.round((afterPromo * pct) / 100));
      } else if (snap && snap.discountType === 'fixed' && snap.discountValue > 0) {
        manualDiscount = Math.min(afterPromo, Math.max(0, snap.discountValue));
      }

      const totalDiscount = Math.min(authoritativeGross, serverPromoDiscount + manualDiscount);
      const authoritativeNet = Math.max(0, authoritativeGross - totalDiscount);
      const effectivePaidInput = snap ? Math.min(authoritativeNet, Math.max(0, snap.paidAmount)) : 0;

      const reconciled = calculateAppointmentFinancials({
        serviceFeeGross: authoritativeGross,
        discountType: totalDiscount > 0 ? 'fixed' : 'none',
        discountValue: totalDiscount,
        paidAmount: effectivePaidInput,
        currency: snap?.currency ?? data.currency ?? 'EGP',
        paymentMode: snap?.paymentMode,
        referenceNo: snap?.referenceNo,
        insuranceCompany: snap?.insuranceCompany,
        insurancePlan: snap?.insurancePlan,
        insurancePolicyNo: snap?.insurancePolicyNo,
        copayAmount: snap?.copayAmount,
      });
      persistedSnapshot = reconciled;

      try {
        const paymentMode = reconciled.paymentMode;
        const willCollect = reconciled.paidAmount > 0 && paymentMode !== undefined;
        const updatePayload: Record<string, unknown> = {
          custom_fee_gross: reconciled.serviceFeeGross,
          custom_discount_amount: reconciled.discountAmount,
          custom_net_amount: reconciled.netAmount,
          custom_payment_status: willCollect ? 'Unpaid' : reconciled.paymentStatus,
          custom_payment_mode: paymentMode,
          paid_amount: willCollect ? 0 : reconciled.paidAmount,
        };
        if (serverPriceSnapshot && manualDiscount > 0) {
          updatePayload.custom_price_snapshot = JSON.stringify({
            ...serverPriceSnapshot,
            manual_discount_amount_egp: manualDiscount,
          });
        }

        await erpnext.put(
          `/api/resource/Patient Appointment/${encodeURIComponent(confirmation.appointmentId)}`,
          z.any(),
          updatePayload
        );

        if (willCollect && paymentMode) {
          const payRes = await collectAppointmentPaymentAction({
            appointmentId: confirmation.appointmentId,
            patientId: data.patientId,
            amount: reconciled.paidAmount,
            paymentMode: paymentMode,
            referenceNumber: reconciled.referenceNo,
            insuranceCompany: reconciled.insuranceCompany,
            insurancePlan: reconciled.insurancePlan,
            insurancePolicyNo: reconciled.insurancePolicyNo,
            copayAmount: reconciled.copayAmount,
          });
          if (!payRes.success) {
            console.error('[receptionBookAppointmentAction] Payment collection error:', payRes.error);
            paymentWarning = payRes.error;
            persistedSnapshot = reconcileUncollectedSnapshot(reconciled);
          } else if (payRes.receipt) {
            persistedSnapshot = { ...reconciled, ...payRes.receipt };
          }
        }
      } catch (finErr: unknown) {
        const errorMsg = finErr instanceof Error ? finErr.message : 'فشل تسجيل المعاملة المالية في ERPNext';
        console.error('[receptionBookAppointmentAction] Failed to persist initial financial snapshot:', finErr);
        paymentWarning = errorMsg;
        persistedSnapshot = reconcileUncollectedSnapshot(reconciled);
      }
    }

    revalidateTag('doctype-appointment', { expire: 0 });
    revalidatePath('/admin/appointments');
    revalidatePath('/admin/dashboard');

    return {
      success: true as const,
      appointmentId: confirmation.appointmentId,
      patientId: confirmation.patientId,
      queueToken: confirmation.bookingSequenceNumber,
      bookingMode: confirmation.bookingMode,
      sequentialTurnNumber: confirmation.sequentialTurnNumber,
      serviceName: confirmation.serviceName,
      durationMinutes: confirmation.durationMinutes,
      paidAmount: persistedSnapshot ? persistedSnapshot.paidAmount : 0,
      currency:
        confirmation.priceSnapshot?.currency ??
        (confirmation.multiServicePriceSnapshot ? (data.currency ?? 'EGP') : 'EGP'),
      scheduledTime: confirmation.scheduledStartTime,
      financialSnapshot: persistedSnapshot,
      paymentWarning,
      assessmentUrl: confirmation.assessmentUrl,
      assessmentDispatchStatus: confirmation.assessmentDispatchStatus,
    };
  } catch (err: unknown) {
    console.error('[Reception Book Action Error]:', err);
    return {
      success: false as const,
      error: err instanceof Error ? err.message : 'فشل تسجيل الموعد.',
    };
  }
}

/**
 * Server Action: Cancel Appointment from Reception Desk (e.g. Created by Mistake)
 */
export async function receptionCancelAppointmentAction(
  appointmentId: string,
  reason: string = 'حُجز بالخطأ - إلغاء فوري من موظف الاستقبال'
) {
  try {
    const [staff] = await Promise.all([
      requireStaff(),
      requirePermission('clinical:appointments:cancel'),
    ]);

    await cancelAppointment({
      appointmentId,
      reason,
      actorEmail: staff.email,
      actorRole: staff.staffRole || 'admin',
    });

    revalidatePath('/admin/appointments');
    revalidatePath('/admin/queue');
    revalidatePath('/admin/dashboard');

    return { success: true as const };
  } catch (err: unknown) {
    if (typeof err === 'object' && err !== null && 'digest' in err && String((err as { digest?: unknown }).digest).startsWith('NEXT_REDIRECT')) {
      throw err;
    }
    console.error('[Reception Cancel Action Error]:', err);
    return {
      success: false as const,
      error: err instanceof Error ? err.message : 'فشل إلغاء الموعد.',
    };
  }
}

/**
 * Server Action: Permanently Delete a Clean, Unlinked Appointment from Reception Desk.
 * Enforces `clinical:appointments:delete` RBAC permission and blocks execution during impersonation.
 */
export async function receptionDeleteAppointmentAction(
  appointmentId: string,
  reason?: string
) {
  try {
    const [staff] = await Promise.all([
      requireStaff(),
      requirePermission('clinical:appointments:delete'),
    ]);
    await assertNotImpersonating('حذف موعد');

    await deleteAppointment({
      appointmentId,
      reason,
      actorEmail: staff.email,
      actorRole: staff.staffRole || 'admin',
    });

    revalidatePath('/admin/appointments');
    revalidatePath('/admin/queue');
    revalidatePath('/admin/dashboard');

    return { success: true as const };
  } catch (err: unknown) {
    if (typeof err === 'object' && err !== null && 'digest' in err && String((err as { digest?: unknown }).digest).startsWith('NEXT_REDIRECT')) {
      throw err;
    }
    console.error('[Reception Delete Action Error]:', err);
    return {
      success: false as const,
      error: err instanceof Error ? err.message : 'فشل حذف الموعد نهائياً.',
    };
  }
}

/**
 * Server Action: Reschedule Appointment from Reception Desk
 */
export async function receptionRescheduleAppointmentAction(data: {
  appointmentId: string;
  newDate: string;
  newSlotStartTime: string;
  periodIndex?: number;
  reason?: string;
  patientEmail?: string;
}) {
  try {
    const [staff] = await Promise.all([
      requireStaff(),
      requirePermission('clinical:appointments:reschedule'),
    ]);

    const result = await rescheduleAppointment(
      {
        appointmentId: data.appointmentId,
        newDate: data.newDate,
        newSlotStartTime: data.newSlotStartTime,
        periodIndex: data.periodIndex,
        bookingChannel: 'staff',
        reason: data.reason || 'إعادة جدولة من موظف الاستقبال',
        actorEmail: staff.email,
        actorRole: staff.staffRole || 'admin',
      },
      data.patientEmail || staff.email
    );

    revalidatePath('/admin/appointments');
    revalidatePath('/admin/queue');
    revalidatePath('/admin/dashboard');

    return {
      success: true as const,
      newAppointmentId: result.newAppointmentId,
      bookingSequenceNumber: result.bookingSequenceNumber,
      bookingMode: result.bookingMode,
      sequentialTurnNumber: result.sequentialTurnNumber,
      newDate: result.newDate,
      newSlotStartTime: result.newSlotStartTime,
      durationMinutes: result.durationMinutes,
      serviceName: result.serviceName,
    };
  } catch (err: unknown) {
    if (typeof err === 'object' && err !== null && 'digest' in err && String((err as { digest?: unknown }).digest).startsWith('NEXT_REDIRECT')) {
      throw err;
    }
    console.error('[Reception Reschedule Action Error]:', err);
    return {
      success: false as const,
      error: err instanceof Error ? err.message : 'فشل إعادة جدولة الموعد.',
    };
  }
}

/**
 * Server Action: Create Walk-In (Unregistered) Patient
 * Creates a new patient in ERPNext and returns their resolved PAT-ID.
 */
export async function createWalkInPatientAction(input: CreateWalkInPatientInput) {
  await requireStaff(...STAFF_ROLE_GROUPS.frontdeskOps);

  const validated = CreateWalkInPatientInputSchema.parse(input);

  if (validated.isFamilyMember && !validated.primaryCustomerId) {
    return {
      success: false as const,
      error: 'يرجى تحديد الحساب العائلي الرئيسي.',
    };
  }

  // Build a deterministic email if none provided (phone-based, portal subdomain)
  const cleanPhone = validated.phone.replace(/[^0-9]/g, '');
  const resolvedEmail = validated.email?.trim() || `${cleanPhone}@portal.nutri-shift.com`;

  try {
    const syncResult = await syncMemberWithERPNext({
      email: resolvedEmail,
      name: validated.patientName,
      phone: validated.phone,
      country: validated.country || 'Egypt',
      countryCode: validated.countryCode || 'EG',
      governorate: validated.governorate || undefined,
      city: validated.city || undefined,
      address: validated.address || undefined,
      sex: validated.sex,
      dob: validated.dob,
      custom_primary_goal: validated.primaryGoal ?? undefined,
      customer: validated.isFamilyMember ? (validated.primaryCustomerId || undefined) : undefined,
      custom_family_role: validated.isFamilyMember ? validated.familyRole : undefined,
      custom_primary_patient: validated.isFamilyMember ? (validated.primaryPatientId || undefined) : undefined,
      custom_insurance_company: validated.insuranceCompany,
      custom_insurance_policy_no: validated.insurancePolicyNo,
      custom_insurance_code: validated.insuranceCode,
      custom_insurance_plan: validated.insurancePlan,
      custom_insurance_expiry: validated.insuranceExpiry,
      custom_job_company: validated.jobCompany,
      custom_referral_source: validated.referralSource,
    });

    const patientId = syncResult.patient?.name;
    if (!patientId) {
      throw new Error('Failed to register patient in ERPNext.');
    }

    revalidateTag(PATIENT_CACHE_TAGS.list, { expire: 0 });
    revalidateTag(PATIENT_CACHE_TAGS.count, { expire: 0 });

    return {
      success: true as const,
      patientId,
      patientName: syncResult.patient?.patient_name || validated.patientName,
      email: resolvedEmail,
      phone: validated.phone,
      sex: validated.sex,
      dob: validated.dob,
      primaryGoal: validated.primaryGoal ?? null,
    };
  } catch (err: unknown) {
    console.error('[Create Walk-In Patient Error]:', err);
    return {
      success: false as const,
      error: err instanceof Error ? err.message : 'فشل تسجيل المريض.',
    };
  }
}

/**
 * Server Action: Retrieve system-supported insurance payors and plans
 */
export async function getInsurancePayorsAction() {
  await requireStaff(...STAFF_ROLE_GROUPS.frontdeskOps);
  const { SYSTEM_INSURANCE_PAYORS } = await import('@/lib/insurance/system-insurances');
  return {
    success: true as const,
    payors: SYSTEM_INSURANCE_PAYORS,
  };
}


/**
 * Server Action: 1-Click Check-in or Appointment Status Update
 */
export async function updateAppointmentStatusAction(
  appointmentId: string,
  newStatus: 'Checked In' | 'In Examination' | 'Closed' | 'Cancelled' | 'No-Show' | 'Scheduled',
  positionInQueue?: number,
  currentStatus?: string,
  clinicalStatus?: string
): Promise<UpdateAppointmentStatusResult> {
  const staff = await requireStaff(...STAFF_ROLE_GROUPS.clinicalTeam);

  if (!appointmentId || typeof appointmentId !== 'string' || !appointmentId.trim()) {
    return { success: false, error: 'معرّف الموعد مطلوب وغير صحيح.' };
  }

  const validStatuses = ['Checked In', 'In Examination', 'Closed', 'Cancelled', 'No-Show', 'Scheduled'];
  if (!validStatuses.includes(newStatus)) {
    return { success: false, error: `حالة الموعد غير صالحة: ${newStatus}` };
  }

  try {
    let fromStatus = currentStatus;
    if (!fromStatus) {
      const doc = await erpnext.get<AppointmentDoc>(
        `/api/resource/Patient Appointment/${encodeURIComponent(appointmentId)}`,
        AppointmentDocSchema,
        { revalidate: 0 }
      );
      if (doc.status === 'Checked In' && doc.custom_clinical_status === 'In Examination') {
        fromStatus = 'In Examination';
      } else if (doc.status === 'No Show') {
        fromStatus = 'No-Show';
      } else {
        fromStatus = doc.status || 'Scheduled';
      }
    }

    const validation = validateAppointmentTransition(fromStatus, newStatus);
    if (!validation.allowed) {
      return {
        success: false,
        error: validation.errorReason || `لا يمكن تغيير الحالة من ${fromStatus} إلى ${newStatus}.`,
      };
    }

    const { tenantId } = await resolveAuthorizedTenantId();
    const { updatedFields } = await updateAppointmentStatus(appointmentId, newStatus, {
      email: staff.email,
      role: staff.staffRole,
    }, positionInQueue, clinicalStatus, { tenantId, fromStatus });

    revalidatePath('/admin/appointments');
    revalidatePath('/admin/queue');
    revalidatePath('/admin/dashboard');

    return { success: true, updatedFields };
  } catch (err: unknown) {
    console.error('[Status Update Action Error]:', err);
    let message = 'فشل تحديث حالة الموعد في النظام.';
    if (err instanceof Error) {
      if (err.message.includes('1292') || err.message.includes('Incorrect datetime value')) {
        message = 'خطأ في تنسيق تاريخ ووقت الحضور أثناء المزامنة مع ERPNext.';
      } else if (err.message.includes('Value In Examination is not in options') || err.message.includes('ValidationError')) {
        message = 'خطأ في توافق حالة الموعد مع نظام ERPNext الطبي.';
      } else if (err.message.includes('ECONNREFUSED') || err.message.includes('ETIMEDOUT') || err.message.includes('fetch failed')) {
        message = 'تعذر الاتصال بخادم ERPNext، يرجى التحقق من اتصال الشبكة.';
      } else {
        message = err.message;
      }
    }
    return {
      success: false,
      error: message,
    };
  }
}

/**
 * Server Action: Update Appointment Confirmation Status (Reception / Admin)
 */
export async function updateConfirmationStatusAction(
  appointmentId: string,
  newStatus: ConfirmationStatus
): Promise<{ success: true } | { success: false; error: string }> {
  if (!appointmentId || !appointmentId.trim()) {
    return { success: false, error: 'معرف الموعد مطلوب' };
  }

  if (!CONFIRMATION_STATUSES.includes(newStatus)) {
    return { success: false, error: 'حالة التأكيد غير صالحة' };
  }

  const staff = await requireStaff(...STAFF_ROLE_GROUPS.frontdeskOps);

  try {
    await erpnext.put(
      `/api/resource/Patient Appointment/${encodeURIComponent(appointmentId)}`,
      z.any(),
      {
        custom_confirmation_status: newStatus,
      }
    );

    revalidateTag('doctype-appointment', { expire: 0 });
    revalidatePath('/admin/appointments');
    revalidatePath('/admin/queue');
    revalidatePath('/admin/dashboard');

    await logAudit({
      actor: staff.email,
      actorRole: staff.staffRole || 'receptionist',
      action: 'appointment.confirmation_updated',
      targetType: 'Patient Appointment',
      targetId: appointmentId,
      metadata: { newStatus },
    });

    return { success: true };
  } catch (err: unknown) {
    console.error('[Confirmation Status Action Error]:', err);
    return {
      success: false,
      error: err instanceof Error ? err.message : 'فشل تحديث حالة تأكيد الموعد.',
    };
  }
}

/**
 * Server Action: Filter & Query Appointments List
 */
export async function getAppointmentsListAction(filters?: AppointmentFilters): Promise<{
  success: boolean;
  appointments: TodayAppointmentItem[];
  error?: string;
}> {
  await requireStaff(...STAFF_ROLE_GROUPS.clinicalTeam);

  try {
    const appointments = await getAppointmentsList(filters);
    return { success: true, appointments };
  } catch (err: unknown) {
    const rawError = err instanceof Error ? err.message : String(err);
    console.error('[Get Appointments List Action Error]:', {
      error: rawError,
      stack: err instanceof Error ? err.stack : undefined,
      filters,
    });

    let userFacingMessage = 'فشل تحميل قائمة المواعيد من الخادم.';
    if (rawError.includes('OperationalError') || rawError.includes('MySQLdb') || rawError.includes('1292')) {
      userFacingMessage = 'خطأ في استعلام قاعدة بيانات العيادة (ERPNext MariaDB). يرجى مراجعة الدعم الفني.';
    } else if (rawError.includes('ECONNREFUSED') || rawError.includes('fetch failed')) {
      userFacingMessage = 'تعذر الاتصال بخادم ERPNext. تأكد من عمل الخادم وشبكة الاتصال.';
    }

    return {
      success: false,
      appointments: [],
      error: userFacingMessage,
    };
  }
}

/**
 * Server Action: Update Pre-configured Clinic Defaults (JSON config in ERPNext)
 */
export async function updateClinicDefaultsAction(updated: Partial<ClinicDefaults>) {
  const staff = await requireStaff(...STAFF_ROLE_GROUPS.clinicManagement);

  try {
    const saved = await updateClinicDefaults(updated, {
      email: staff.email,
      role: staff.staffRole,
    });

    revalidatePath('/admin/settings');
    revalidatePath('/admin/appointments');
    revalidatePath('/admin/dashboard');

    return { success: true, defaults: saved };
  } catch (err: unknown) {
    console.error('[Update Clinic Defaults Action Error]:', err);
    return {
      success: false,
      error: err instanceof Error ? err.message : 'فشل حفظ إعدادات العيادة في ERPNext.',
    };
  }
}

/**
 * Server Action: Update Clinic Profile & Facility Identity
 */
export async function updateClinicProfileAction(
  profile: Partial<ClinicProfile>
) {
  const staff = await requireStaff(...STAFF_ROLE_GROUPS.clinicManagement);

  try {
    const current = await getClinicDefaults();
    const updatePayload: Partial<ClinicDefaults> = {
      clinicProfile: {
        ...current.clinicProfile,
        ...profile,
      },
    };

    const saved = await updateClinicDefaults(updatePayload, {
      email: staff.email,
      role: staff.staffRole,
    });

    revalidatePath('/admin/settings');
    revalidatePath('/admin/settings/general');

    return { success: true, profile: saved.clinicProfile };
  } catch (err: unknown) {
    console.error('[Update Clinic Profile Action Error]:', err);
    return {
      success: false,
      error: err instanceof Error ? err.message : 'فشل حفظ الملف التعريفي للعيادة.',
    };
  }
}

export type BookingPoliciesUpdateInput = Partial<
  Omit<BookingPolicies, 'leadTimeMinutesByChannel'>
> & {
  leadTimeMinutesByChannel?: Partial<BookingLeadTimeByChannel>;
};

function mergeBookingPolicies(
  current: BookingPolicies,
  updates: BookingPoliciesUpdateInput
): BookingPolicies {
  return BookingPoliciesSchema.parse({
    ...current,
    ...updates,
    leadTimeMinutesByChannel: {
      ...current.leadTimeMinutesByChannel,
      ...(updates.leadTimeMinutesByChannel ?? {}),
    },
  });
}

/**
 * Server Action: Update Booking & Appointment Policies
 */
export async function updateBookingPoliciesAction(
  policies: BookingPoliciesUpdateInput
): Promise<{ success: true; policies: BookingPolicies } | { success: false; error: string }> {
  const staff = await requireStaff(...STAFF_ROLE_GROUPS.clinicManagement);

  try {
    const current = await getClinicDefaults();
    const validatedPolicies = mergeBookingPolicies(current.bookingPolicies, policies);
    const updatePayload: Partial<ClinicDefaults> = {
      bookingPolicies: validatedPolicies,
      defaultAppointmentDurationMinutes: validatedPolicies.defaultDurationMinutes,
      slotIntervalMinutes: validatedPolicies.slotIntervalMinutes,
    };

    const saved = await updateClinicDefaults(updatePayload, {
      email: staff.email,
      role: staff.staffRole,
    });

    revalidatePath('/admin/settings/booking-policies');
    revalidatePath('/admin/appointments');
    revalidatePath('/appointments');
    revalidatePath('/book');

    return { success: true, policies: saved.bookingPolicies };
  } catch (err: unknown) {
    console.error('[Update Booking Policies Action Error]:', err);
    return {
      success: false,
      error: err instanceof Error ? err.message : 'فشل حفظ سياسات الحجز.',
    };
  }
}

/**
 * Server Action: Update Dynamic Manual Payment Channels in ClinicDefaults
 */
export async function updateManualPaymentSettingsAction(rawSettings: unknown) {
  const staff = await requireStaff(...STAFF_ROLE_GROUPS.clinicManagement);
  const parseResult = ManualPaymentSettingsSchema.safeParse(rawSettings);
  if (!parseResult.success) {
    return {
      success: false,
      error: parseResult.error.message,
    };
  }

  try {
    const saved = await updateClinicDefaults(
      { manualPaymentSettings: parseResult.data },
      { email: staff.email, role: staff.staffRole }
    );

    revalidatePath('/admin/settings/booking-policies');
    revalidatePath('/book');

    return { success: true, settings: saved.manualPaymentSettings };
  } catch (err: unknown) {
    console.error('[Update Manual Payment Settings Action Error]:', err);
    return {
      success: false,
      error: err instanceof Error ? err.message : 'فشل حفظ إعدادات قنوات التحويل اليدوي.',
    };
  }
}

/**
 * Server Action: Update Currency Settings & FX Rates
 */
export async function updateCurrencySettingsAction(currencySettings: Partial<CurrencySettings>) {
  const staff = await requireStaff(...STAFF_ROLE_GROUPS.clinicManagement);

  try {
    const current = await getClinicDefaults();
    const updatePayload: Partial<ClinicDefaults> = {
      currencySettings: {
        ...current.currencySettings,
        ...currencySettings,
      },
    };
    if (currencySettings.fxRates?.USD) {
      updatePayload.fxRateEgpToUsd = currencySettings.fxRates.USD;
    }

    const saved = await updateClinicDefaults(updatePayload, {
      email: staff.email,
      role: staff.staffRole,
    });

    revalidatePath('/admin/settings/currencies');
    revalidatePath('/admin/financial');

    return { success: true, currencySettings: saved.currencySettings };
  } catch (err: unknown) {
    console.error('[Update Currency Settings Action Error]:', err);
    return {
      success: false,
      error: err instanceof Error ? err.message : 'فشل حفظ إعدادات العملات وأسعار الصرف.',
    };
  }
}

/**
 * Server Action: Update Queue Telemetry & TV Announcements
 */
export async function updateQueueDisplayAction(
  timing: Partial<QueueTimingSettings>,
  display: Partial<PublicQueueDisplaySettings>
) {
  const staff = await requireStaff(...STAFF_ROLE_GROUPS.clinicManagement);

  try {
    const current = await getClinicDefaults();
    const saved = await updateClinicDefaults(
      {
        queueTimingSettings: {
          ...current.queueTimingSettings,
          ...timing,
        },
        publicQueueDisplaySettings: {
          ...current.publicQueueDisplaySettings,
          ...display,
        },
      },
      {
        email: staff.email,
        role: staff.staffRole,
      }
    );

    revalidatePath('/admin/settings/queue-display');
    revalidatePath('/admin/queue');
    revalidatePath('/display/queue');

    return {
      success: true,
      timing: saved.queueTimingSettings,
      display: saved.publicQueueDisplaySettings,
    };
  } catch (err: unknown) {
    console.error('[Update Queue Display Action Error]:', err);
    return {
      success: false,
      error: err instanceof Error ? err.message : 'فشل حفظ إعدادات صالة الانتظار والشاشة.',
    };
  }
}

/**
 * Server Action: Re-sync Configuration from ERPNext Note & Purge Redis
 */
export async function resyncClinicConfigAction() {
  await requireStaff(...STAFF_ROLE_GROUPS.clinicManagement);

  try {
    const { redis } = await import('@/lib/redis/client');
    await redis.del('clinic:defaults');
    await redis.del('clinic:catalog-config');
    const fresh = await getClinicDefaults();

    revalidatePath('/admin/settings');
    revalidatePath('/admin/settings/system');

    return { success: true, defaults: fresh };
  } catch (err: unknown) {
    console.error('[Resync Clinic Config Action Error]:', err);
    return {
      success: false,
      error: err instanceof Error ? err.message : 'فشل إعادة مزامنة التكوين من ERPNext.',
    };
  }
}

/**
 * Server Action: Get Integrations & Gateway Health
 */
export async function getIntegrationsHealthAction() {
  await requireStaff(...STAFF_ROLE_GROUPS.clinicManagement);

  try {
    const healthResults = [];

    // 1. ERPNext Health
    const erpStart = Date.now();
    let erpStatus: 'healthy' | 'unhealthy' = 'unhealthy';
    let erpLatency = 0;
    try {
      await erpnext.get('/api/method/frappe.auth.get_logged_user', z.any());
      erpStatus = 'healthy';
      erpLatency = Date.now() - erpStart;
    } catch {
      erpLatency = Date.now() - erpStart;
    }
    healthResults.push({
      serviceId: 'erpnext',
      name: 'نظام ERPNext Healthcare v15',
      status: erpStatus,
      latencyMs: erpLatency,
      lastChecked: new Date().toISOString(),
    });

    // 2. Redis Health
    const redisStart = Date.now();
    let redisStatus: 'healthy' | 'unhealthy' = 'unhealthy';
    let redisLatency = 0;
    try {
      const { redis } = await import('@/lib/redis/client');
      const pong = await redis.ping();
      if (pong === 'PONG') redisStatus = 'healthy';
      redisLatency = Date.now() - redisStart;
    } catch {
      redisLatency = Date.now() - redisStart;
    }
    healthResults.push({
      serviceId: 'redis',
      name: 'خادم الذاكرة المؤقتة Redis (Cache & Atomic Locks)',
      status: redisStatus,
      latencyMs: redisLatency,
      lastChecked: new Date().toISOString(),
    });

    return { success: true, services: healthResults };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'فشل فحص حالة الخوادم والتكاملات.',
    };
  }
}

/**
 * Server Action: Search Family Accounts for Primary Account Combobox (US6)
 */
export async function searchFamilyAccountsAction(query: string, limit: number = 8) {
  await requireStaff(...STAFF_ROLE_GROUPS.clinicalTeam);

  try {
    const accounts = await searchFamilyAccounts(query, limit);
    return { success: true as const, accounts };
  } catch (err: unknown) {
    console.error('[Search Family Accounts Action Error]:', err);
    return {
      success: false as const,
      accounts: [],
      error: err instanceof Error ? err.message : 'فشل البحث عن الحسابات العائلية.',
    };
  }
}

/**
 * Server Action: Manual Subscription Tier Override (Admin Only)
 */
export async function overridePatientTierAction(input: TierOverrideInput) {
  const staff = await requireStaff(...STAFF_ROLE_GROUPS.clinicManagement);

  try {
    const result = await overridePatientTier(input, {
      email: staff.email,
      role: staff.staffRole,
    });

    revalidatePath(`/admin/patients/${input.patientId}`);
    revalidatePath('/admin/patients');
    revalidatePath('/admin/dashboard');

    return {
      success: true as const,
      previousTier: result.previousTier,
      newTier: result.newTier,
    };
  } catch (err: unknown) {
    console.error('[Override Tier Action Error]:', err);
    return {
      success: false as const,
      error: err instanceof Error ? err.message : 'فشل تحديث باقة المريض.',
    };
  }
}

/**
 * Server Action: Update Catalog Item Groups & Subscription Package Codes
 */
export async function updateCatalogConfigAction(data: {
  allowedItemGroups: string[];
  excludedItemGroups: string[];
  subscriptionPackageItemCodes: string[];
  excludedItemCodePrefixes?: string[];
}) {
  const staff = await requireStaff(...STAFF_ROLE_GROUPS.clinicManagement);
  const defaults = await getClinicDefaults();
  await updateClinicDefaults(
    {
      catalogConfig: {
        ...defaults.catalogConfig,
        allowedItemGroups: data.allowedItemGroups,
        excludedItemGroups: data.excludedItemGroups,
        subscriptionPackageItemCodes: data.subscriptionPackageItemCodes,
        excludedItemCodePrefixes: data.excludedItemCodePrefixes ?? defaults.catalogConfig.excludedItemCodePrefixes,
      },
    },
    { email: staff.email, role: staff.staffRole || 'admin' }
  );
  revalidatePath('/admin/settings');
  revalidatePath('/admin/appointments');
}

/**
 * Server Action: Update Practitioner -> Service Mapping
 */
export async function updatePractitionerServicesAction(data: Record<string, string[]>) {
  const staff = await requireStaff(...STAFF_ROLE_GROUPS.clinicManagement);
  await updateClinicDefaults(
    {
      practitionerServices: data,
    },
    { email: staff.email, role: staff.staffRole || 'admin' }
  );
  revalidatePath('/admin/settings');
  revalidatePath('/admin/appointments');
}

/**
 * Server Action: Update Practitioner Pricing & Duration Overrides
 */
export async function updatePractitionerPricingAction(
  data: Record<string, Record<string, { rateEgp?: number; durationMinutes?: number }>>
) {
  const staff = await requireStaff(...STAFF_ROLE_GROUPS.clinicManagement);
  await updateClinicDefaults(
    {
      practitionerPricing: data,
    },
    { email: staff.email, role: staff.staffRole || 'admin' }
  );
  revalidatePath('/admin/settings');
  revalidatePath('/admin/appointments');
}

// ============================================================================
// FINANCIAL & CASHIER DESK SERVER ACTIONS
// ============================================================================

/**
 * Server Action: Get Financial Overview Metrics (Revenue, Collections, Outstandings)
 */
export async function getFinancialOverviewAction(params?: { branch?: string }): Promise<{
  success: boolean;
  metrics: FinancialOverviewMetrics;
  error?: string;
}> {
  await requireStaff(...STAFF_ROLE_GROUPS.financialAccess);
  try {
    const metrics = await getFinancialOverview(params?.branch);
    return { success: true, metrics };
  } catch (err: unknown) {
    console.error('[Financial Action] Error fetching overview:', err);
    return {
      success: false,
      metrics: {
        todayTotalCollected: 0,
        todayCashCollected: 0,
        todayCardCollected: 0,
        todayTransferCollected: 0,
        todayInsuranceCollected: 0,
        totalOutstandingAmount: 0,
        unpaidInvoicesCount: 0,
        monthToDateRevenue: 0,
        totalRefundsIssued: 0,
        currency: 'EGP',
      },
      error: err instanceof Error ? err.message : 'Failed to fetch financial metrics',
    };
  }
}

/**
 * Server Action: Get Filterable Sales Invoices List
 */
export async function getSalesInvoicesListAction(filters?: {
  searchQuery?: string;
  status?: string;
  startDate?: string;
  endDate?: string;
  limit?: number;
}): Promise<{
  success: boolean;
  invoices: SalesInvoiceRecord[];
  error?: string;
}> {
  await requireStaff(...STAFF_ROLE_GROUPS.financialAccess);
  try {
    const invoices = await getSalesInvoicesList(filters);
    return { success: true, invoices };
  } catch (err: unknown) {
    console.error('[Financial Action] Error fetching invoices list:', err);
    return {
      success: false,
      invoices: [],
      error: err instanceof Error ? err.message : 'Failed to fetch invoices',
    };
  }
}

/**
 * Server Action: Record Front-Desk Payment in ERPNext (Payment Entry docstatus=1)
 */
export async function recordClinicPaymentAction(input: RecordPaymentInput): Promise<{
  success: boolean;
  paymentEntryId?: string;
  receiptData?: ReceiptData;
  error?: string;
}> {
  const staff = await requireStaff(...STAFF_ROLE_GROUPS.financialAccess);
  const parsed = RecordPaymentInputSchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || 'بيانات السداد غير صحيحة',
    };
  }

  const { invoiceId, customerId, patientId, patientName, amount, modeOfPayment, referenceNo, idempotencyKey, notes } =
    parsed.data;

  // Idempotency check with Redis lock
  const isNew = await acquireIdempotencyLock(`payment:${idempotencyKey}`);
  if (!isNew) {
    return {
      success: false,
      error: 'تم تسجيل هذه المعاملة مسبقاً (معاملة مكررة).',
    };
  }

  try {
    const clinicToday = getClinicToday();
    const resolvedReferenceNo = referenceNo || `PORTAL-RCPT-${Date.now().toString().slice(-6)}`;
    const payload: Record<string, unknown> = {
      doctype: 'Payment Entry',
      payment_type: 'Receive',
      party_type: 'Customer',
      party: customerId,
      paid_amount: amount,
      received_amount: amount,
      mode_of_payment: modeOfPayment,
      set_posting_time: 1,
      posting_date: clinicToday,
      reference_no: resolvedReferenceNo,
      reference_date: clinicToday,
      docstatus: 1, // Directly submitted into accounting ledger
      remarks: `Desk Payment recorded by ${staff.name || staff.email}. ${notes || ''}`.trim(),
    };

    if (invoiceId) {
      payload.references = [
        {
          reference_doctype: 'Sales Invoice',
          reference_name: invoiceId,
          allocated_amount: amount,
        },
      ];
    }

    const erpResult = await erpnext.post<{ name: string }>(
      '/api/resource/Payment Entry',
      z.object({ name: z.string() }),
      payload,
      {
        apiKey: process.env.ERPNEXT_ADMIN_API_KEY,
        apiSecret: process.env.ERPNEXT_ADMIN_API_SECRET,
      }
    );

    // Revalidate caches
    revalidateTag('doctype-payment_entry', { expire: 0 });
    revalidateTag('doctype-sales_invoice', { expire: 0 });
    revalidatePath('/admin/financial');

    // Compile thermal receipt
    const receiptData = compileReceiptData({
      receiptNumber: erpResult.name || resolvedReferenceNo,
      invoiceCode: invoiceId || undefined,
      patientName: patientName || customerId,
      patientCode: patientId || customerId,
      serviceDescription: invoiceId ? `سداد فاتورة ${invoiceId}` : 'سداد خدمات عيادة نيوتري شيفت',
      amount,
      currency: 'EGP',
      paymentMethod:
        modeOfPayment === 'Cash'
          ? 'نقداً'
          : modeOfPayment === 'Credit Card'
          ? 'بطاقة بنكية / فيزا'
          : modeOfPayment === 'Bank Transfer'
          ? 'تحويل بنكي / إنستاباي'
          : 'تأمين طبي',
      referenceNo: resolvedReferenceNo,
      cashierName: staff.name || staff.email,
    });

    await logAudit({
      actor: staff.email,
      actorRole: staff.staffRole || 'receptionist',
      action: 'financial.payment_collected',
      targetType: 'PaymentEntry',
      targetId: erpResult.name,
      metadata: {
        invoiceId,
        customerId,
        amount,
        modeOfPayment,
        paymentEntryName: erpResult.name,
      },
    });

    return {
      success: true,
      paymentEntryId: erpResult.name,
      receiptData,
    };
  } catch (err: unknown) {
    console.error('[Financial Action] Failed to record payment in ERPNext:', err);
    return {
      success: false,
      error:
        err instanceof Error
          ? err.message
          : 'فشل في حفظ قيد السداد في ERPNext. يرجى المحاولة مرة أخرى.',
    };
  }
}

/**
 * Server Action: Get Daily Shift Drawer Summary
 */
export async function getDailyShiftSummaryAction(params?: {
  date?: string;
  branch?: string;
}): Promise<{
  success: boolean;
  summary: ShiftCloseoutSummary;
  error?: string;
}> {
  await requireStaff(...STAFF_ROLE_GROUPS.financialAccess);
  try {
    const summary = await getDailyShiftSummary(params?.date, params?.branch);
    return { success: true, summary };
  } catch (err: unknown) {
    console.error('[Financial Action] Error fetching shift summary:', err);
    return {
      success: false,
      summary: {
        date: params?.date || '',
        branchName: params?.branch || 'الفرع الرئيسي',
        shiftPeriod: 'full-day',
        expectedCash: 0,
        expectedCard: 0,
        expectedTransfer: 0,
        expectedInsurance: 0,
        totalCollected: 0,
        refundsTotal: 0,
        netTotal: 0,
        transactionCount: 0,
        transactions: [],
        isClosed: false,
      },
      error: err instanceof Error ? err.message : 'Failed to fetch shift summary',
    };
  }
}

/**
 * Server Action: Close & Reconcile Daily Cashier Shift
 */
export async function closeDailyShiftAction(input: {
  date: string;
  branch: string;
  shiftPeriod: 'morning' | 'evening' | 'full-day';
  actualCountedCash: number;
  notes?: string;
}): Promise<{
  success: boolean;
  discrepancy: number;
  summary?: ShiftCloseoutSummary;
  error?: string;
}> {
  const staff = await requireStaff(...STAFF_ROLE_GROUPS.financialAccess);
  try {
    const result = await saveDailyShiftCloseout({
      date: input.date,
      branchName: input.branch,
      shiftPeriod: input.shiftPeriod,
      actualCountedCash: input.actualCountedCash,
      notes: input.notes,
      closedBy: staff.name || staff.email,
    });
    revalidatePath('/admin/financial');
    return {
      success: true,
      discrepancy: result.discrepancy,
      summary: result.summary,
    };
  } catch (err: unknown) {
    console.error('[Financial Action] Error closing daily shift:', err);
    return {
      success: false,
      discrepancy: 0,
      error: err instanceof Error ? err.message : 'فشل في إغلاق الوردية وحفظ التقرير.',
    };
  }
}

/**
 * Server Action: Issue ERPNext Credit Note / Return Invoice (Admin strictly required)
 */
export async function issueInvoiceRefundAction(input: {
  invoiceId: string;
  amount: number;
  reason: string;
  idempotencyKey: string;
}): Promise<{
  success: boolean;
  creditNoteId?: string;
  refundAmount?: number;
  currency?: string;
  error?: string;
}> {
  const staff = await requireStaff(...STAFF_ROLE_GROUPS.financialAudit); // Refund Execution!
  try {
    const result = await issueRefund({
      invoiceId: input.invoiceId,
      amount: input.amount,
      reason: input.reason,
      idempotencyKey: input.idempotencyKey,
      requestedBy: staff.name || staff.email,
    });

    await logAudit({
      actor: staff.email,
      actorRole: staff.staffRole || 'admin',
      action: 'financial.refund_issued',
      targetType: 'SalesInvoice',
      targetId: input.invoiceId,
      metadata: {
        invoiceId: input.invoiceId,
        amount: input.amount,
        reason: input.reason,
        creditNoteId: result.creditNoteId,
      },
    });

    revalidateTag('doctype-sales_invoice', { expire: 0 });
    revalidatePath('/admin/financial');

    return {
      success: true,
      creditNoteId: result.creditNoteId,
      refundAmount: result.refundAmount,
      currency: result.currency,
    };
  } catch (err: unknown) {
    console.error('[Financial Action] Error issuing credit note / refund:', err);
    return {
      success: false,
      error: err instanceof Error ? err.message : 'فشل في إصدار الإشعار الدائن في ERPNext.',
    };
  }
}

const PaymentAppointmentDocSchema = z
  .object({
    custom_fee_gross: z.number().optional().nullable(),
    custom_discount_amount: z.number().optional().nullable(),
    custom_net_amount: z.number().optional().nullable(),
    custom_price_snapshot: z.string().optional().nullable(),
    ref_sales_invoice: z.string().optional().nullable(),
    billing_item: z.string().optional().nullable(),
    paid_amount: z.number().optional().nullable(),
  })
  .passthrough();

type PaymentAppointmentDoc = z.infer<typeof PaymentAppointmentDocSchema>;

/**
 * Server Action: Collect Payment for a specific Appointment
 * Used by AppointmentsDirectory and PatientQuickCardModal
 */
export async function collectAppointmentPaymentAction(
  rawInput: CollectAppointmentPaymentInput
): Promise<{
  success: boolean;
  receipt?: AppointmentFinancialSnapshot;
  salesInvoiceName?: string;
  paymentEntryId?: string;
  error?: string;
}> {
  const staff = await requireStaff(...STAFF_ROLE_GROUPS.financialAccess);

  const parsedInput = CollectAppointmentPaymentSchema.safeParse(rawInput);
  if (!parsedInput.success) {
    return {
      success: false,
      error: parsedInput.error.issues[0]?.message || 'بيانات عملية التحصيل غير صحيحة.',
    };
  }
  const input = parsedInput.data;

  // Idempotency lock via Redis
  const lockKey = `payment:appointment:${input.appointmentId}:${Math.round(input.amount * 100)}:${input.paymentMode}`;
  const isNew = await acquireIdempotencyLock(lockKey, 15);
  if (!isNew) {
    return {
      success: false,
      error: 'جاري معالجة عملية سداد أخرى لهذا الموعد. يرجى الانتظار.',
    };
  }

  try {
    // 1. Fetch current appointment details from ERPNext (fail loud if unreachable)
    let apptDoc: PaymentAppointmentDoc;
    try {
      apptDoc = await erpnext.get<PaymentAppointmentDoc>(
        `/api/resource/Patient Appointment/${encodeURIComponent(input.appointmentId)}`,
        PaymentAppointmentDocSchema,
        { revalidate: 0 }
      );
    } catch (fetchErr) {
      assertAppointmentSchemaError(fetchErr);
      throw new Error(
        `[collectAppointmentPaymentAction] Failed to fetch appointment ${input.appointmentId}: ${
          fetchErr instanceof Error ? fetchErr.message : String(fetchErr)
        }`
      );
    }

    // 2. Resolve customer ID & active dynamic accounting profile
    const companyProfile = await companyAccountingGateway.getActiveCompanyProfile();
    let customerId = input.patientId;
    try {
      const profile = await getPatientProfile(input.patientId);
      if (profile?.customer) {
        customerId = profile.customer;
      }
    } catch {
      // fallback to input.patientId
    }

    const today = getClinicToday();
    const grossFee = Number(apptDoc.custom_fee_gross ?? input.amount);
    const discountAmount = Number(apptDoc.custom_discount_amount ?? 0);
    const netFee = Number(apptDoc.custom_net_amount ?? (grossFee - discountAmount));

    // 3. Ensure linked Sales Invoice exists (100% dynamic company, cost center, and accounts)
    let salesInvoiceName = apptDoc.ref_sales_invoice;
    let invoiceTotalAmount = netFee;
    if (!salesInvoiceName) {
      const billingItem = apptDoc.billing_item;
      if (!billingItem) {
        throw new Error(
          `[Sales Invoice] Cannot generate invoice for appointment ${input.appointmentId}: missing billing_item master code.`
        );
      }
      if (netFee <= 0 && input.amount <= 0) {
        throw new Error(
          `[Sales Invoice] Invalid payable amount for appointment ${input.appointmentId}: netFee is 0 or negative.`
        );
      }
      const incomeAccount = companyAccountingGateway.resolveIncomeAccount(
        billingItem,
        companyProfile
      );
      const parsedSnapshot = (() => {
        if (!apptDoc?.custom_price_snapshot) return null;
        try {
          return MultiServicePriceSnapshotSchema.parse(JSON.parse(apptDoc.custom_price_snapshot));
        } catch {
          return null;
        }
      })();

      const invoiceItems =
        parsedSnapshot && parsedSnapshot.lines.length > 0
          ? parsedSnapshot.lines.map((line) => {
              const lineIncomeAccount = companyAccountingGateway.resolveIncomeAccount(
                line.service_id,
                companyProfile
              );
              const lineGross = line.base_unit_rate_egp ?? line.unit_rate_egp;
              const linePromoDiscount = line.promo_discount_amount_egp ?? 0;
              return {
                item_code: line.service_id,
                item_name: line.service_name || line.service_id,
                income_account: lineIncomeAccount,
                cost_center: companyProfile.defaultCostCenter,
                qty: line.quantity,
                price_list_rate: lineGross,
                discount_amount: linePromoDiscount,
                rate: line.unit_rate_egp,
                amount: line.unit_rate_egp * line.quantity,
              };
            })
          : [
              {
                item_code: billingItem,
                item_name: billingItem,
                income_account: incomeAccount,
                cost_center: companyProfile.defaultCostCenter,
                qty: 1,
                price_list_rate: grossFee,
                discount_amount: discountAmount,
                rate: netFee,
                amount: netFee,
              },
            ];

      const manualInvoiceDiscount =
        parsedSnapshot && parsedSnapshot.lines.length > 0
          ? Math.max(0, parsedSnapshot.manual_discount_amount_egp ?? 0)
          : 0;

      const invoicePayload: Record<string, unknown> = {
        company: companyProfile.companyName,
        cost_center: companyProfile.defaultCostCenter,
        customer: customerId,
        patient: input.patientId,
        set_posting_time: 1,
        posting_date: today,
        due_date: today,
        currency: companyProfile.defaultCurrency,
        // Prevent ERPNext from re-applying Pricing Rules on top of the locked booking snapshot
        ignore_pricing_rule: 1,
        items: invoiceItems,
        docstatus: 1,
      };

      if (manualInvoiceDiscount > 0) {
        invoicePayload.apply_discount_on = 'Grand Total';
        invoicePayload.discount_amount = manualInvoiceDiscount;
      }

      const invRes = await erpnext.post<{
        name: string;
        grand_total?: number | null;
        rounded_total?: number | null;
        outstanding_amount?: number | null;
      }>(
        '/api/resource/Sales Invoice',
        z.object({
          name: z.string(),
          grand_total: z.number().optional().nullable(),
          rounded_total: z.number().optional().nullable(),
          outstanding_amount: z.number().optional().nullable(),
        }),
        invoicePayload
      );
      salesInvoiceName = invRes.name;
      invoiceTotalAmount =
        invRes.outstanding_amount ?? invRes.rounded_total ?? invRes.grand_total ?? netFee;

      if (
        invRes.outstanding_amount !== undefined &&
        invRes.outstanding_amount !== null &&
        input.amount - invRes.outstanding_amount > 0.01
      ) {
        throw new Error(
          `[Payment Entry] Collection amount (${input.amount}) exceeds Sales Invoice ${salesInvoiceName} outstanding balance (${invRes.outstanding_amount}).`
        );
      }

      // Link invoice immediately so a subsequent Payment Entry failure does not orphan it on retry
      await erpnext.put(
        `/api/resource/Patient Appointment/${encodeURIComponent(input.appointmentId)}`,
        z.any(),
        {
          invoiced: 1,
          ref_sales_invoice: salesInvoiceName,
          company: companyProfile.companyName,
        }
      );
    }

    // 4. Create submitted ERPNext Payment Entry (docstatus = 1)
    // Align Mode of Payment and Asset Account so ERPNext never rejects a mode/account mismatch
    const erpModeOfPayment = resolveModeOfPayment(input.paymentMode);
    const paidToAccount = companyAccountingGateway.resolvePaymentAccount(
      erpModeOfPayment,
      companyProfile
    );
    const paymentPayload: Record<string, unknown> = {
      doctype: 'Payment Entry',
      payment_type: 'Receive',
      party_type: 'Customer',
      party: customerId,
      company: companyProfile.companyName,
      cost_center: companyProfile.defaultCostCenter,
      paid_amount: input.amount,
      received_amount: input.amount,
      target_exchange_rate: 1.0,
      source_exchange_rate: 1.0,
      paid_to: paidToAccount,
      paid_to_account_currency: companyProfile.defaultCurrency,
      paid_from_account_currency: companyProfile.defaultCurrency,
      mode_of_payment: erpModeOfPayment,
      set_posting_time: 1,
      posting_date: today,
      reference_no: input.referenceNumber || `RCPT-${Date.now().toString().slice(-6)}`,
      reference_date: today,
      docstatus: 1,
      remarks: `Appointment ${input.appointmentId} collected by ${staff.name || staff.email}. ${input.notes || ''}`.trim(),
    };

    if (salesInvoiceName) {
      paymentPayload.references = [
        {
          reference_doctype: 'Sales Invoice',
          reference_name: salesInvoiceName,
          total_amount: invoiceTotalAmount,
          allocated_amount: input.amount,
        },
      ];
    }

    const paymentRes = await erpnext.post<{ name: string }>(
      '/api/resource/Payment Entry',
      z.object({ name: z.string() }),
      paymentPayload
    );

    // 5. Update appointment doc in ERPNext (invoiced = 1, ref_sales_invoice, paid_amount)
    const prevPaid = Number(apptDoc?.paid_amount || 0);
    const newPaid = prevPaid + input.amount;
    let newStatus: FinancialPaymentStatus = 'Paid';

    if (input.paymentMode === 'Insurance') {
      newStatus = newPaid >= netFee ? 'Paid' : 'Insurance';
    } else if (newPaid >= netFee) {
      newStatus = 'Paid';
    } else {
      newStatus = 'Partially Paid';
    }

    const updateFields: Record<string, unknown> = {
      paid_amount: newPaid,
      custom_payment_status: newStatus,
      custom_payment_mode: input.paymentMode,
      invoiced: 1,
      company: companyProfile.companyName,
    };
    if (newStatus === 'Paid') {
      updateFields.custom_confirmation_status = 'Confirmed';
    }
    if (salesInvoiceName) {
      updateFields.ref_sales_invoice = salesInvoiceName;
    }

    await erpnext.put(
      `/api/resource/Patient Appointment/${encodeURIComponent(input.appointmentId)}`,
      z.any(),
      updateFields
    );

    // 6. Audit logging
    await logAudit({
      actor: staff.email,
      actorRole: staff.staffRole || 'receptionist',
      action: 'appointment.payment_collected',
      targetType: 'Patient Appointment',
      targetId: input.appointmentId,
      metadata: {
        amount: input.amount,
        paymentMode: input.paymentMode,
        paymentEntryId: paymentRes.name,
        salesInvoiceName,
        newPaid,
        newStatus,
        ...(input.paymentMode === 'Insurance'
          ? {
              insuranceCompany: input.insuranceCompany,
              insurancePlan: input.insurancePlan,
              insurancePolicyNo: input.insurancePolicyNo,
              copayAmount: input.copayAmount,
            }
          : {}),
      },
    });

    revalidateTag('doctype-appointment', { expire: 0 });
    revalidateTag('doctype-sales_invoice', { expire: 0 });
    revalidatePath('/admin/appointments');
    revalidatePath('/admin/queue');
    revalidatePath('/admin/dashboard');

    const receipt: AppointmentFinancialSnapshot = {
      serviceFeeGross: grossFee,
      discountType: discountAmount > 0 ? 'fixed' : 'none',
      discountValue: discountAmount,
      discountAmount,
      netAmount: netFee,
      paidAmount: newPaid,
      remainingBalance: Math.max(0, netFee - newPaid),
      currency: 'EGP',
      paymentStatus: newStatus,
      paymentMode: input.paymentMode,
      salesInvoiceId: salesInvoiceName,
      paymentEntryId: paymentRes.name,
      referenceNo: input.referenceNumber,
      insuranceCompany: input.insuranceCompany,
      insurancePlan: input.insurancePlan,
      insurancePolicyNo: input.insurancePolicyNo,
      copayAmount: input.copayAmount,
      collectedAt: new Date().toISOString(),
      collectedBy: staff.name || staff.email,
    };

    return {
      success: true,
      receipt,
      salesInvoiceName: salesInvoiceName || undefined,
      paymentEntryId: paymentRes.name,
    };
  } catch (err: unknown) {
    console.error('[collectAppointmentPaymentAction] Payment recording error:', err);
    return {
      success: false,
      error:
        err instanceof Error
          ? err.message
          : 'فشل تسجيل التحصيل في ERPNext. يرجى المحاولة مرة أخرى.',
    };
  }
}

const QuickCardAppointmentDocSchema = DeskAppointmentDocSchema.extend({
  creation: z.string().optional().nullable(),
});
type QuickCardAppointmentDoc = z.infer<typeof QuickCardAppointmentDocSchema>;

function buildQuickCardFinancials(
  appointmentDoc: QuickCardAppointmentDoc,
  overrideRateEgp: number | null | undefined,
  defaultFeeEgp: number | null | undefined,
  insurance: { company?: string; plan?: string; policyNo?: string }
): AppointmentFinancialSnapshot {
  const gross =
    appointmentDoc.custom_fee_gross ?? overrideRateEgp ?? appointmentDoc.paid_amount ?? defaultFeeEgp ?? 0;
  const derivedDiscount =
    appointmentDoc.custom_discount_amount ??
    (appointmentDoc.custom_net_amount !== undefined && appointmentDoc.custom_net_amount !== null
      ? Math.max(0, gross - appointmentDoc.custom_net_amount)
      : 0);
  const discount =
    derivedDiscount === 0 &&
    appointmentDoc.custom_net_amount !== undefined &&
    appointmentDoc.custom_net_amount !== null &&
    appointmentDoc.custom_net_amount < gross
      ? Math.max(0, gross - appointmentDoc.custom_net_amount)
      : derivedDiscount;
  return calculateAppointmentFinancials({
    serviceFeeGross: gross,
    discountType: discount > 0 ? 'fixed' : 'none',
    discountValue: discount,
    paidAmount: appointmentDoc.paid_amount ?? 0,
    paymentMode: appointmentDoc.custom_payment_mode as PaymentMode | undefined,
    salesInvoiceId: appointmentDoc.ref_sales_invoice || undefined,
    insuranceCompany: insurance.company,
    insurancePlan: insurance.plan,
    insurancePolicyNo: insurance.policyNo,
  });
}

function extractQuickCardTimestamps(appointmentDoc: QuickCardAppointmentDoc) {
  return {
    checkInTimestamp: appointmentDoc.custom_check_in_timestamp || undefined,
    bookingCreationDateTime: appointmentDoc.creation || undefined,
    examinationStartTime: appointmentDoc.custom_examination_start_time || undefined,
    examinationEndTime: appointmentDoc.custom_examination_end_time || undefined,
  };
}

async function loadQuickCardAppointmentContext(
  practitionerId: string | null | undefined,
  billingItem: string | null | undefined
) {
  const [customizationsMap, defaults, catalogNameByCode] = await Promise.all([
    getDoctorCustomizationsFromCache().catch(() => ({})),
    getClinicDefaults().catch(() => null),
    loadCatalogNameMap(),
  ]);
  const docCust = practitionerId
    ? resolveDoctorCustomization(customizationsMap, practitionerId, defaults?.activePractitioners)
    : undefined;
  const serviceOverride = billingItem ? docCust?.service_overrides?.[billingItem] : undefined;
  return { defaults, serviceOverride, catalogNameByCode };
}

async function buildQuickCardCurrentAppointment(
  appointmentDoc: QuickCardAppointmentDoc,
  insurance: { company?: string; plan?: string; policyNo?: string }
): Promise<NonNullable<PatientQuickCardData['currentAppointment']>> {
  const { defaults, serviceOverride, catalogNameByCode } = await loadQuickCardAppointmentContext(
    appointmentDoc.practitioner,
    appointmentDoc.billing_item
  );
  const resolved = resolvePersistedAppointmentDuration(appointmentDoc, {
    appointmentId: appointmentDoc.name,
    allowLegacyNullFallback: true,
    fallbackDurationMinutes: defaults?.defaultAppointmentDurationMinutes,
  });
  return {
    id: appointmentDoc.name, date: appointmentDoc.appointment_date || '',
    time: appointmentDoc.appointment_time || '', status: appointmentDoc.status || 'Scheduled',
    queueSequence: appointmentDoc.position_in_queue ?? undefined, ...extractQuickCardTimestamps(appointmentDoc),
    practitionerId: appointmentDoc.practitioner || undefined,
    practitionerName: appointmentDoc.practitioner_name || 'طبيب استشاري',
    serviceName: resolveAppointmentServiceLabel(appointmentDoc, { parsedSnapshot: resolved.parsedSnapshot, catalogNameByCode }),
    durationMinutes: resolved.durationMinutes, notes: appointmentDoc.notes || undefined,
    financial: buildQuickCardFinancials(appointmentDoc, serviceOverride?.custom_rate_egp, defaults?.consultationFees.initialEGP, insurance),
  };
}

/**
 * Server Action: Get Patient Quick Card Data for Queue View
 * Mandatory: Fetches patient profile, appointment, and invoices concurrently via Promise.all
 */
export async function getPatientQuickCardDataAction(input: {
  patientId: string;
  appointmentId?: string;
}): Promise<{
  success: boolean;
  data?: PatientQuickCardData;
  error?: string;
}> {
  await requireStaff(...STAFF_ROLE_GROUPS.clinicalTeam);

  try {
    const { patientId, appointmentId } = input;
    if (!patientId) {
      throw new Error('معرّف المريض مطلوب');
    }

    // Hard requirement: All 3 requests execute concurrently
    const [patientProfile, appointmentDoc, patientInvoices] = await Promise.all([
      getPatientProfile(patientId),
      appointmentId
        ? erpnext.get<QuickCardAppointmentDoc>(
            `/api/resource/Patient Appointment/${encodeURIComponent(appointmentId)}`,
            QuickCardAppointmentDocSchema,
            { revalidate: 0 }
          ).catch((err: unknown) => {
            assertAppointmentSchemaError(err);
            console.warn(`[QuickCard] Appointment fetch error for ${appointmentId}:`, err);
            return null;
          })
        : null,
      getPatientInvoices(patientId).catch(() => []),
    ]);

    if (!patientProfile) {
      throw new Error(`تعذر العثور على ملف المريض: ${patientId}`);
    }

    let age: number | undefined = undefined;
    if (patientProfile.dob) {
      const birthYear = new Date(patientProfile.dob).getFullYear();
      if (!isNaN(birthYear)) {
        age = new Date().getFullYear() - birthYear;
      }
    }

    const currentAppointment = appointmentDoc
      ? await buildQuickCardCurrentAppointment(appointmentDoc, {
          company: patientProfile.custom_insurance_company || undefined,
          plan: patientProfile.custom_insurance_plan || undefined,
          policyNo: patientProfile.custom_insurance_policy_no || undefined,
        })
      : undefined;

    let totalSpendEGP = 0;
    let outstandingBalanceEGP = 0;
    const recentInvoices = (patientInvoices || []).slice(0, 5).map((inv) => {
      const grandTotal = Number(inv.grand_total || 0);
      const outstanding = Number(inv.outstanding_amount || 0);
      totalSpendEGP += grandTotal;
      outstandingBalanceEGP += outstanding;
      return {
        name: inv.name,
        postingDate: inv.posting_date || '',
        grandTotal,
        outstandingAmount: outstanding,
        status: inv.status || 'Draft',
      };
    });

    const cardData: PatientQuickCardData = {
      patientId: patientProfile.name,
      patientName: patientProfile.patient_name || patientProfile.name,
      phone: patientProfile.mobile || undefined,
      email: patientProfile.email || undefined,
      sex: (patientProfile.sex as 'Male' | 'Female' | 'Other') || 'Other',
      dob: patientProfile.dob || undefined,
      age,
      country: patientProfile.country || 'مصر',
      subscriptionTier: patientProfile.custom_subscription_tier || 'free',
      insuranceCompany: patientProfile.custom_insurance_company || undefined,
      insurancePolicyNo: patientProfile.custom_insurance_policy_no || undefined,
      insurancePlan: patientProfile.custom_insurance_plan || undefined,
      currentAppointment,
      lifetimeStats: {
        totalAppointmentsCount: (patientInvoices || []).length,
        totalSpendEGP,
        outstandingBalanceEGP,
        hasOutstandingDebt: outstandingBalanceEGP > 0,
        recentInvoices,
      },
    };

    return {
      success: true,
      data: cardData,
    };
  } catch (err: unknown) {
    console.error('[getPatientQuickCardDataAction] Error:', err);
    return {
      success: false,
      error: err instanceof Error ? err.message : 'تعذر جلب بطاقة المريض.',
    };
  }
}

const VerifyPaymentProofActionInputSchema = z.object({
  appointmentId: z.string().min(1, 'معرف الموعد مطلوب'),
  approvedAmount: z.number().positive().optional(),
  reconciledAmount: z.number().positive().optional(),
  paymentMode: z.string().optional(),
  referenceNo: z.string().optional(),
  notes: z.string().optional(),
});

/**
 * Server Action: Verify & Approve Appointment Advance Payment Proof (Reception Desk)
 */
export async function verifyAppointmentPaymentProofAction(rawInput: unknown): Promise<{
  success: boolean;
  appointmentId?: string;
  confirmationStatus?: 'Confirmed';
  paymentStatus?: 'Paid' | 'Partially Paid';
  salesInvoiceId?: string;
  paymentEntryId?: string;
  message?: string;
  error?: string;
}> {
  const staff = await requireStaff(...STAFF_ROLE_GROUPS.financialAccess);
  const parsed = VerifyPaymentProofActionInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || 'بيانات اعتماد إثبات الدفع غير صالحة.',
    };
  }

  const input = parsed.data;

  try {
    // 1. Fetch existing proof from Redis repo
    const proof = await getAppointmentPaymentProof(input.appointmentId);
    if (!proof) {
      return {
        success: false,
        error: `لم يتم العثور على إثبات تحويل مسجل للموعد: ${input.appointmentId}`,
      };
    }

    if (proof.status === 'verified') {
      return {
        success: true,
        appointmentId: proof.appointmentId,
        confirmationStatus: 'Confirmed',
        paymentStatus: 'Paid',
        message: 'تم اعتماد هذا الإثبات وتأكيد الحجز مسبقاً.',
      };
    }

    const finalAmount = input.approvedAmount ?? input.reconciledAmount ?? proof.amount;

    // 2. Update proof state in Redis
    await updateAppointmentPaymentProofStatus(input.appointmentId, 'verified', {
      reviewedBy: staff.email,
      reconciledAmount: finalAmount,
    });

    // 3. Update appointment in ERPNext (Confirmed & Paid)
    try {
      await erpnext.put(
        `/api/resource/Patient Appointment/${encodeURIComponent(input.appointmentId)}`,
        z.any(),
        {
          custom_confirmation_status: 'Confirmed',
          custom_payment_status: 'Paid',
        }
      );
    } catch (erpErr) {
      console.warn('[verifyAppointmentPaymentProofAction] ERPNext appointment status update skipped:', erpErr);
    }

    // 4. Generate linked ERPNext Sales Invoice and Payment Entry (Cost Center: Physical Clinic Operations - NS, Account: 4115)
    let salesInvoiceId: string | undefined;
    let paymentEntryId: string | undefined;

    try {
      const paymentRes = await collectAppointmentPaymentAction({
        appointmentId: proof.appointmentId,
        patientId: proof.patientId,
        amount: finalAmount,
        paymentMode: 'Bank Transfer',
        referenceNumber: input.referenceNo || proof.transactionRef,
        notes: `اعتماد سداد مسبق عبر ${proof.channelType} (مرجع: ${proof.transactionRef}). معتمد بواسطة: ${staff.email}. ${input.notes || ''}`.trim(),
      });

      if (paymentRes.success) {
        salesInvoiceId = paymentRes.salesInvoiceName;
        paymentEntryId = paymentRes.paymentEntryId;
      }
    } catch (payErr) {
      console.warn('[verifyAppointmentPaymentProofAction] Invoice/Payment Entry generation note:', payErr);
    }

    // 5. Audit Log (T026)
    try {
      await logAudit({
        actor: staff.email,
        actorRole: staff.staffRole || 'receptionist',
        action: 'verify_payment_proof',
        targetType: 'Patient Appointment',
        targetId: input.appointmentId,
        metadata: {
          proofId: proof.proofId,
          amount: finalAmount,
          channelId: proof.channelId,
          salesInvoiceId,
          paymentEntryId,
        },
      });
    } catch (auditErr) {
      console.warn('[verifyAppointmentPaymentProofAction] Audit logging failed:', auditErr);
    }

    revalidatePath('/admin/appointments');
    revalidatePath('/admin/financial');
    revalidatePath('/book');

    return {
      success: true,
      appointmentId: input.appointmentId,
      confirmationStatus: 'Confirmed',
      paymentStatus: 'Paid',
      salesInvoiceId,
      paymentEntryId,
      message: 'تم اعتماد إثبات السداد وتأكيد موعد الحجز بنجاح.',
    };
  } catch (err: unknown) {
    console.error('[verifyAppointmentPaymentProofAction] Error:', err);
    return {
      success: false,
      error: err instanceof Error ? err.message : 'فشل اعتماد إثبات السداد.',
    };
  }
}

/**
 * Server Action: Reject Appointment Advance Payment Proof (Reception Desk)
 */
export async function rejectAppointmentPaymentProofAction(rawInput: unknown): Promise<{
  success: boolean;
  appointmentId?: string;
  status?: 'rejected';
  message?: string;
  error?: string;
}> {
  const staff = await requireStaff(...STAFF_ROLE_GROUPS.financialAccess);
  const parsed = RejectPaymentProofInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || 'بيانات رفض إثبات السداد غير صالحة.',
    };
  }

  const input = parsed.data;

  try {
    const proof = await getAppointmentPaymentProof(input.appointmentId);
    if (!proof) {
      return {
        success: false,
        error: `لم يتم العثور على إثبات تحويل مسجل للموعد: ${input.appointmentId}`,
      };
    }

    await updateAppointmentPaymentProofStatus(input.appointmentId, 'rejected', {
      reviewedBy: staff.email,
      rejectionReason: input.reason,
    });

    // Update appointment in ERPNext to Unpaid
    try {
      await erpnext.put(
        `/api/resource/Patient Appointment/${encodeURIComponent(input.appointmentId)}`,
        z.any(),
        {
          custom_payment_status: 'Unpaid',
        }
      );
    } catch (erpErr) {
      console.warn('[rejectAppointmentPaymentProofAction] ERPNext status reset skipped:', erpErr);
    }

    // Audit Log (T026)
    try {
      await logAudit({
        actor: staff.email,
        actorRole: staff.staffRole || 'receptionist',
        action: 'reject_payment_proof',
        targetType: 'Patient Appointment',
        targetId: input.appointmentId,
        metadata: {
          proofId: proof.proofId,
          reason: input.reason,
        },
      });
    } catch (auditErr) {
      console.warn('[rejectAppointmentPaymentProofAction] Audit logging failed:', auditErr);
    }

    revalidatePath('/admin/appointments');
    revalidatePath('/book');

    return {
      success: true,
      appointmentId: input.appointmentId,
      status: 'rejected',
      message: 'تم رفض إثبات السداد وتحديث حالة الموعد.',
    };
  } catch (err: unknown) {
    console.error('[rejectAppointmentPaymentProofAction] Error:', err);
    return {
      success: false,
      error: err instanceof Error ? err.message : 'فشل رفض إثبات السداد.',
    };
  }
}

/**
 * Server Action: Retrieve all Pending Appointment Payment Proofs
 */
export async function getPendingPaymentProofsAction() {
  await requireStaff(...STAFF_ROLE_GROUPS.financialAccess);
  try {
    const proofs = await getPendingAppointmentPaymentProofs();
    return { success: true, proofs };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'تعذر جلب إثباتات الدفع المعلقة.',
    };
  }
}


