import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  resolveOccupationActor: vi.fn(),
  listOccupations: vi.fn(),
  getRequiredDefaultTenantId: vi.fn(() => 'tenant-1'),
}));

vi.mock('server-only', () => ({}));
vi.mock('@/config/communications', () => ({
  getRequiredDefaultTenantId: mocks.getRequiredDefaultTenantId,
}));
vi.mock('@/modules/occupations/application/occupation-auth', () => ({
  resolveOccupationActor: mocks.resolveOccupationActor,
}));
vi.mock('@/modules/occupations/application/occupation.service', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('@/modules/occupations/application/occupation.service')>();
  return {
    ...actual,
    listOccupations: mocks.listOccupations,
  };
});

import { OCCUPATION_CONFIG } from '@/config/occupations';
import { OccupationSearchValidationError } from '@/modules/occupations/application/occupation.service';
import { GET } from '../route';

describe('GET /api/occupations', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns 401 JSON when unauthenticated (no HTML redirect)', async () => {
    mocks.resolveOccupationActor.mockResolvedValueOnce({
      ok: false,
      reason: 'unauthenticated',
    });

    const res = await GET(new NextRequest('http://localhost:3001/api/occupations'));
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: 'Authentication required' });
  });

  it('returns 200 with filtered items and private no-store header', async () => {
    mocks.resolveOccupationActor.mockResolvedValueOnce({
      ok: true,
      actor: { userId: 'u1', email: 'a@b.com', kind: 'staff', role: 'admin' },
    });
    const fakeItems = [
      {
        id: 'occ_1',
        labelAr: 'مهندس برمجيات',
        labelEn: 'Software Engineer',
        category: 'engineering_tech',
        sortOrder: 70,
        isSystemDefault: true,
      },
    ];
    mocks.listOccupations.mockResolvedValueOnce(fakeItems);

    const res = await GET(
      new NextRequest(`http://localhost:3001${OCCUPATION_CONFIG.api.search('software')}`)
    );

    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('private, no-store');
    expect(mocks.listOccupations).toHaveBeenCalledWith('tenant-1', 'software');
    expect(await res.json()).toEqual({ items: fakeItems });
  });

  it('returns 400 when search query exceeds validation limit', async () => {
    mocks.resolveOccupationActor.mockResolvedValueOnce({
      ok: true,
      actor: { userId: 'u1', email: 'a@b.com', kind: 'portal', role: 'free' },
    });
    mocks.listOccupations.mockRejectedValueOnce(new OccupationSearchValidationError('Too long'));

    const res = await GET(new NextRequest('http://localhost:3001/api/occupations?search=xxx'));
    expect(res.status).toBe(400);
  });

  it('fails loud with 500 JSON when database read fails', async () => {
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    mocks.resolveOccupationActor.mockResolvedValueOnce({
      ok: true,
      actor: { userId: 'u1', email: 'a@b.com', kind: 'staff', role: 'receptionist' },
    });
    mocks.listOccupations.mockRejectedValueOnce(new Error('MariaDB down'));

    const res = await GET(new NextRequest('http://localhost:3001/api/occupations'));
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: 'MariaDB down' });
    errSpy.mockRestore();
  });
});
