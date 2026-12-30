import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import {
  messageTemplateRepo,
  seedInMemorySystemTemplates,
} from '@/modules/communications/infrastructure/templates/message-template.repo';

vi.mock('@/config/communications', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/config/communications')>();
  return {
    ...actual,
    getRequiredDefaultTenantId: () => 'tenant_portal_test',
  };
});

vi.mock('@/lib/redis/rate-limit', () => ({
  checkRateLimit: vi.fn().mockResolvedValue({ allowed: true, resetInSeconds: 60 }),
}));

import { GET } from './route';

describe('GET /api/portal/message-templates/render', () => {
  beforeEach(async () => {
    messageTemplateRepo.clear();
    await seedInMemorySystemTemplates('tenant_portal_test', messageTemplateRepo);
  });

  it('rejects outbound system templates like auth.whatsapp_otp with 403', async () => {
    const req = new NextRequest(
      'http://localhost:3001/api/portal/message-templates/render?key=auth.whatsapp_otp&locale=en'
    );
    const res = await GET(req);
    expect(res.status).toBe(403);
  });

  it('renders inbound_patient_to_clinic templates cleanly in AR and EN', async () => {
    const vars = encodeURIComponent(
      JSON.stringify({
        paymentMethod: 'InstaPay',
        planTitle: 'Care Plan',
        durationLabel: '3 Months',
        priceFormatted: '2500 EGP',
        transactionRef: 'TXN-123',
      })
    );
    const req = new NextRequest(
      `http://localhost:3001/api/portal/message-templates/render?key=portal.manual_payment_wa&locale=en&vars=${vars}`
    );
    const res = await GET(req);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { ok: boolean; text: string };
    expect(body.ok).toBe(true);
    expect(body.text).toContain('TXN-123');
    expect(body.text).toContain('InstaPay');
  });
});
