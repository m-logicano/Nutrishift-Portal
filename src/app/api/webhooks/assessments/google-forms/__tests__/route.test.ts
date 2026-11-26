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

import { POST, verifyGoogleFormsWebhookSecret } from '../route';

describe('POST /api/webhooks/assessments/google-forms', () => {
  const originalEnv = { ...process.env };
  const TEST_SECRET = 'gforms-secret-1234567890abcdef12345678';

  beforeEach(() => {
    vi.clearAllMocks();
    process.env = { ...originalEnv, NODE_ENV: 'test', GOOGLE_FORMS_WEBHOOK_SECRET: TEST_SECRET };
    mockExistsByExternalId.mockResolvedValue(false);
    mockAcquireLock.mockResolvedValue(true);
    mockIngestAssessment.mockResolvedValue({
      success: true,
      assessmentId: 'assm-gforms-001',
      status: 'Submitted',
      patientId: 'PAT-2026-00004',
      vitalsRecorded: true,
      message: 'Assessment linked and synced cleanly',
    });
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  describe('Secret Verification', () => {
    it('fails with 401 when secret is missing or invalid', async () => {
      const req = new NextRequest('http://localhost:3000/api/webhooks/assessments/google-forms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ formId: 'nutrishift-food-recall-72h' }),
      });

      const res = await POST(req);
      expect(res.status).toBe(401);
      const json = await res.json();
      expect(json.error).toBe('Missing webhook secret');
    });

    it('fails closed with 500 when GOOGLE_FORMS_WEBHOOK_SECRET is unset in production', () => {
      delete process.env.GOOGLE_FORMS_WEBHOOK_SECRET;
      const result = verifyGoogleFormsWebhookSecret('some-secret', undefined, false);
      expect(result.valid).toBe(false);
      expect(result.httpStatus).toBe(500);
      expect(result.reason).toContain('not configured');
    });

    it('accepts secret via x-google-forms-secret header', async () => {
      const req = new NextRequest('http://localhost:3000/api/webhooks/assessments/google-forms', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-google-forms-secret': TEST_SECRET,
        },
        body: JSON.stringify({
          submissionId: 'sub_gf_001',
          patientCode: 'PAT-2026-00004',
          patientPhone: '+201099887766',
          patientName: 'Mariam Hassan',
          answers: [{ title: 'الاسم بالكامل', value: 'Mariam Hassan' }],
        }),
      });

      const res = await POST(req);
      expect(res.status).toBe(200);
      expect(mockIngestAssessment).toHaveBeenCalledWith(
        expect.objectContaining({
          submissionId: 'sub_gf_001',
          formId: 'nutrishift-food-recall-72h',
          urlParameters: expect.objectContaining({
            code: 'PAT-2026-00004',
            phone: '+201099887766',
            name: 'Mariam Hassan',
          }),
        })
      );
    });

    it('accepts secret via query string ?secret=...', async () => {
      const req = new NextRequest(
        `http://localhost:3000/api/webhooks/assessments/google-forms?secret=${TEST_SECRET}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            submissionId: 'sub_gf_query_001',
            patientCode: 'PAT-2026-00004',
          }),
        }
      );

      const res = await POST(req);
      expect(res.status).toBe(200);
    });
  });

  describe('Payload Parsing & Question Normalization', () => {
    it('normalizes dictionary answers from Google Sheet namedValues', async () => {
      const req = new NextRequest('http://localhost:3000/api/webhooks/assessments/google-forms', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-google-forms-secret': TEST_SECRET,
        },
        body: JSON.stringify({
          submissionId: 'sub_dict_01',
          answers: {
            'الاسم بالكامل': ['Mariam Hassan'],
            'رقم الهاتف': ['+201099887766'],
            'كود العميل (إن وجد)': ['PAT-2026-00004'],
            '🗓️ اليوم الأول - احكي لنا أكلت وشربت إيه بالتفصيل': ['بيض وجبنة وعيش'],
          },
        }),
      });

      const res = await POST(req);
      expect(res.status).toBe(200);

      expect(mockIngestAssessment).toHaveBeenCalledWith(
        expect.objectContaining({
          urlParameters: expect.objectContaining({
            code: 'PAT-2026-00004',
            phone: '+201099887766',
            name: 'Mariam Hassan',
          }),
          questions: expect.arrayContaining([
            expect.objectContaining({
              name: 'الاسم بالكامل',
              value: 'Mariam Hassan',
            }),
            expect.objectContaining({
              name: '🗓️ اليوم الأول - احكي لنا أكلت وشربت إيه بالتفصيل',
              value: 'بيض وجبنة وعيش',
            }),
          ]),
        })
      );
    });
  });

  describe('Deduplication & Locking', () => {
    it('returns 200 Duplicate if submission already stored in ledger', async () => {
      mockExistsByExternalId.mockResolvedValue(true);

      const req = new NextRequest('http://localhost:3000/api/webhooks/assessments/google-forms', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-google-forms-secret': TEST_SECRET,
        },
        body: JSON.stringify({ submissionId: 'already_existing_sub' }),
      });

      const res = await POST(req);
      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json.message).toContain('Duplicate submission already acknowledged');
      expect(mockIngestAssessment).not.toHaveBeenCalled();
    });

    it('releases Redis lock if ingestion throws an error', async () => {
      mockIngestAssessment.mockRejectedValue(new Error('Ingestion DB error'));

      const req = new NextRequest('http://localhost:3000/api/webhooks/assessments/google-forms', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-google-forms-secret': TEST_SECRET,
        },
        body: JSON.stringify({ submissionId: 'sub_fail_01' }),
      });

      const res = await POST(req);
      expect(res.status).toBe(500);
      expect(mockReleaseLock).toHaveBeenCalledWith('assessment-webhook:sub_fail_01');
    });
  });
});
