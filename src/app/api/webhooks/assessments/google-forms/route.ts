import { timingSafeEqual } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { ASSESSMENT_CONFIG } from '@/config/assessments';
import { ingestAssessmentAction } from '@/modules/assessments/application/ingest-assessment.action';
import { assessmentLedgerRepository } from '@/modules/assessments/infrastructure/repositories/assessment-ledger.repo';
import {
  acquireIdempotencyLock,
  releaseIdempotencyLock,
} from '@/lib/redis/idempotency';

function timingSafeEqualUtf8(expected: string, actual: string): boolean {
  const expectedBuf = Buffer.from(expected, 'utf8');
  const actualBuf = Buffer.from(actual, 'utf8');
  if (expectedBuf.length !== actualBuf.length) {
    return false;
  }
  return timingSafeEqual(expectedBuf, actualBuf);
}

export function verifyGoogleFormsWebhookSecret(
  providedSecret: string | null | undefined,
  envSecret: string | undefined = process.env.GOOGLE_FORMS_WEBHOOK_SECRET,
  isTestEnv = process.env.NODE_ENV === 'test'
): { valid: boolean; httpStatus: 200 | 401 | 500; reason?: string } {
  if (!envSecret) {
    if (isTestEnv) {
      return { valid: true, httpStatus: 200 };
    }
    return {
      valid: false,
      httpStatus: 500,
      reason: 'GOOGLE_FORMS_WEBHOOK_SECRET is not configured on server',
    };
  }

  if (!providedSecret) {
    return {
      valid: false,
      httpStatus: 401,
      reason: 'Missing webhook secret',
    };
  }

  const isValid = timingSafeEqualUtf8(envSecret, providedSecret.trim());
  return isValid
    ? { valid: true, httpStatus: 200 }
    : { valid: false, httpStatus: 401, reason: 'Invalid webhook secret' };
}

const AnswerItemSchema = z.object({
  id: z.string().optional(),
  title: z.string().optional(),
  name: z.string().optional(),
  type: z.string().optional(),
  value: z.unknown(),
});

const GoogleFormsWebhookPayloadSchema = z.object({
  secret: z.string().optional(),
  submissionId: z.string().optional(),
  formId: z.string().default(ASSESSMENT_CONFIG.googleForms.defaultFormId),
  formName: z.string().optional(),
  submittedAt: z.string().optional(),
  patientCode: z.string().optional(),
  patientPhone: z.string().optional(),
  patientName: z.string().optional(),
  patientEmail: z.string().optional(),
  appointmentId: z.string().optional(),
  answers: z.union([z.array(AnswerItemSchema), z.record(z.string(), z.unknown())]).optional(),
});

export type GoogleFormsWebhookPayload = z.infer<typeof GoogleFormsWebhookPayloadSchema>;

export async function POST(req: NextRequest) {
  const startTime = Date.now();
  let rawBody = '';
  try {
    rawBody = await req.text();
  } catch {
    return NextResponse.json({ error: 'Cannot read request body' }, { status: 400 });
  }

  let bodyJson: Record<string, unknown> = {};
  if (rawBody.trim().length > 0) {
    try {
      bodyJson = JSON.parse(rawBody) as Record<string, unknown>;
    } catch {
      console.error('[Google Forms Webhook] Rejected invalid JSON payload status=400');
      return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
    }
  }

  // 1. Fail-closed secret verification (header, query, or payload secret)
  const headerSecret = req.headers.get(ASSESSMENT_CONFIG.googleForms.secretHeader);
  const querySecret = req.nextUrl.searchParams.get('secret');
  const bodySecret = typeof bodyJson.secret === 'string' ? bodyJson.secret : undefined;
  const secretToVerify = headerSecret || querySecret || bodySecret;

  const auth = verifyGoogleFormsWebhookSecret(secretToVerify);
  if (!auth.valid) {
    console.error(
      `[Google Forms Webhook] Auth rejected status=${auth.httpStatus} reason=${auth.reason ?? 'unknown'}`
    );
    return NextResponse.json(
      { error: auth.reason },
      { status: auth.httpStatus }
    );
  }

  const parsed = GoogleFormsWebhookPayloadSchema.safeParse(bodyJson);
  if (!parsed.success) {
    const formIdHint = typeof bodyJson.formId === 'string' ? bodyJson.formId : 'unknown';
    const issuePaths = parsed.error.issues.map((i) => i.path.join('.') || 'root').join(', ');
    console.error(
      `[Google Forms Webhook] Schema validation failed status=400 formId=${formIdHint} paths=[${issuePaths}]`
    );
    return NextResponse.json(
      { error: 'Invalid webhook schema', details: parsed.error.issues },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const submittedAt = data.submittedAt || new Date().toISOString();
  const submissionId =
    data.submissionId ||
    `gforms_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;

  // 2. Durable deduplication check
  const alreadyStored = await assessmentLedgerRepository.existsByExternalSubmissionId(submissionId);
  if (alreadyStored) {
    return NextResponse.json({
      success: true,
      message: 'Duplicate submission already acknowledged',
      submissionId,
    });
  }

  // 3. Concurrency lock
  const lockKey = `${ASSESSMENT_CONFIG.webhook.lockPrefix}${submissionId}`;
  const isNew = await acquireIdempotencyLock(lockKey, ASSESSMENT_CONFIG.webhook.lockTtlSeconds);
  if (!isNew) {
    return NextResponse.json({
      success: true,
      message: 'Duplicate submission already acknowledged',
      submissionId,
    });
  }

  // 4. Normalize questions array
  const questions: Array<{ id: string; name: string; type: string; value: unknown }> = [];
  if (Array.isArray(data.answers)) {
    data.answers.forEach((ans, idx) => {
      questions.push({
        id: ans.id || `q_${idx + 1}`,
        name: ans.name || ans.title || `Question ${idx + 1}`,
        type: ans.type || 'text',
        value: ans.value,
      });
    });
  } else if (data.answers && typeof data.answers === 'object') {
    Object.entries(data.answers).forEach(([title, val], idx) => {
      const flattenedVal = Array.isArray(val) ? val.join(', ') : val;
      questions.push({
        id: `q_${idx + 1}`,
        name: title,
        type: 'text',
        value: flattenedVal,
      });
    });
  }

  // 5. Extract identity hints from answers if not explicitly passed
  let patientCode = data.patientCode;
  let patientPhone = data.patientPhone;
  let patientName = data.patientName;
  let patientEmail = data.patientEmail;
  let appointmentId = data.appointmentId;

  for (const q of questions) {
    const n = q.name.toLowerCase();
    const v = String(q.value ?? '').trim();
    if (!v) continue;

    if (!patientCode && (n.includes('كود') || n.includes('code') || n.includes('client id'))) {
      patientCode = v;
    } else if (!patientPhone && (n.includes('هاتف') || n.includes('phone') || n.includes('موبايل'))) {
      patientPhone = v;
    } else if (!patientName && (n.includes('اسم') || n.includes('name'))) {
      patientName = v;
    } else if (!patientEmail && (n.includes('بريد') || n.includes('email'))) {
      patientEmail = v;
    } else if (!appointmentId && (n.includes('موعد') || n.includes('حجز') || n.includes('appointment'))) {
      appointmentId = v;
    }
  }

  // 6. Execute ingestion pipeline
  try {
    const result = await ingestAssessmentAction({
      submissionId,
      formId: data.formId,
      formName: data.formName || 'Dietary Food Recall (72-Hour)',
      submittedAt,
      urlParameters: {
        code: patientCode,
        phone: patientPhone,
        name: patientName,
        email: patientEmail,
        appointment: appointmentId,
      },
      questions,
      rawPayload: bodyJson,
    });

    const elapsedMs = Date.now() - startTime;
    if (elapsedMs > 2000) {
      console.warn(
        `[Google Forms Webhook] Latency SLA warning: took ${elapsedMs}ms for submission ${submissionId}`
      );
    }

    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    await releaseIdempotencyLock(lockKey);
    console.error('[Google Forms Webhook] Ingestion error:', err);
    return NextResponse.json(
      {
        error: 'Internal ingestion error',
        details: err instanceof Error ? err.message : String(err),
      },
      { status: 500 }
    );
  }
}
