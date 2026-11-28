import { NextRequest, NextResponse } from 'next/server';
import { createHmac, timingSafeEqual } from 'crypto';
import { z } from 'zod';
import { STORAGE_CONFIG } from '@/config/storage';
import { acquireIdempotencyLock } from '@/lib/redis/idempotency';
import { InvalidFileSignatureError } from '@/lib/storage/magic-bytes';
import { formatZodError } from '@/lib/validation/zod-error';
import { uploadDocumentService } from '@/modules/storage/application/upload-document.service';
import { StorageUpstreamError, UploadValidationError } from '@/modules/storage/domain/storage.errors';
import { DocumentCategorySchema } from '@/modules/storage/domain/storage.types';

export const runtime = 'nodejs';

const DietPlanWebhookPayloadSchema = z.object({
  eventId: z.string().trim().min(1).optional(),
  patientId: z.string().trim().min(3).max(64),
  fileUrl: z.string().trim().url(),
  fileName: z.string().trim().min(1).max(200).optional(),
  category: DocumentCategorySchema.default(STORAGE_CONFIG.DEFAULTS.CATEGORY),
  requiresApproval: z.boolean().default(false),
});

function verifyWebhookSignature(rawBody: string, signature: string, webhookSecret: string): boolean {
  if (signature.length === 64) {
    const expectedSig = createHmac('sha256', webhookSecret).update(rawBody).digest('hex');
    const sigBuf = Buffer.from(signature, 'utf8');
    const expectedBuf = Buffer.from(expectedSig, 'utf8');
    return sigBuf.length === expectedBuf.length && timingSafeEqual(sigBuf, expectedBuf);
  }
  const secretBuf = Buffer.from(webhookSecret, 'utf8');
  const sigBuf = Buffer.from(signature, 'utf8');
  return secretBuf.length === sigBuf.length && timingSafeEqual(secretBuf, sigBuf);
}

function isBlockedPrivateHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  if (lower === 'localhost' || lower === '::1' || lower === '[::1]') return true;
  if (lower.startsWith('127.') || lower.startsWith('10.') || lower.startsWith('192.168.')) {
    return true;
  }
  if (lower.startsWith('169.254.') || /^172\.(1[6-9]|2\d|3[01])\./.test(lower)) {
    return true;
  }
  return false;
}

function assertSafeExternalFileUrl(rawUrl: string): URL {
  const parsed = new URL(rawUrl);
  const allowedProtocols =
    process.env.NODE_ENV === 'production' ? ['https:'] : ['https:', 'http:'];
  if (!allowedProtocols.includes(parsed.protocol)) {
    throw new UploadValidationError(
      `Unsupported protocol "${parsed.protocol}" for external diet plan URL.`,
      'INVALID_REMOTE_URL',
      400
    );
  }
  if (isBlockedPrivateHost(parsed.hostname)) {
    throw new UploadValidationError(
      `Refusing to fetch external diet plan from private host "${parsed.hostname}".`,
      'SSRF_BLOCKED',
      400
    );
  }
  return parsed;
}

async function fetchExternalPlanBinary(fileUrl: URL): Promise<Buffer> {
  const response = await fetch(fileUrl.toString(), {
    method: 'GET',
    redirect: 'error',
    signal: AbortSignal.timeout(STORAGE_CONFIG.REMOTE_FETCH.TIMEOUT_MS),
  });
  if (!response.ok) {
    throw new StorageUpstreamError(
      'ExternalDietPlanSource',
      `Failed to fetch remote diet plan binary (HTTP ${response.status}).`,
      response.status
    );
  }
  const arrayBuffer = await response.arrayBuffer();
  return Buffer.from(arrayBuffer);
}

/**
 * Incoming Webhook Receiver for External Diet Planning App.
 * Validates HMAC signature, fetches the remote binary safely (SSRF-guarded),
 * and persists it into ERPNext private storage via uploadDocumentService.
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
  if (!verifyWebhookSignature(rawBody, signature, webhookSecret)) {
    return NextResponse.json({ error: 'Invalid signature' }, { status: 401 });
  }

  try {
    const rawJson: unknown = JSON.parse(rawBody);
    const payload = DietPlanWebhookPayloadSchema.parse(rawJson);
    const safeUrl = assertSafeExternalFileUrl(payload.fileUrl);

    const eventKey = payload.eventId || `${payload.patientId}-${payload.fileUrl}`;
    const isNew = await acquireIdempotencyLock(`diet-webhook:${eventKey}`, 86400);
    if (!isNew) {
      return NextResponse.json({ received: true, note: 'Duplicate webhook event skipped' });
    }

    const fileBuffer = await fetchExternalPlanBinary(safeUrl);
    const resolvedFileName =
      payload.fileName || `Diet_Plan_${new Date().toISOString().split('T')[0]}.pdf`;

    const doc = await uploadDocumentService({
      fileBuffer,
      fileName: resolvedFileName,
      patientId: payload.patientId,
      category: payload.category,
      status: payload.requiresApproval ? 'pending_review' : 'approved',
      actor: {
        userId: 'external-diet-app@system',
        email: 'external-diet-app@system',
        role: 'system',
      },
    });

    return NextResponse.json({
      success: true,
      documentId: doc.id,
      status: doc.status,
    });
  } catch (err: unknown) {
    if (err instanceof z.ZodError) {
      return NextResponse.json({ error: formatZodError(err) }, { status: 400 });
    }
    if (err instanceof UploadValidationError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: err.statusCode });
    }
    if (err instanceof InvalidFileSignatureError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    if (err instanceof StorageUpstreamError) {
      return NextResponse.json({ error: err.message }, { status: 502 });
    }
    console.error('[Diet Plan Webhook Error]:', err);
    return NextResponse.json({ error: 'Failed to process diet plan webhook' }, { status: 500 });
  }
}
