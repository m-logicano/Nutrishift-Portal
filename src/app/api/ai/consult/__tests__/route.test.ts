import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  requireAuth: vi.fn(),
  resolveAuthorizedTenantId: vi.fn(),
  checkAiQuota: vi.fn(),
  getPatientProfile: vi.fn(),
  getPatientVitalSigns: vi.fn(),
  streamConsultation: vi.fn(),
}));

vi.mock('@/lib/auth/guards', () => ({ requireAuth: mocks.requireAuth }));
vi.mock('@/modules/tenants/application/resolve-authorized-tenant', () => ({
  resolveAuthorizedTenantId: mocks.resolveAuthorizedTenantId,
}));
vi.mock('@/modules/ai/quota', () => ({ checkAiQuota: mocks.checkAiQuota }));
vi.mock('@/lib/erpnext/services', () => ({
  getPatientProfile: mocks.getPatientProfile,
  getPatientVitalSigns: mocks.getPatientVitalSigns,
}));
vi.mock('@/modules/ai/application/clinical-consultation.service', () => ({
  clinicalConsultationService: { streamConsultation: mocks.streamConsultation },
}));

import { POST } from '../route';

describe('POST /api/ai/consult', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireAuth.mockResolvedValue({
      patientId: 'PAT-01',
      userId: 'usr-1',
      role: 'vip',
      name: 'Nadia',
    });
    mocks.resolveAuthorizedTenantId.mockResolvedValue({
      tenantId: 'nutrishift',
      source: 'server_default',
    });
    mocks.checkAiQuota.mockResolvedValue({
      allowed: true,
      remaining: 900,
      resetAt: new Date(Date.now() + 3600_000),
    });
    mocks.getPatientProfile.mockResolvedValue({ patient_name: 'Nadia', sex: 'Female' });
    mocks.getPatientVitalSigns.mockResolvedValue([{ weight: 70, bmi: 24.5 }]);
    mocks.streamConsultation.mockResolvedValue(
      new ReadableStream({
        start(ctrl) {
          ctrl.enqueue(new TextEncoder().encode('data: {"text":"Salam"}\n\ndata: [DONE]\n\n'));
          ctrl.close();
        },
      })
    );
  });

  it('resolves authorized tenant without trusting spoofed x-tenant-id header and streams SSE frames', async () => {
    const req = new NextRequest('http://localhost/api/ai/consult', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-tenant-id': 'evil-other-clinic',
      },
      body: JSON.stringify({ prompt: 'What is my ideal protein intake?' }),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toContain('text/event-stream');
    expect(mocks.streamConsultation).toHaveBeenCalledWith(
      expect.objectContaining({
        tenantId: 'nutrishift',
        userId: 'usr-1',
        prompt: 'What is my ideal protein intake?',
      })
    );
    const bodyText = await res.text();
    expect(bodyText).toContain('data: {"text":"Salam"}');
    expect(bodyText).toContain('data: [DONE]');
  });

  it('returns 429 when Redis daily token quota is exceeded', async () => {
    mocks.checkAiQuota.mockResolvedValue({
      allowed: false,
      remaining: 0,
      resetAt: new Date(Date.now() + 3600_000),
    });

    const req = new NextRequest('http://localhost/api/ai/consult', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt: 'Hello' }),
    });

    const res = await POST(req);
    expect(res.status).toBe(429);
    expect(mocks.streamConsultation).not.toHaveBeenCalled();
  });
});
