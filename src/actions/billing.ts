'use server';

import { requireAuth } from '@/lib/auth/guards';
import { createCheckoutSession } from '@/modules/payments/stripe';
import { getPlanById } from '@/modules/subscriptions/plans';
import { redirect } from 'next/navigation';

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
