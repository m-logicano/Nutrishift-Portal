import { NextRequest, NextResponse } from 'next/server';
import { revalidateTag } from 'next/cache';
import { verifyWebhookSignature } from '@/modules/payments/stripe';
import { recordDigitalCheckoutInvoice, updatePatientTier } from '@/modules/billing/service';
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
        const patientId = session.metadata?.patient_id || session.metadata?.customer_id;
        const customerId =
          session.metadata?.customer_id ||
          session.metadata?.patient_id ||
          (typeof session.customer === 'string' ? session.customer : undefined);

        if (patientId && customerId) {
          const rawCategory = session.metadata?.category || session.metadata?.type;
          const category: 'subscription' | 'digital_product' | 'telehealth' =
            rawCategory === 'digital_product' || rawCategory === 'product'
              ? 'digital_product'
              : rawCategory === 'telehealth' || rawCategory === 'consultation'
              ? 'telehealth'
              : 'subscription';

          const planTier = session.metadata?.plan_tier || 'paid';
          const itemCode =
            session.metadata?.item_code ||
            (category === 'digital_product'
              ? 'DIGITAL-PRODUCT-GUIDE'
              : category === 'telehealth'
              ? 'TELEHEALTH-VIDEO-CONSULT'
              : `SUB-${planTier.toUpperCase()}`);

          const itemName =
            session.metadata?.item_name ||
            (category === 'digital_product'
              ? 'دليل وتطبيقات نيوتري شيفت الرقمية'
              : category === 'telehealth'
              ? 'استشارة طبية فيديو عن بعد'
              : `اشتراك باقة نيوتري شيفت - ${planTier.toUpperCase()}`);

          const checkoutResult = await recordDigitalCheckoutInvoice({
            patientId,
            customerId,
            amount: (session.amount_total || 0) / 100,
            currency: (session.currency || 'USD').toUpperCase(),
            itemCode,
            itemName,
            category,
            gatewayTransactionId: (session.payment_intent as string) || session.id,
            idempotencyKey: `stripe-checkout:${session.id}`,
            notes: `Stripe Checkout Session ${session.id}`,
          });

          if (category === 'subscription') {
            await updatePatientTier(patientId, planTier);
          }

          revalidateTag(`patient-${patientId}`, { expire: 0 });
          revalidateTag('doctype-sales_invoice', { expire: 0 });
          revalidateTag('doctype-payment_entry', { expire: 0 });

          // Non-blocking asynchronous dispatch via BullMQ
          const patientEmail = session.customer_details?.email || session.customer_email;
          if (patientEmail) {
            const { getRequiredDefaultTenantId } = await import('@/config/communications');
            const tenantId = session.metadata?.tenant_id?.trim() || getRequiredDefaultTenantId();
            await sendNotification({
              tenantId,
              channel: 'email',
              type: 'payment_receipt',
              to: patientEmail,
              patientId,
              templateData: {
                patientName: session.customer_details?.name || 'مشترك نيوتري شيفت',
                amount: String((session.amount_total || 0) / 100),
                currency: (session.currency || 'USD').toUpperCase(),
                invoiceId: checkoutResult.salesInvoiceId || session.id,
              },
            });
          }
        } else {
          console.error(
            `[Stripe Webhook Error] checkout.session.completed received without required patient/customer metadata for session ${session.id}`,
            { metadata: session.metadata }
          );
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
          const failedEmail = invoice.customer_email;
          if (failedEmail) {
            const { getRequiredDefaultTenantId } = await import('@/config/communications');
            const tenantId = invoice.metadata?.tenant_id?.trim() || getRequiredDefaultTenantId();
            await sendNotification({
              tenantId,
              channel: 'email',
              type: 'payment_failed',
              to: failedEmail,
              patientId,
              templateData: {
                patientName: invoice.customer_name || 'Customer',
                gracePeriodDays: '3',
              },
            });
          }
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
