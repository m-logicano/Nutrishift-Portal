import { NextRequest, NextResponse } from 'next/server';
import { createHmac, timingSafeEqual } from 'crypto';
import { acquireIdempotencyLock } from '@/lib/redis/idempotency';
import { uploadVaultDocument } from '@/modules/admin/document-vault';

export const runtime = 'nodejs';

/**
 * Incoming Webhook Receiver for External Diet Planning App.
 * Ingests finalized diet plans, attaches them to Patient in ERPNext,
 * and sets up review or instant notification.
 */
export async function POST(req: NextRequest) {
  const webhookSecret = process.env.DIET_APP_WEBHOOK_SECRET || process.env.ERPNEXT_WEBHOOK_SECRET;

  if (!webhookSecret) {
    console.error('[Diet Plan Webhook] Secret is not configured — rejecting request');
    return NextResponse.json({ error: 'Webhook secret not configured' }, { status: 500 });
  }

  const rawBody = await req.text();
  const signature = req.headers.get('x-diet-signature') || req.headers.get('x-webhook-secret');

  if (!signature) {
    return NextResponse.json({ error: 'Missing signature' }, { status: 401 });
  }

  // Constant-time verification
  let isValid = false;
  if (signature.length === 64) {
    const expectedSig = createHmac('sha256', webhookSecret).update(rawBody).digest('hex');
    const sigBuf = Buffer.from(signature, 'utf8');
    const expectedBuf = Buffer.from(expectedSig, 'utf8');
    isValid = sigBuf.length === expectedBuf.length && timingSafeEqual(sigBuf, expectedBuf);
  } else {
    const secretBuf = Buffer.from(webhookSecret, 'utf8');
    const sigBuf = Buffer.from(signature, 'utf8');
    isValid = secretBuf.length === sigBuf.length && timingSafeEqual(secretBuf, sigBuf);
  }

  if (!isValid) {
    return NextResponse.json({ error: 'Invalid signature' }, { status: 401 });
  }

  try {
    const payload = JSON.parse(rawBody);
    const {
      eventId,
      patientId,
      fileUrl,
      fileName,
      category,
      requiresApproval = false,
    } = payload;

    if (!patientId || !fileUrl) {
      return NextResponse.json(
        { error: 'patientId and fileUrl are required fields' },
        { status: 400 }
      );
    }

    // Idempotency check
    const eventKey = eventId || `${patientId}-${fileUrl}`;
    const isNew = await acquireIdempotencyLock(`diet-webhook:${eventKey}`, 86400);
    if (!isNew) {
      return NextResponse.json({ received: true, note: 'Duplicate webhook event skipped' });
    }

    const doc = await uploadVaultDocument(
      {
        patientId,
        fileName: fileName || `Diet_Plan_${new Date().toISOString().split('T')[0]}.pdf`,
        fileUrl,
        category: category || 'Diet Plan',
        status: requiresApproval ? 'pending_review' : 'approved',
      },
      { email: 'external-diet-app@system', role: 'system' }
    );

    return NextResponse.json({
      success: true,
      documentId: doc.id,
      status: doc.status,
    });
  } catch (err: unknown) {
    console.error('[Diet Plan Webhook Error]:', err);
    return NextResponse.json({ error: 'Failed to process diet plan webhook' }, { status: 500 });
  }
}
