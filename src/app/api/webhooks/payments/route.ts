import { NextRequest, NextResponse } from 'next/server';
import { revalidateTag } from 'next/cache';
import { verifyWebhookSignature } from '@/modules/payments/stripe';
import { recordPayment, updatePatientTier } from '@/modules/billing/service';
import { acquireIdempotencyLock } from '@/lib/redis/idempotency';
import { sendNotification } from '@/modules/notifications/service';
import Stripe from 'stripe';

export async function POST(req: NextRequest) {
  const body = await req.text();
  const signature = req.headers.get('stripe-signature');

  if (!signature) {
    return NextResponse.json({ error: 'Missing stripe-signature header' }, { status: 400 });
  }

  let event: Stripe.Event;
  try {
    event = verifyWebhookSignature(body, signature);
  } catch (err) {
    console.error('[Stripe Webhook Signature Verification Failed]:', err);
    return NextResponse.json({ error: 'Invalid webhook signature' }, { status: 400 });
  }

  // Idempotency: Protect against Stripe webhook replays
  const isNew = await acquireIdempotencyLock(`stripe-event:${event.id}`);
  if (!isNew) {
    return NextResponse.json({ received: true, note: 'Duplicate event already processed' });
  }

  try {
    switch (event.type) {
      case 'checkout.session.completed': {
        const session = event.data.object as Stripe.Checkout.Session;
        const patientId = session.metadata?.patient_id;
        const customerId = session.metadata?.customer_id;

        if (patientId && customerId) {
          const paymentResult = await recordPayment({
            patientId,
            customerId,
            amount: (session.amount_total || 0) / 100,
            currency: (session.currency || 'USD').toUpperCase(),
            paymentMethod: 'Credit Card (Stripe)',
            gatewayTransactionId: (session.payment_intent as string) || session.id,
            idempotencyKey: `stripe-checkout:${session.id}`,
          });

          const planTier = session.metadata?.plan_tier || 'paid';
          await updatePatientTier(patientId, planTier);
          revalidateTag(`patient-${patientId}`, { expire: 0 });
          revalidateTag('doctype-sales_invoice', { expire: 0 });

          // Non-blocking asynchronous dispatch via BullMQ
          const patientEmail = session.customer_details?.email || session.customer_email;
          if (patientEmail) {
            await sendNotification({
              channel: 'email',
              type: 'payment_receipt',
              to: patientEmail,
              patientId,
              templateData: {
                patientName: session.customer_details?.name || 'مشترك نيوتري شيفت',
                amount: String((session.amount_total || 0) / 100),
                currency: (session.currency || 'USD').toUpperCase(),
                invoiceId: paymentResult.paymentEntryId || session.id,
              },
            });
          }
        }
        break;
      }

      case 'customer.subscription.deleted': {
        const subscription = event.data.object as Stripe.Subscription;
        const patientId = subscription.metadata?.patient_id;

        if (patientId) {
          await updatePatientTier(patientId, 'free');
          revalidateTag(`patient-${patientId}`, { expire: 0 });
        }
        break;
      }

      case 'invoice.payment_failed': {
        const invoice = event.data.object as Stripe.Invoice;
        const patientId =
          (invoice as unknown as { subscription_details?: { metadata?: { patient_id?: string } } })
            ?.subscription_details?.metadata?.patient_id ||
          invoice.metadata?.patient_id;

        if (patientId) {
          // Grace period state: keep patient flagged as past_due for 3-day dunning
          await updatePatientTier(patientId, 'past_due');
          revalidateTag(`patient-${patientId}`, { expire: 0 });
        }
        break;
      }

      default:
        // Ignore unhandled event types cleanly
        break;
    }

    return NextResponse.json({ received: true });
  } catch (err) {
    console.error(`[Stripe Webhook Handler Error on ${event.type}]:`, err);
    return NextResponse.json({ error: 'Failed to process event' }, { status: 500 });
  }
}
