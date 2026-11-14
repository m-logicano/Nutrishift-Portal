import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { NextRequest } from 'next/server';
import { POST } from '@/app/api/webhooks/assessments/route';

vi.mock('@/lib/redis/idempotency', () => ({
  acquireIdempotencyLock: vi.fn(),
}));

vi.mock('@/modules/assessments/application/ingest-assessment.action', () => ({
  ingestAssessmentAction: vi.fn(),
}));

import { acquireIdempotencyLock } from '@/lib/redis/idempotency';
import { ingestAssessmentAction } from '@/modules/assessments/application/ingest-assessment.action';

describe('Assessment Webhook Ingestion & Idempotency (T014 / US1)', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env = { ...originalEnv };
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  const validPayload = {
    submissionId: 'sub_test_001',
    formId: 'evu5SnvQzaus',
    formName: '1 - Primary Assessment',
    submittedAt: '2026-11-11T10:00:00Z',
    urlParameters: {
      code: 'PAT-00100',
    },
    questions: [
      { id: 'kv37', name: 'الطول', type: 'Number', value: 175 },
      { id: 'juFLKPhHPwitQcn4PWtEFm', name: 'الوزن', type: 'Number', value: 70 },
    ],
  };

  it('rejects with 401 when signature is required and missing', async () => {
    process.env.FILLOUT_WEBHOOK_SECRET = 'secret_12345';

    const req = new NextRequest('http://localhost/api/webhooks/assessments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(validPayload),
    });

    const res = await POST(req);
    expect(res.status).toBe(401);
    const body = await res.json();
    expect(body.error).toContain('Missing webhook signature');
  });

  it('rejects with 401 when signature is invalid', async () => {
    process.env.FILLOUT_WEBHOOK_SECRET = 'secret_12345';

    const req = new NextRequest('http://localhost/api/webhooks/assessments', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-fillout-signature': 'wrong_secret_123',
      },
      body: JSON.stringify(validPayload),
    });

    const res = await POST(req);
    expect(res.status).toBe(401);
    const body = await res.json();
    expect(body.error).toContain('Invalid webhook signature');
  });

  it('accepts matching signature and invokes ingestion for new submission', async () => {
    process.env.FILLOUT_WEBHOOK_SECRET = 'secret_12345';
    vi.mocked(acquireIdempotencyLock).mockResolvedValue(true);
    vi.mocked(ingestAssessmentAction).mockResolvedValue({
      success: true,
      assessmentId: 'ASSESS-001',
      status: 'Submitted',
      patientId: 'PAT-00100',
      vitalsRecorded: true,
      message: 'Assessment linked successfully',
    });

    const req = new NextRequest('http://localhost/api/webhooks/assessments', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-webhook-secret': 'secret_12345',
      },
      body: JSON.stringify(validPayload),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.assessmentId).toBe('ASSESS-001');
    expect(acquireIdempotencyLock).toHaveBeenCalledWith('assessment-webhook:sub_test_001', 86400);
    expect(ingestAssessmentAction).toHaveBeenCalledTimes(1);
  });

  it('returns 200 OK acknowledging duplicate without calling ingestion when lock is not acquired', async () => {
    vi.mocked(acquireIdempotencyLock).mockResolvedValue(false);

    const req = new NextRequest('http://localhost/api/webhooks/assessments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(validPayload),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.message).toContain('Duplicate submission already acknowledged');
    expect(ingestAssessmentAction).not.toHaveBeenCalled();
  });

  it('returns 400 when payload schema is invalid', async () => {
    const invalidPayload = { invalidField: true };

    const req = new NextRequest('http://localhost/api/webhooks/assessments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(invalidPayload),
    });

    const res = await POST(req);
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toContain('Invalid webhook schema');
  });
});
