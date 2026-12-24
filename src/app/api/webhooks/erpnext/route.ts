import { NextRequest, NextResponse } from 'next/server';
import { revalidateTag } from 'next/cache';
import { createHmac, timingSafeEqual } from 'crypto';
import { webhookDedupRepo } from '@/server/erpnext/webhook-dedup.repo';
import { outboxRepo } from '@/lib/outbox/outbox.repo';
import { redis } from '@/lib/redis/client';
import { isRedisAvailable } from '@/lib/redis/circuit';
import { CATALOG_CACHE_TAGS } from '@/config/cache-tags';
import { CATALOG_CONFIG } from '@/config/catalog';
import { publishDomainEvent } from '@/modules/workflows/infrastructure/event-bus.listener';
import { triggerPatientExternalSyncSafe } from '@/modules/integrations/application/patient-external-sync.service';

/**
 * Hardened Webhook handler for ERPNext / Frappe DocType events.
 * Fail-closed security with constant-time HMAC / secret verification,
 * deduplication, tenant validation (422 fail-closed), and transactional outbox.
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
    const {
      doctype,
      docname,
      modified,
      status,
      practitioner,
      appointment_date,
      patient_id,
      event,
    } = payload || {};

    // 1. Mandatory Tenant Validation (Fail Closed — HTTP 422)
    const tenantId =
      payload.tenantId ||
      payload.tenant_id ||
      payload.company ||
      payload.company_id ||
      null;

    if (!tenantId) {
      return NextResponse.json(
        { error: 'Unprocessable Entity: tenantId or company is required for webhook attribution' },
        { status: 422 }
      );
    }

    // 2. Deduplication check
    if (doctype && docname && modified) {
      const isDuplicate = await webhookDedupRepo.isDuplicate(doctype, docname, String(modified));
      if (isDuplicate) {
        return NextResponse.json({
          success: true,
          duplicate: true,
          message: `Duplicate webhook ignored: ${doctype}/${docname}/${modified}`,
        });
      }
    }

    // 3. Revalidate specific patient tag if available
    try {
      const targetPatient = patient_id || (doctype === 'Patient' ? docname : null);
      if (targetPatient) {
        revalidateTag(`patient-${targetPatient}`, { expire: 0 });
      }

      // Revalidate general doctype tag
      if (doctype) {
        revalidateTag(`doctype-${doctype.toLowerCase().replace(/\s+/g, '_')}`, { expire: 0 });
      }

      // Immediately purge cached Pricing Rule discounts when edited in ERPNext Desk
      if (doctype === 'Pricing Rule') {
        revalidateTag(CATALOG_CACHE_TAGS.discounts, { expire: 0 });
        if (isRedisAvailable()) {
          await redis.del(CATALOG_CONFIG.redisKeys.discounts);
        }
      }
    } catch {
      // Revalidation is best-effort and requires active Next.js static generation context
    }

    // 4. Trigger queue recompute on appointment status changes via Transactional Outbox
    if (
      doctype === 'Patient Appointment' &&
      ['Cancelled', 'Checked In', 'Closed'].includes(status) &&
      practitioner &&
      appointment_date
    ) {
      try {
        await outboxRepo.insertEvent(null, {
          tenantId,
          eventType: 'appointment.recalculate',
          aggregateType: 'PatientAppointment',
          aggregateId: docname || null,
          payloadJson: {
            practitionerId: practitioner,
            date: appointment_date,
            tenantId,
          },
        });
      } catch (err) {
        console.error('[ERPNext Webhook] Failed to record appointment outbox event:', err);
      }
    }

    // 5. Safety-net external account sync for direct ERPNext Patient events
    if (doctype === 'Patient' && docname) {
      await triggerPatientExternalSyncSafe({
        tenantId,
        patientId: String(docname),
        eventType: event === 'after_insert' ? 'patient.created' : 'patient.updated',
      });
    }

    // 6. Dispatch to Workflows Center event bus
    if (doctype) {
      try {
        const eventName =
          event === 'after_rename' || payload.old_name
            ? `erpnext.rename.${doctype}`
            : `erpnext.doctype.${doctype}`;

        await publishDomainEvent(eventName, payload, tenantId);
      } catch (wfErr) {
        console.error('[ERPNext Webhook] Failed to dispatch workflow event:', wfErr);
      }
    }

    return NextResponse.json({
      success: true,
      message: `Successfully processed webhook for ${doctype || 'resource'} ${docname || ''}`,
    });
  } catch (err) {
    console.error('[ERPNext Webhook Processing Error]:', err);
    return NextResponse.json({ error: 'Failed to process ERPNext webhook' }, { status: 500 });
  }
}
