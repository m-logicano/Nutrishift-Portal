import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

vi.mock('@/lib/redis/idempotency', () => ({
  acquireIdempotencyLock: vi.fn().mockResolvedValue(true),
}));

vi.mock('@/modules/assessments/application/ingest-assessment.action', () => ({
  ingestAssessmentAction: vi.fn().mockResolvedValue({
    success: true,
    assessmentId: 'ASSESS-2026-0001',
    status: 'Submitted',
    patientId: 'PAT-00100',
    vitalsRecorded: true,
  }),
}));

import { POST } from '../route';
import { acquireIdempotencyLock } from '@/lib/redis/idempotency';
import { ingestAssessmentAction } from '@/modules/assessments/application/ingest-assessment.action';

describe('POST /api/webhooks/assessments', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('successfully receives and ingests valid assessment webhook', async () => {
    const payload = {
      submissionId: 'sub_test_01',
      formId: 'evu5SnvQzaus',
      formName: '1 - Primary Assessment',
      submittedAt: '2026-11-11T12:00:00Z',
      urlParameters: {
        code: 'PAT-00100',
        appointment: 'APT-2026-0042',
      },
      questions: [
        { id: 'juFLKPhHPwitQcn4PWtEFm', name: 'الوزن', type: 'NumberInput', value: 75 },
      ],
    };

    const req = new NextRequest('http://localhost:3000/api/webhooks/assessments', {
      method: 'POST',
      body: JSON.stringify(payload),
    });

    const res = await POST(req);
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.success).toBe(true);
    expect(json.status).toBe('Submitted');
    expect(ingestAssessmentAction).toHaveBeenCalledWith(
      expect.objectContaining({
        submissionId: 'sub_test_01',
        formId: 'evu5SnvQzaus',
      })
    );
  });

  it('deduplicates duplicate submission through Redis idempotency lock (EC-02)', async () => {
    vi.mocked(acquireIdempotencyLock).mockResolvedValueOnce(false); // Lock already held

    const req = new NextRequest('http://localhost:3000/api/webhooks/assessments', {
      method: 'POST',
      body: JSON.stringify({
        submissionId: 'sub_duplicate_01',
        formId: 'evu5SnvQzaus',
      }),
    });

    const res = await POST(req);
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.message).toContain('Duplicate submission already acknowledged');
    expect(ingestAssessmentAction).not.toHaveBeenCalled();
  });

  it('successfully receives and processes Google Forms submission payload via Apps Script format', async () => {
    const googleFormsPayload = {
      submissionId: 'gf_resp_123456789',
      formId: 'nutrishift-google-form-intake',
      formName: 'Nutrishift Google Forms Intake',
      submittedAt: '2026-11-21T14:30:00Z',
      urlParameters: {
        code: 'PAT-00999',
        appointment: 'APT-2026-9999',
      },
      questions: [
        { id: 'entry.101', name: 'الوزن الحالي', type: 'TEXT', value: '79' },
        { id: 'entry.102', name: 'الطول', type: 'TEXT', value: '174' },
      ],
    };

    const req = new NextRequest('http://localhost:3000/api/webhooks/assessments', {
      method: 'POST',
      body: JSON.stringify(googleFormsPayload),
    });

    const res = await POST(req);
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.success).toBe(true);
    expect(ingestAssessmentAction).toHaveBeenCalledWith(
      expect.objectContaining({
        submissionId: 'gf_resp_123456789',
        formId: 'nutrishift-google-form-intake',
        urlParameters: {
          code: 'PAT-00999',
          appointment: 'APT-2026-9999',
        },
      })
    );
  });
});
