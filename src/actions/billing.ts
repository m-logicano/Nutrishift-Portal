'use server';

import { requireAuth } from '@/lib/auth/guards';
import { createCheckoutSession } from '@/modules/payments/stripe';
import { getPlanById } from '@/modules/subscriptions/plans';
import { redirect } from 'next/navigation';

import { issueRefund } from '@/modules/billing/refund';
import { computeProration, type ProrationResult } from '@/modules/subscriptions/proration';
import { isTrialEligible } from '@/modules/subscriptions/trial';
import { createManualPaymentRequest, ManualPaymentRequestSchema } from '@/modules/subscriptions/manual-payment';

export async function initiateCheckoutAction(planId: string) {
  const { patientId, customerId, email } = await requireAuth();

  const plan = getPlanById(planId);
  if (!plan) {
    return { success: false, error: 'Invalid or unrecognized subscription plan selected' };
  }

  if (!plan.stripePriceId) {
    // If Stripe price ID has not been set in environment yet, fallback gracefully
    console.warn(`[Stripe Checkout] STRIPE_PRICE_${plan.id.toUpperCase()} is not configured`);
    return {
      success: false,
      error: 'لم يتم تفعيل بوابة الدفع الإلكتروني لهذه الباقة حالياً. يرجى التواصل مع الدعم.',
    };
  }

  let checkoutUrl = '';

  try {
    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://portal.nutri-shift.com';

    const session = await createCheckoutSession({
      patientId,
      customerId,
      planId: plan.stripePriceId,
      planTier: plan.id,
      email,
      successUrl: `${baseUrl}/packages?status=success&session_id={CHECKOUT_SESSION_ID}`,
      cancelUrl: `${baseUrl}/packages?status=canceled`,
    });

    checkoutUrl = session.checkoutUrl;
  } catch (err) {
    console.error('[Stripe Checkout Session Creation Error]:', err);
    return {
      success: false,
      error: 'فشل في إنشاء جلسة الدفع الإلكتروني. يرجى التحقق من اتصال الخادم.',
    };
  }

  if (checkoutUrl) {
    redirect(checkoutUrl);
  }
}

/**
 * Form action wrapper compatible with React 19 / Next.js <form action={...}>
 */
export async function initiateCheckoutFormAction(formData: FormData): Promise<void> {
  const planId = formData.get('planId') as string;
  if (!planId) return;
  await initiateCheckoutAction(planId);
}

export async function requestRefundAction(
  invoiceId: string,
  amount: number,
  reason: string
): Promise<{ success: true; creditNoteId: string } | { success: false; error: string }> {
  try {
    const session = await requireAuth();

    if (!invoiceId || !amount || amount <= 0) {
      return { success: false, error: 'بيانات طلب الاسترداد غير مكتملة' };
    }

    const idempotencyKey = `refund-${session.patientId}-${invoiceId}-${Date.now()}`;
    const result = await issueRefund({
      invoiceId,
      amount,
      reason: reason || 'طلب استرداد من بوابة المراجع',
      idempotencyKey,
      requestedBy: session.patientId,
    });

    return { success: true, creditNoteId: result.creditNoteId };
  } catch (err) {
    console.error('[Action requestRefundAction] Error:', err);
    return {
      success: false,
      error: err instanceof Error ? err.message : 'فشل تنفيذ طلب الاسترداد',
    };
  }
}

export async function computePlanProrationAction(
  newPlanId: string,
  currentPlanId: string,
  cycleStartISO: string,
  cycleEndISO: string
): Promise<{ success: true; proration: ProrationResult } | { success: false; error: string }> {
  try {
    await requireAuth();

    const newPlan = getPlanById(newPlanId);
    const curPlan = getPlanById(currentPlanId);

    if (!newPlan || !curPlan) {
      return { success: false, error: 'الباقة المحددة غير موجودة' };
    }

    const proration = computeProration({
      currentPlanPriceEGP: curPlan.priceEGP,
      currentPlanPriceUSD: curPlan.priceUSD,
      newPlanPriceEGP: newPlan.priceEGP,
      newPlanPriceUSD: newPlan.priceUSD,
      cycleStartDate: cycleStartISO,
      cycleEndDate: cycleEndISO,
    });

    return { success: true, proration };
  } catch (err) {
    console.error('[Action computePlanProrationAction] Error:', err);
    return {
      success: false,
      error: err instanceof Error ? err.message : 'فشل حساب الفروق المالية للترقية',
    };
  }
}

export async function checkTrialEligibilityAction(): Promise<{
  success: boolean;
  eligible: boolean;
}> {
  try {
    const session = await requireAuth();
    const eligible = await isTrialEligible(session.patientId);
    return { success: true, eligible };
  } catch (err) {
    console.error('[Action checkTrialEligibilityAction] Error:', err);
    return { success: false, eligible: false };
  }
}

export async function submitManualPaymentAction(
  data: unknown
): Promise<{ success: true; requestId: string } | { success: false; error: string }> {
  try {
    const session = await requireAuth();

    const parsed = ManualPaymentRequestSchema.safeParse({
      ...(typeof data === 'object' && data !== null ? data : {}),
      patientId: session.patientId,
      patientName: session.name || 'المراجع',
      email: session.email,
    });

    if (!parsed.success) {
      return {
        success: false,
        error: parsed.error.issues.map(i => i.message).join(', ') || 'بيانات التحويل غير مكتملة',
      };
    }

    const result = await createManualPaymentRequest(parsed.data);
    return { success: true, requestId: result.requestId };
  } catch (err) {
    console.error('[Action submitManualPaymentAction] Error:', err);
    return {
      success: false,
      error: err instanceof Error ? err.message : 'فشل إرسال طلب تأكيد التحويل',
    };
  }
}
