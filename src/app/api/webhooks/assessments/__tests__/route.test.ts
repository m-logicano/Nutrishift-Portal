import { createHmac } from 'node:crypto';
import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const {
  mockAcquireLock,
  mockReleaseLock,
  mockExistsByExternalId,
  mockIngestAssessment,
} = vi.hoisted(() => ({
  mockAcquireLock: vi.fn(),
  mockReleaseLock: vi.fn(),
  mockExistsByExternalId: vi.fn(),
  mockIngestAssessment: vi.fn(),
}));

vi.mock('@/lib/redis/idempotency', () => ({
  acquireIdempotencyLock: mockAcquireLock,
  releaseIdempotencyLock: mockReleaseLock,
}));

vi.mock('@/modules/assessments/infrastructure/repositories/assessment-ledger.repo', () => ({
  assessmentLedgerRepository: {
    existsByExternalSubmissionId: mockExistsByExternalId,
  },
}));

vi.mock('@/modules/assessments/application/ingest-assessment.action', () => ({
  ingestAssessmentAction: mockIngestAssessment,
}));

import { POST } from '../route';

function signBody(body: string, secret: string): string {
  return createHmac('sha256', secret).update(body, 'utf8').digest('hex');
}

const VALID_PAYLOAD = {
  submissionId: 'sub_sec_001',
  formId: 'evu5SnvQzaus',
  formName: '1 - Primary Assessment',
  submittedAt: '2026-11-11T12:00:00Z',
  urlParameters: {
    code: 'PAT-00100',
    appointment: 'APT-2026-0042',
  },
  questions: [
    { id: 'juFLKPhHPwitQcn4PWtEFm', name: 'الوزن الحالي', type: 'NumberInput', value: 78 },
    { id: 'kv37', name: 'الطول', type: 'NumberInput', value: 170 },
  ],
};

describe('POST /api/webhooks/assessments — Fail-Closed Security & Retry Safety', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    vi.clearAllMocks();
    process.env = { ...originalEnv, NODE_ENV: 'test' };
    delete process.env.FILLOUT_WEBHOOK_SECRET;
    mockExistsByExternalId.mockResolvedValue(false);
    mockAcquireLock.mockResolvedValue(true);
    mockReleaseLock.mockResolvedValue(undefined);
    mockIngestAssessment.mockResolvedValue({
      success: true,
      assessmentId: 'uuid-assess-1',
      status: 'Submitted',
      patientId: 'PAT-00100',
      vitalsRecorded: true,
    });
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  it('fails closed with HTTP 500 when FILLOUT_WEBHOOK_SECRET is unset outside test env', async () => {
    (process.env as Record<string, string | undefined>).NODE_ENV = 'production';
    delete process.env.FILLOUT_WEBHOOK_SECRET;

    const rawBody = JSON.stringify(VALID_PAYLOAD);
    const req = new NextRequest('http://localhost:3000/api/webhooks/assessments', {
      method: 'POST',
      body: rawBody,
    });

    const res = await POST(req);
    const json = await res.json();

    expect(res.status).toBe(500);
    expect(json.error).toMatch(/secret/i);
    expect(mockAcquireLock).not.toHaveBeenCalled();
    expect(mockIngestAssessment).not.toHaveBeenCalled();
  });

  it('rejects requests with HTTP 401 when raw-body HMAC x-fillout-signature is invalid or tampered', async () => {
    process.env.FILLOUT_WEBHOOK_SECRET = 'fillout-prod-secret-xyz';
    const signedBody = JSON.stringify(VALID_PAYLOAD);
    const tamperedBody = JSON.stringify({ ...VALID_PAYLOAD, submissionId: 'sub_tampered' });
    const sigForOriginal = signBody(signedBody, process.env.FILLOUT_WEBHOOK_SECRET);

    const req = new NextRequest('http://localhost:3000/api/webhooks/assessments', {
      method: 'POST',
      headers: {
        'x-fillout-signature': sigForOriginal,
        'content-type': 'application/json',
      },
      body: tamperedBody,
    });

    const res = await POST(req);
    const json = await res.json();

    expect(res.status).toBe(401);
    expect(json.error).toMatch(/signature/i);
    expect(mockAcquireLock).not.toHaveBeenCalled();
    expect(mockIngestAssessment).not.toHaveBeenCalled();
  });

  it('accepts valid sha256= prefixed HMAC signature over exact raw body', async () => {
    process.env.FILLOUT_WEBHOOK_SECRET = 'fillout-prod-secret-xyz';
    const rawBody = JSON.stringify(VALID_PAYLOAD);
    const sig = `sha256=${signBody(rawBody, process.env.FILLOUT_WEBHOOK_SECRET)}`;

    const req = new NextRequest('http://localhost:3000/api/webhooks/assessments', {
      method: 'POST',
      headers: {
        'x-fillout-signature': sig,
        'content-type': 'application/json',
      },
      body: rawBody,
    });

    const res = await POST(req);
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.success).toBe(true);
    expect(mockIngestAssessment).toHaveBeenCalledTimes(1);
  });

  it('releases Redis idempotency lock when ingestion throws 500 so subsequent retry succeeds with 200', async () => {
    process.env.FILLOUT_WEBHOOK_SECRET = 'fillout-prod-secret-xyz';
    const rawBody = JSON.stringify({ ...VALID_PAYLOAD, submissionId: 'sub_retry_01' });
    const sig = signBody(rawBody, process.env.FILLOUT_WEBHOOK_SECRET);

    mockIngestAssessment
      .mockRejectedValueOnce(new Error('Transient MariaDB timeout'))
      .mockResolvedValueOnce({
        success: true,
        assessmentId: 'uuid-assess-retry',
        status: 'Submitted',
        patientId: 'PAT-00100',
        vitalsRecorded: true,
      });

    const firstReq = new NextRequest('http://localhost:3000/api/webhooks/assessments', {
      method: 'POST',
      headers: { 'x-fillout-signature': sig },
      body: rawBody,
    });
    const firstRes = await POST(firstReq);
    expect(firstRes.status).toBe(500);
    expect(mockReleaseLock).toHaveBeenCalledWith('assessment-webhook:sub_retry_01');

    const retryReq = new NextRequest('http://localhost:3000/api/webhooks/assessments', {
      method: 'POST',
      headers: { 'x-fillout-signature': sig },
      body: rawBody,
    });
    const retryRes = await POST(retryReq);
    const retryJson = await retryRes.json();

    expect(retryRes.status).toBe(200);
    expect(retryJson.assessmentId).toBe('uuid-assess-retry');
    expect(mockIngestAssessment).toHaveBeenCalledTimes(2);
  });

  it('returns 200 duplicate acknowledgement via MariaDB dedup check even when Redis cache misses', async () => {
    mockExistsByExternalId.mockResolvedValueOnce(true);

    const rawBody = JSON.stringify({ ...VALID_PAYLOAD, submissionId: 'sub_mariadb_dup' });
    const req = new NextRequest('http://localhost:3000/api/webhooks/assessments', {
      method: 'POST',
      body: rawBody,
    });

    const res = await POST(req);
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.success).toBe(true);
    expect(json.message).toContain('Duplicate submission already acknowledged');
    expect(mockAcquireLock).not.toHaveBeenCalled();
    expect(mockIngestAssessment).not.toHaveBeenCalled();
  });

  it('acknowledges Fillout Test button sample payload (empty submission.submissionId) with 200 without ingesting', async () => {
    const testButtonPayload = {
      formId: 'evu5SnvQzaus',
      formName: '1 -Primary assessment survey',
      submission: {
        submissionId: '',
        submissionTime: '2026-11-25T15:22:43.058Z',
        questions: [],
        urlParameters: [],
      },
    };

    const req = new NextRequest('http://localhost:3000/api/webhooks/assessments', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(testButtonPayload),
    });

    const res = await POST(req);
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.success).toBe(true);
    expect(json.message).toContain('verified successfully');
    expect(mockAcquireLock).not.toHaveBeenCalled();
    expect(mockIngestAssessment).not.toHaveBeenCalled();
  });
});
