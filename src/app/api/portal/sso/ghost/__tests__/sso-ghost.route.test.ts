import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import type { Session } from 'next-auth';

vi.mock('@/auth', () => ({
  auth: vi.fn(),
}));

vi.mock('@/lib/ghost/sso', () => ({
  buildGhostSSOUrl: vi.fn().mockResolvedValue('https://nutri-shift.com/ghost/signin?token=mock_token&r=/free-books/'),
}));

vi.mock('@/modules/auth/infrastructure/portal-revocation.repo', () => ({
  isPortalAccountRevoked: vi.fn().mockResolvedValue(false),
}));

import { GET } from '../route';
import { auth } from '@/auth';
import { buildGhostSSOUrl } from '@/lib/ghost/sso';

describe('GET /api/portal/sso/ghost', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns 401 if user is not authenticated', async () => {
    (auth as unknown as ReturnType<typeof vi.fn>).mockResolvedValueOnce(null);

    const req = new NextRequest('http://localhost:3000/api/portal/sso/ghost');
    const res = await GET(req);

    expect(res.status).toBe(401);
  });

  it('redirects logged-in Customer to Ghost member magic URL with destination path', async () => {
    (auth as unknown as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      user: {
        id: 'user_123',
        email: 'customer@example.com',
        name: 'سارة أحمد',
        role: 'customer',
        kind: 'customer',
        patient_id: '',
        customer_id: 'CUST-0099',
        ghost_member_id: 'ghost_mem_123',
      },
      expires: '2026-12-31',
    } as unknown as Session);

    const req = new NextRequest('http://localhost:3000/api/portal/sso/ghost?destination=/free-books/');
    const res = await GET(req);

    expect(res.status).toBe(302);
    expect(res.headers.get('Location')).toContain('https://nutri-shift.com/ghost/signin');
    expect(buildGhostSSOUrl).toHaveBeenCalledWith('customer@example.com', 'سارة أحمد', '/free-books/');
  });
});
