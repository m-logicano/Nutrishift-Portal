import { NextRequest, NextResponse } from 'next/server';
import { revalidateTag } from 'next/cache';
import { createHmac, timingSafeEqual } from 'crypto';

/**
 * Hardened Webhook handler for ERPNext / Frappe DocType events.
 * Fail-closed security with constant-time HMAC / secret verification.
 */
export async function POST(req: NextRequest) {
  const webhookSecret = process.env.ERPNEXT_WEBHOOK_SECRET;

  // FAIL CLOSED: If no secret is configured, reject all incoming webhooks
  if (!webhookSecret) {
    console.error('[ERPNext Webhook] ERPNEXT_WEBHOOK_SECRET is not configured — rejecting request');
    return NextResponse.json({ error: 'Webhook not configured' }, { status: 500 });
  }

  const rawBody = await req.text();
  const signature = req.headers.get('x-erpnext-signature') || req.headers.get('x-erpnext-secret');

  if (!signature) {
    return NextResponse.json({ error: 'Missing webhook signature or secret header' }, { status: 401 });
  }

  let isValid = false;

  try {
    if (signature.length === 64) {
      // HMAC-SHA256 hex digest verification
      const expectedSig = createHmac('sha256', webhookSecret).update(rawBody).digest('hex');
      const sigBuf = Buffer.from(signature, 'utf8');
      const expectedBuf = Buffer.from(expectedSig, 'utf8');
      isValid = sigBuf.length === expectedBuf.length && timingSafeEqual(sigBuf, expectedBuf);
    } else {
      // Constant-time token secret verification (fallback for standard token headers)
      const secretBuf = Buffer.from(webhookSecret, 'utf8');
      const sigBuf = Buffer.from(signature, 'utf8');
      isValid = secretBuf.length === sigBuf.length && timingSafeEqual(secretBuf, sigBuf);
    }
  } catch (cryptoErr) {
    console.error('[ERPNext Webhook Verification Error]:', cryptoErr);
    return NextResponse.json({ error: 'Verification failed' }, { status: 401 });
  }

  if (!isValid) {
    return NextResponse.json({ error: 'Invalid webhook signature' }, { status: 401 });
  }

  try {
    const payload = JSON.parse(rawBody);
    const { doctype, docname, status, practitioner, appointment_date, patient_id } = payload || {};

    // Revalidate specific patient tag if available
    const targetPatient = patient_id || (doctype === 'Patient' ? docname : null);
    if (targetPatient) {
      revalidateTag(`patient-${targetPatient}`, { expire: 0 });
    }

    // Revalidate general doctype tag
    if (doctype) {
      revalidateTag(`doctype-${doctype.toLowerCase().replace(/\s+/g, '_')}`, { expire: 0 });
    }

    // Trigger queue recompute on appointment status changes
    if (
      doctype === 'Patient Appointment' &&
      ['Cancelled', 'Checked In', 'Closed'].includes(status) &&
      practitioner &&
      appointment_date
    ) {
      try {
        const { getAppointmentQueue } = await import('@/lib/queue/client');
        const queue = getAppointmentQueue();
        await queue.add(
          'recalculate-queue',
          { practitionerId: practitioner, date: appointment_date },
          {
            jobId: `rq-${practitioner}-${appointment_date}`,
            removeOnComplete: true,
          }
        );
      } catch (err) {
        console.error('[ERPNext Webhook] Failed to enqueue queue recompute:', err);
      }
    }

    // Dispatch to Workflows Center event bus
    if (doctype) {
      try {
        const { publishDomainEvent } = await import('@/modules/workflows/infrastructure/event-bus.listener');
        await publishDomainEvent(`erpnext.doctype.${doctype}`, payload);
      } catch (wfErr) {
        console.error('[ERPNext Webhook] Failed to dispatch workflow event:', wfErr);
      }
    }

    return NextResponse.json({
      success: true,
      message: `Successfully revalidated tags for ${doctype || 'resource'} ${docname || ''}`,
    });
  } catch (err) {
    console.error('[ERPNext Webhook Processing Error]:', err);
    return NextResponse.json({ error: 'Failed to process ERPNext webhook' }, { status: 500 });
  }
}
