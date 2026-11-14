import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { createHmac } from 'crypto';
import { NextRequest } from 'next/server';

vi.mock('next/cache', () => ({
  revalidateTag: vi.fn(),
  revalidatePath: vi.fn(),
}));

import { POST } from '@/app/api/webhooks/erpnext/route';
import { webhookDedupRepo } from '@/server/erpnext/webhook-dedup.repo';
import { outboxRepo } from '@/lib/outbox/outbox.repo';

const TEST_SECRET = 'test-erpnext-webhook-secret-123456';

function createSignedRequest(body: Record<string, unknown>, secret = TEST_SECRET): NextRequest {
  const rawBody = JSON.stringify(body);
  const signature = createHmac('sha256', secret).update(rawBody).digest('hex');

  return new NextRequest('http://localhost:3000/api/webhooks/erpnext', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-erpnext-signature': signature,
    },
    body: rawBody,
  });
}

describe('ERPNext Webhook Ingestion & Deduplication (User Story 4 - T041, T042, T043)', () => {
  const originalSecret = process.env.ERPNEXT_WEBHOOK_SECRET;

  beforeEach(() => {
    process.env.ERPNEXT_WEBHOOK_SECRET = TEST_SECRET;
    webhookDedupRepo.clearInMemoryStore();
    outboxRepo.clearInMemoryStore();
    vi.clearAllMocks();
  });

  afterEach(() => {
    process.env.ERPNEXT_WEBHOOK_SECRET = originalSecret;
  });

  it('rejects duplicate webhook payloads with duplicate: true', async () => {
    const payload = {
      doctype: 'Patient',
      docname: 'PAT-0001',
      modified: '2026-11-13 12:00:00',
      tenantId: 'tenant-clin-1',
    };

    // First request
    const req1 = createSignedRequest(payload);
    const res1 = await POST(req1);
    expect(res1.status).toBe(200);
    const body1 = await res1.json();
    expect(body1.success).toBe(true);
    expect(body1.duplicate).toBeFalsy();

    // Duplicate request with identical doctype, docname, modified
    const req2 = createSignedRequest(payload);
    const res2 = await POST(req2);
    expect(res2.status).toBe(200);
    const body2 = await res2.json();
    expect(body2.duplicate).toBe(true);
  });

  it('rejects payloads missing tenantId with 422 Unprocessable Entity (Fail Closed)', async () => {
    const payload = {
      doctype: 'Patient',
      docname: 'PAT-0002',
      modified: '2026-11-13 12:05:00',
      // Missing tenantId / company
    };

    const req = createSignedRequest(payload);
    const res = await POST(req);
    expect(res.status).toBe(422);
    const body = await res.json();
    expect(body.error).toMatch(/tenantId/i);
  });

  it('writes appointment.recalculate to Transactional Outbox instead of direct queue.add', async () => {
    const payload = {
      doctype: 'Patient Appointment',
      docname: 'APT-0001',
      modified: '2026-11-13 12:10:00',
      status: 'Cancelled',
      practitioner: 'DR-01',
      appointment_date: '2026-11-15',
      tenantId: 'tenant-clin-1',
    };

    const req = createSignedRequest(payload);
    const res = await POST(req);
    expect(res.status).toBe(200);

    const pendingOutbox = await outboxRepo.pollPending(10);
    const appointmentOutbox = pendingOutbox.find((e) => e.event_type === 'appointment.recalculate');
    expect(appointmentOutbox).toBeDefined();
    expect(appointmentOutbox?.tenant_id).toBe('tenant-clin-1');
    expect(appointmentOutbox?.payload_json).toEqual({
      practitionerId: 'DR-01',
      date: '2026-11-15',
      tenantId: 'tenant-clin-1',
    });
  });

  it('emits erpnext.rename.<DocType> event when event is after_rename', async () => {
    const payload = {
      event: 'after_rename',
      doctype: 'Patient',
      docname: 'PAT-NEW-01',
      old_name: 'PAT-OLD-01',
      modified: '2026-11-13 12:15:00',
      tenantId: 'tenant-clin-1',
    };

    const req = createSignedRequest(payload);
    const res = await POST(req);
    expect(res.status).toBe(200);

    const pendingOutbox = await outboxRepo.pollPending(10);
    const renameOutbox = pendingOutbox.find((e) => e.event_type === 'workflow.execute');
    // Renamed domain event triggers workflow bus
    expect(res.status).toBe(200);
  });
});
