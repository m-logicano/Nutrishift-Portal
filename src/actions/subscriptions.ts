'use server';

import { revalidatePath, revalidateTag } from 'next/cache';
import { auth } from '@/auth';
import { requireStaff } from '@/lib/auth/guards';
import { STAFF_ROLE_GROUPS } from '@/config/permissions';
import { getPatientProfile } from '@/lib/erpnext/services';
import { logAudit } from '@/lib/audit/logger';
import { addClinicDays, getClinicToday } from '@/lib/timezone';
import { SUBSCRIPTION_CONFIG } from '@/config/subscriptions';
import {
  ActivateSubscriptionSchema,
  RejectSubscriptionSchema,
  type PlanTier,
  type SubscriptionTelemetry,
  type ManualPaymentRequest,
} from '@/modules/subscriptions/domain/subscription.types';
import { calculateSubscriptionTelemetry } from '@/modules/subscriptions/domain/subscription-telemetry';
import {
  getManualPaymentRequest,
  getPendingManualPaymentRequests,
  getPatientPendingRequestId,
  updateManualPaymentRequestStatus,
  cachePatientSubscriptionTelemetry,
  getCachedPatientSubscriptionTelemetry,
} from '@/modules/subscriptions/infrastructure/redis-subscription.repo';
import { erpnextSubscriptionGateway } from '@/modules/subscriptions/infrastructure/erpnext-subscription.gateway';

/**
 * Public/Patient Action: Get Subscription Telemetry for Current Patient
 */
export async function getPatientSubscriptionTelemetryAction(
  targetPatientId?: string
): Promise<{
  success: boolean;
  telemetry?: SubscriptionTelemetry;
  error?: string;
}> {
  try {
    const session = await auth();
    const user = session?.user as (Record<string, unknown> & { patientId?: string }) | undefined;
    const patientId = targetPatientId || user?.patientId;

    if (!patientId) {
      return {
        success: false,
        error: 'لم يتم العثور على حساب مريض مرتبط بالجلسة.',
      };
    }

    // 1. Check Redis Cache
    const cached = await getCachedPatientSubscriptionTelemetry(patientId);
    if (cached) {
      return { success: true, telemetry: cached };
    }

    // 2. Resolve Patient & Customer-owned Subscription from ERPNext
    const profile = await getPatientProfile(patientId);
    const customerId = profile?.customer || patientId;
    const customerSubscription =
      await erpnextSubscriptionGateway.getActiveSubscriptionForCustomer(customerId);
    const rawTier = (
      customerSubscription && customerSubscription.tier !== 'free'
        ? customerSubscription.tier
        : profile?.custom_subscription_tier || 'free'
    ) as PlanTier;
    const startDate = customerSubscription?.startDate || null;
    const expiresAt = customerSubscription?.expiresAt || null;

    // 3. Check for pending payment request
    const pendingRequestId = await getPatientPendingRequestId(patientId);

    // 4. Calculate deterministic telemetry
    const telemetry = calculateSubscriptionTelemetry({
      tier: rawTier,
      startDate,
      expiresAt,
      isPendingReview: Boolean(pendingRequestId),
    });

    // 5. Cache result
    await cachePatientSubscriptionTelemetry(patientId, telemetry);

    return { success: true, telemetry };
  } catch (err: unknown) {
    console.error('[getPatientSubscriptionTelemetryAction] Error:', err);
    return {
      success: false,
      error: err instanceof Error ? err.message : 'فشل جلب تفاصيل الاشتراك.',
    };
  }
}

/**
 * Admin Action: Approve and Activate a Manual Payment Subscription (US3)
 */
export async function activateSubscriptionAction(rawPayload: unknown): Promise<{
  success: boolean;
  patientId?: string;
  planTier?: string;
  expiresAt?: string;
  salesInvoiceId?: string;
  paymentEntryId?: string;
  message?: string;
  error?: string;
}> {
  const staff = await requireStaff(...STAFF_ROLE_GROUPS.frontdeskOps);
  const parsed = ActivateSubscriptionSchema.safeParse(rawPayload);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || 'بيانات تفعيل الاشتراك غير صالحة.',
    };
  }

  const input = parsed.data;

  try {
    const request = await getManualPaymentRequest(input.requestId);
    if (!request) {
      return {
        success: false,
        error: `لم يتم العثور على طلب الاشتراك رقم: ${input.requestId}`,
      };
    }

    // 1. Resolve Customer and calculate new expiration date from native Subscription
    const profile = await getPatientProfile(input.patientId);
    const customerId = profile?.customer || input.patientId;
    const existingSubscription =
      await erpnextSubscriptionGateway.getActiveSubscriptionForCustomer(customerId);
    const existingExpiry = existingSubscription?.expiresAt;
    const today = getClinicToday();

    let baseDate = today;
    if (existingExpiry) {
      const expiryDay = existingExpiry.slice(0, 10);
      if (expiryDay > today) {
        baseDate = expiryDay;
      }
    }

    // Duration calculation: 30 days per month (YYYY-MM-DD for ERPNext Subscription Date field)
    const totalDays = input.durationMonths * 30;
    const newExpiresAt = addClinicDays(totalDays, baseDate);

    // 2. Create/extend native ERPNext Subscription linked to Customer & sync Patient tier projection
    await erpnextSubscriptionGateway.activateCustomerSubscription({
      customerId,
      planTier: input.planTier,
      durationMonths: input.durationMonths,
      startDate: today,
      endDate: newExpiresAt,
    });
    await erpnextSubscriptionGateway.syncPatientTierProjection(
      input.patientId,
      input.planTier
    );

    // 3. Record GL Sales Invoice & Payment Entry in ERPNext
    const finRes = await erpnextSubscriptionGateway.recordSubscriptionFinancials({
      patientId: input.patientId,
      patientName: request.patientName || input.patientId,
      planTier: input.planTier,
      amount: input.amountPaid,
      currency: input.currency,
      paymentMode: input.paymentMode,
      referenceNumber: input.referenceNumber || request.transactionRef,
      durationMonths: input.durationMonths,
    });

    // 4. Update request status in Redis
    await updateManualPaymentRequestStatus(input.requestId, 'approved', {
      reviewedBy: staff.email,
      salesInvoiceId: finRes.salesInvoiceId,
      paymentEntryId: finRes.paymentEntryId,
    });

    // 5. Audit Log (T031)
    await logAudit({
      actor: staff.email,
      actorRole: staff.staffRole || 'receptionist',
      action: 'activate_subscription',
      targetType: 'Patient',
      targetId: input.patientId,
      metadata: {
        requestId: input.requestId,
        customerId,
        planTier: input.planTier,
        durationMonths: input.durationMonths,
        amount: input.amountPaid,
        expiresAt: newExpiresAt,
        salesInvoiceId: finRes.salesInvoiceId,
        paymentEntryId: finRes.paymentEntryId,
      },
    });

    revalidatePath('/admin/subscriptions');
    revalidatePath('/admin/subscriptions/pending');
    revalidatePath('/admin/subscriptions/active');
    revalidatePath('/admin/patients');
    revalidatePath('/dashboard');

    revalidateTag(`patient-${input.patientId}`, { expire: 0 });
    revalidateTag('subscriptions', { expire: 0 });
    revalidateTag(SUBSCRIPTION_CONFIG.erpnext.cacheTag, { expire: 0 });
    revalidateTag('doctype-patient', { expire: 0 });
    revalidateTag('doctype-sales_invoice', { expire: 0 });
    revalidateTag('doctype-payment_entry', { expire: 0 });

    return {
      success: true,
      patientId: input.patientId,
      planTier: input.planTier,
      expiresAt: newExpiresAt,
      salesInvoiceId: finRes.salesInvoiceId,
      paymentEntryId: finRes.paymentEntryId,
      message: 'تم تفعيل وتوثيق الاشتراك بالعيادة بنجاح.',
    };
  } catch (err: unknown) {
    console.error('[activateSubscriptionAction] Error:', err);
    return {
      success: false,
      error: err instanceof Error ? err.message : 'فشل تفعيل الاشتراك.',
    };
  }
}

/**
 * Admin Action: Reject a Manual Payment Subscription Request (US3)
 */
export async function rejectSubscriptionAction(rawPayload: unknown): Promise<{
  success: boolean;
  requestId?: string;
  message?: string;
  error?: string;
}> {
  const staff = await requireStaff(...STAFF_ROLE_GROUPS.frontdeskOps);
  const parsed = RejectSubscriptionSchema.safeParse(rawPayload);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message || 'بيانات رفض الطلب غير صالحة.',
    };
  }

  const input = parsed.data;

  try {
    const request = await getManualPaymentRequest(input.requestId);
    if (!request) {
      return {
        success: false,
        error: `لم يتم العثور على طلب الاشتراك رقم: ${input.requestId}`,
      };
    }

    await updateManualPaymentRequestStatus(input.requestId, 'rejected', {
      reviewedBy: staff.email,
      rejectionReason: input.reason,
    });

    await logAudit({
      actor: staff.email,
      actorRole: staff.staffRole || 'receptionist',
      action: 'reject_subscription',
      targetType: 'Patient',
      targetId: request.patientId,
      metadata: {
        requestId: input.requestId,
        reason: input.reason,
      },
    });

    revalidatePath('/admin/subscriptions');
    revalidatePath('/admin/subscriptions/pending');

    revalidateTag(`patient-${request.patientId}`, { expire: 0 });
    revalidateTag('subscriptions', { expire: 0 });

    return {
      success: true,
      requestId: input.requestId,
      message: 'تم رفض طلب الاشتراك بنجاح.',
    };
  } catch (err: unknown) {
    console.error('[rejectSubscriptionAction] Error:', err);
    return {
      success: false,
      error: err instanceof Error ? err.message : 'فشل رفض الطلب.',
    };
  }
}

/**
 * Admin Action: Get Pending Manual Payment Requests Queue (US3)
 */
export async function getPendingSubscriptionsQueueAction(): Promise<{
  success: boolean;
  queue?: ManualPaymentRequest[];
  error?: string;
}> {
  await requireStaff(...STAFF_ROLE_GROUPS.frontdeskOps);
  try {
    const queue = await getPendingManualPaymentRequests();
    return { success: true, queue };
  } catch (err: unknown) {
    console.error('[getPendingSubscriptionsQueueAction] Error:', err);
    return {
      success: false,
      error: err instanceof Error ? err.message : 'تعذر جلب طلبات الاشتراك المعلقة.',
    };
  }
}

export interface ActiveSubscriptionRow {
  patientId: string;
  patientName: string;
  email?: string | null;
  mobile?: string | null;
  tier: PlanTier;
  expiresAt?: string | null;
  status: 'active' | 'expiring_soon' | 'expired' | 'free';
  daysRemaining: number | null;
  isExpiringSoon: boolean;
  creation?: string;
}

/**
 * Admin Action: List Active Subscriptions Ledger with Telemetry (US3)
 */
export async function listActiveSubscriptionsAction(params: {
  search?: string;
  status?: string;
  page?: number;
  pageSize?: number;
} = {}): Promise<{
  success: boolean;
  subscribers?: ActiveSubscriptionRow[];
  total?: number;
  error?: string;
}> {
  await requireStaff(...STAFF_ROLE_GROUPS.frontdeskOps);
  try {
    const { listPatients } = await import('@/modules/admin/patient-directory');
    const res = await listPatients({
      search: params.search,
      page: params.page ?? 0,
      pageSize: params.pageSize ?? 50,
    });

    const customerIds = res.patients
      .map((p) => p.customer)
      .filter((id): id is string => Boolean(id));
    const subscriptionsByCustomer =
      await erpnextSubscriptionGateway.getActiveSubscriptionsByCustomers(customerIds);

    const rows: ActiveSubscriptionRow[] = res.patients.map((p) => {
      const customerSub = p.customer ? subscriptionsByCustomer.get(p.customer) : undefined;
      const rawTier = (
        customerSub && customerSub.tier !== 'free'
          ? customerSub.tier
          : p.custom_subscription_tier || 'free'
      ) as PlanTier;
      const expiresAt = customerSub?.expiresAt || null;
      const telemetry = calculateSubscriptionTelemetry({
        tier: rawTier,
        startDate: customerSub?.startDate || null,
        expiresAt,
      });

      return {
        patientId: p.name,
        patientName: p.patient_name || p.name,
        email: p.email,
        mobile: p.mobile,
        tier: rawTier,
        expiresAt,
        status: telemetry.status as 'active' | 'expiring_soon' | 'expired' | 'free',
        daysRemaining: telemetry.daysRemaining,
        isExpiringSoon: telemetry.isExpiringSoon,
        creation: p.creation,
      };
    });

    // Optional filter by status if not 'all'
    const statusFilter = params.status;
    let filtered = rows;
    if (statusFilter && statusFilter !== 'all') {
      if (['active', 'expiring_soon', 'expired', 'free'].includes(statusFilter)) {
        filtered = rows.filter((r) => r.status === statusFilter);
      } else if (['starter', 'intensive', 'vip', 'elite'].includes(statusFilter)) {
        filtered = rows.filter((r) => r.tier === statusFilter);
      }
    }

    return {
      success: true,
      subscribers: filtered,
      total: res.total,
    };
  } catch (err: unknown) {
    console.error('[listActiveSubscriptionsAction] Error:', err);
    return {
      success: false,
      error: err instanceof Error ? err.message : 'تعذر تحميل سجل الاشتراكات.',
    };
  }
}

