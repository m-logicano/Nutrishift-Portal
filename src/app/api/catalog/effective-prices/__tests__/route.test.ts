import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

const mockResolve = vi.fn();
const mockAuth = vi.fn();

vi.mock('@/lib/catalog/effective-pricing.service', () => ({
  resolveEffectiveCatalogPricing: (...args: unknown[]) => mockResolve(...args),
}));

vi.mock('@/auth', () => ({
  auth: () => mockAuth(),
}));

import { GET } from '../route';

describe('GET /api/catalog/effective-prices', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns 400 for malformed date query param', async () => {
    const req = new NextRequest('http://localhost/api/catalog/effective-prices?date=23-12-2026');
    const res = await GET(req);
    expect(res.status).toBe(400);
  });

  it('returns JSON 401 when channel=staff without authenticated session', async () => {
    mockAuth.mockResolvedValueOnce(null);
    const req = new NextRequest(
      'http://localhost/api/catalog/effective-prices?date=2026-12-25&channel=staff'
    );
    const res = await GET(req);
    expect(res.status).toBe(401);
  });

  it('enforces publicOnly=true for public channel and returns resolved services', async () => {
    mockResolve.mockResolvedValueOnce({
      targetDate: '2026-12-25',
      currency: 'EGP',
      services: [{ id: 'new_visit', effective_rate_egp: 400, original_rate_egp: 500 }],
    });

    const req = new NextRequest(
      'http://localhost/api/catalog/effective-prices?date=2026-12-25&practitionerId=DR-1&channel=public'
    );
    const res = await GET(req);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.services).toHaveLength(1);
    expect(mockResolve).toHaveBeenCalledWith({
      targetDate: '2026-12-25',
      practitionerId: 'DR-1',
      currency: 'EGP',
      publicOnly: true,
    });
  });
});
