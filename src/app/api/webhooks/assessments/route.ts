import { NextRequest, NextResponse } from 'next/server';
import { ASSESSMENT_CONFIG } from '@/config/assessments';
import { ingestAssessmentAction } from '@/modules/assessments/application/ingest-assessment.action';
import { extractAssessmentVitals } from '@/modules/assessments/domain/vitals-extractor';
import { WebhookPayloadSchema } from '@/modules/assessments/domain/webhook-payload.schema';
import { verifyFilloutWebhookRequest } from '@/modules/assessments/infrastructure/adapters/fillout.adapter';
import { assessmentLedgerRepository } from '@/modules/assessments/infrastructure/repositories/assessment-ledger.repo';
import {
  acquireIdempotencyLock,
  releaseIdempotencyLock,
} from '@/lib/redis/idempotency';

function isFilloutTestPing(body: unknown): boolean {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return false;
  }
  const record = body as Record<string, unknown>;
  if (Object.keys(record).length === 0) {
    return true;
  }
  if (record.event === 'ping' || record.test === true) {
    return true;
  }
  const submission = record.submission;
  if (
    submission &&
    typeof submission === 'object' &&
    !Array.isArray(submission) &&
    typeof record.formId === 'string' &&
    record.formId.length > 0
  ) {
    return (submission as Record<string, unknown>).submissionId === '';
  }
  return false;
}

export function extractVitalsFromQuestions(
  questions: Array<{ id: string; name: string; type: string; value: unknown }>,
  formId: string = ASSESSMENT_CONFIG.primaryFormId
) {
  return extractAssessmentVitals(formId, questions);
}

export async function POST(req: NextRequest) {
  const startTime = Date.now();
  const rawBody = await req.text();
  const querySecret =
    req.nextUrl.searchParams.get('secret') ||
    req.nextUrl.searchParams.get('x-fillout-secret');

  // 1. Fail-Closed Signature & Secret Verification over raw request body
  const verification = verifyFilloutWebhookRequest(
    req.headers,
    rawBody,
    process.env,
    querySecret
  );
  if (!verification.valid) {
    const message =
      verification.reason === 'missing_server_secret'
        ? 'Webhook secret is not configured on server'
        : verification.reason === 'missing_signature_header'
        ? 'Missing webhook signature'
        : 'Invalid webhook signature';
    console.error(
      `[Assessment Webhook] Auth rejected status=${verification.httpStatus} reason=${verification.reason}`
    );
    return NextResponse.json(
      { error: message, reason: verification.reason },
      { status: verification.httpStatus }
    );
  }

  let body: unknown;
  try {
    body = JSON.parse(rawBody);
  } catch {
    console.error('[Assessment Webhook] Rejected invalid JSON payload status=400');
    return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
  }

  const parsed = WebhookPayloadSchema.safeParse(body);
  if (!parsed.success) {
    // Graceful handling for Fillout "Test" button ping (empty {}, ping/test flag, or sample submission with empty submissionId)
    if (isFilloutTestPing(body)) {
      return NextResponse.json(
        {
          success: true,
          message: 'Fillout webhook endpoint verified successfully',
        },
        { status: 200 }
      );
    }

    const formIdHint =
      body && typeof body === 'object' && 'formId' in body && typeof (body as { formId?: unknown }).formId === 'string'
        ? (body as { formId: string }).formId
        : 'unknown';
    const issuePaths = parsed.error.issues.map((i) => i.path.join('.') || 'root').join(', ');
    console.error(
      `[Assessment Webhook] Schema validation failed status=400 formId=${formIdHint} paths=[${issuePaths}]`
    );
    return NextResponse.json(
      { error: 'Invalid webhook schema', details: parsed.error.issues },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const submittedAt = data.submittedAt || new Date().toISOString();

  // 2. Durable MariaDB Deduplication Check (handles Redis expiry / 24h replay)
  const alreadyStored = await assessmentLedgerRepository.existsByExternalSubmissionId(
    data.submissionId
  );
  if (alreadyStored) {
    return NextResponse.json({
      success: true,
      message: 'Duplicate submission already acknowledged',
      submissionId: data.submissionId,
    });
  }

  // 3. Redis Concurrency Idempotency Lock
  const lockKey = `${ASSESSMENT_CONFIG.webhook.lockPrefix}${data.submissionId}`;
  const isNewSubmission = await acquireIdempotencyLock(
    lockKey,
    ASSESSMENT_CONFIG.webhook.lockTtlSeconds
  );
  if (!isNewSubmission) {
    return NextResponse.json({
      success: true,
      message: 'Duplicate submission already acknowledged',
      submissionId: data.submissionId,
    });
  }

  // 4. Execute Ingestion Pipeline; release Redis lock on transient failure so retries succeed
  try {
    const result = await ingestAssessmentAction({
      submissionId: data.submissionId,
      formId: data.formId,
      formName: data.formName,
      submittedAt,
      urlParameters: data.urlParameters,
      questions: data.questions,
      rawPayload: (body as Record<string, unknown>) || {},
    });

    const elapsedMs = Date.now() - startTime;
    if (elapsedMs > 2000) {
      console.warn(
        `[Assessment Webhook] Latency SLA warning: took ${elapsedMs}ms for submission ${data.submissionId}`
      );
    }

    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    await releaseIdempotencyLock(lockKey);
    console.error('[Assessment Webhook] Ingestion error:', err);
    return NextResponse.json(
      {
        error: 'Internal ingestion error',
        details: err instanceof Error ? err.message : String(err),
      },
      { status: 500 }
    );
  }
}
