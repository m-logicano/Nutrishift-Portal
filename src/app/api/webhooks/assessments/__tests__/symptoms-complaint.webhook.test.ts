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

const SYMPTOMS_PAYLOAD = {
  submissionId: 'sub_symptoms_001',
  formId: 'aevNFNY2Gcus',
  formName: '3-Symptoms Complaint Form',
  submittedAt: '2026-11-22T03:30:00Z',
  urlParameters: {
    code: 'PAT-00100',
    appointment: 'APT-2026-0088',
    phone: '01012345678',
    name: 'محمود أحمد',
  },
  questions: [
    { id: 'q_symptom_1', name: 'الشكوى الأولى', type: 'ShortAnswer', value: 'ألم مستمر في المعدة' },
    { id: 'q_severity_1', name: 'شدة الشكوى الأولى', type: 'Scale', value: 8 },
    { id: 'q_duration_1', name: 'المدة', type: 'ShortAnswer', value: '3 أسابيع' },
    { id: 'q_symptom_2', name: 'الشكوى الثانية', type: 'ShortAnswer', value: 'إرهاق وخمول' },
    { id: 'q_severity_2', name: 'شدة الشكوى الثانية', type: 'Scale', value: 5 },
    { id: 'q_symptom_3', name: 'الشكوى الثالثة', type: 'ShortAnswer', value: 'أرق ليلي' },
    { id: 'q_severity_3', name: 'شدة الشكوى الثالثة', type: 'Scale', value: 7 },
  ],
};

describe('POST /api/webhooks/assessments — 3-Symptoms Complaint Form Integration', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    vi.clearAllMocks();
    process.env = { ...originalEnv, NODE_ENV: 'test', FILLOUT_WEBHOOK_SECRET: 'test-secret-123' };
    mockExistsByExternalId.mockResolvedValue(false);
    mockAcquireLock.mockResolvedValue(true);
    mockReleaseLock.mockResolvedValue(undefined);
    mockIngestAssessment.mockResolvedValue({
      success: true,
      assessmentId: 'uuid-symptoms-1',
      status: 'Submitted',
      patientId: 'PAT-00100',
      vitalsRecorded: false,
      message: 'Assessment linked and synced cleanly',
    });
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  it('accepts and processes valid 3-Symptoms Complaint webhook payload', async () => {
    const rawBody = JSON.stringify(SYMPTOMS_PAYLOAD);
    const signature = signBody(rawBody, 'test-secret-123');

    const req = new NextRequest('http://localhost:3000/api/webhooks/assessments', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-fillout-signature': signature,
      },
      body: rawBody,
    });

    const res = await POST(req);
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.success).toBe(true);
    expect(json.assessmentId).toBe('uuid-symptoms-1');
    expect(mockIngestAssessment).toHaveBeenCalledTimes(1);
    expect(mockIngestAssessment).toHaveBeenCalledWith(
      expect.objectContaining({
        submissionId: 'sub_symptoms_001',
        formId: 'aevNFNY2Gcus',
        formName: '3-Symptoms Complaint Form',
        urlParameters: expect.objectContaining({
          code: 'PAT-00100',
          appointment: 'APT-2026-0088',
        }),
      })
    );
  });

  it('deduplicates duplicate submissions via MariaDB durable check', async () => {
    mockExistsByExternalId.mockResolvedValue(true);

    const rawBody = JSON.stringify(SYMPTOMS_PAYLOAD);
    const signature = signBody(rawBody, 'test-secret-123');

    const req = new NextRequest('http://localhost:3000/api/webhooks/assessments', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-fillout-signature': signature,
      },
      body: rawBody,
    });

    const res = await POST(req);
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.message).toContain('Duplicate submission already acknowledged');
    expect(mockIngestAssessment).not.toHaveBeenCalled();
  });

  it('releases idempotency lock when ingestion throws an unexpected error', async () => {
    mockIngestAssessment.mockRejectedValue(new Error('Database connection failed'));

    const rawBody = JSON.stringify(SYMPTOMS_PAYLOAD);
    const signature = signBody(rawBody, 'test-secret-123');

    const req = new NextRequest('http://localhost:3000/api/webhooks/assessments', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-fillout-signature': signature,
      },
      body: rawBody,
    });

    const res = await POST(req);
    expect(res.status).toBe(500);
    expect(mockReleaseLock).toHaveBeenCalledWith('assessment-webhook:sub_symptoms_001');
  });
});
