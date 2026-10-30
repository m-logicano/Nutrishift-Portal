import 'server-only';
import Stripe from 'stripe';
import type { CheckoutRequest, CheckoutResult } from './types';

// Lazy-initialized Stripe instance
let stripeInstance: Stripe | null = null;

export function getStripe(): Stripe {
  if (!stripeInstance) {
    const key = process.env.STRIPE_SECRET_KEY;
    if (!key) {
      throw new Error('[Stripe] STRIPE_SECRET_KEY is not configured in environment variables');
    }
    stripeInstance = new Stripe(key, {
      apiVersion: '2025-04-30.basil' as Stripe.LatestApiVersion,
    });
  }
  return stripeInstance;
}

/**
 * Creates a Stripe Checkout Session for a subscription plan.
 */
export async function createCheckoutSession(req: CheckoutRequest): Promise<CheckoutResult> {
  const stripe = getStripe();

  const session = await stripe.checkout.sessions.create({
    mode: 'subscription',
    line_items: [{ price: req.planId, quantity: 1 }],
    customer_email: req.email,
    metadata: {
      patient_id: req.patientId,
      customer_id: req.customerId,
      plan_tier: req.planTier || '',
    },
    subscription_data: {
      metadata: {
        patient_id: req.patientId,
        customer_id: req.customerId,
        plan_tier: req.planTier || '',
      },
    },
    success_url: req.successUrl,
    cancel_url: req.cancelUrl,
  });

  return {
    checkoutUrl: session.url || '',
    sessionId: session.id,
  };
}

/**
 * Validates Stripe Webhook HMAC signature.
 */
export function verifyWebhookSignature(payload: string, signature: string): Stripe.Event {
  const stripe = getStripe();
  const secret = process.env.STRIPE_WEBHOOK_SECRET;

  if (!secret) {
    throw new Error('[Stripe Webhook] STRIPE_WEBHOOK_SECRET is not configured');
  }

  return stripe.webhooks.constructEvent(payload, signature, secret);
}
