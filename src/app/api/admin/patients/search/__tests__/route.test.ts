import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { PATIENT_SEARCH_CONFIG } from '@/config/patient-search';

const mocks = vi.hoisted(() => ({
  requireStaff: vi.fn(),
  searchPatients: vi.fn(),
}));

vi.mock('@/lib/auth/guards', () => ({
  requireStaff: mocks.requireStaff,
}));

vi.mock('@/modules/admin/patient-directory', () => ({
  searchPatients: mocks.searchPatients,
}));

import { GET } from '../route';

function makeRedirectError(destination: string): Error & { digest: string } {
  const err = new Error('NEXT_REDIRECT') as Error & { digest: string };
  err.digest = `NEXT_REDIRECT;replace;${destination};307;`;
  return err;
}

describe('GET /api/admin/patients/search', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireStaff.mockResolvedValue({
      userId: 'staff-1',
      email: 'desk@nutrishift.clinic',
      name: 'Reception Desk',
      kind: 'staff',
      staffRole: 'receptionist',
      role: 'receptionist',
    });
  });

  it('returns 401 JSON when requireStaff redirects unauthenticated users to login', async () => {
    mocks.requireStaff.mockRejectedValueOnce(makeRedirectError('/login?reason=session_expired'));

    const req = new NextRequest('http://localhost:3000/api/admin/patients/search?q=ali&limit=5');
    const res = await GET(req);

    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: 'Unauthorized' });
    expect(mocks.searchPatients).not.toHaveBeenCalled();
  });

  it('returns 403 JSON when requireStaff rejects insufficient staff role', async () => {
    mocks.requireStaff.mockRejectedValueOnce(
      makeRedirectError('/admin/dashboard?reason=insufficient_role')
    );

    const req = new NextRequest('http://localhost:3000/api/admin/patients/search?q=ali&limit=5');
    const res = await GET(req);

    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ error: 'Forbidden' });
    expect(mocks.searchPatients).not.toHaveBeenCalled();
  });

  it('returns 403 JSON when a patient session accesses staff-only search', async () => {
    mocks.requireStaff.mockRejectedValueOnce(makeRedirectError('/dashboard?reason=staff_only'));

    const req = new NextRequest('http://localhost:3000/api/admin/patients/search?limit=5');
    const res = await GET(req);

    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ error: 'Forbidden' });
  });

  it('returns 400 when limit is non-numeric or out of range', async () => {
    const nonNumeric = await GET(
      new NextRequest('http://localhost:3000/api/admin/patients/search?limit=abc')
    );
    expect(nonNumeric.status).toBe(400);

    const zero = await GET(
      new NextRequest('http://localhost:3000/api/admin/patients/search?limit=0')
    );
    expect(zero.status).toBe(400);

    const tooHigh = await GET(
      new NextRequest(
        `http://localhost:3000/api/admin/patients/search?limit=${PATIENT_SEARCH_CONFIG.maxLimit + 1}`
      )
    );
    expect(tooHigh.status).toBe(400);
    expect(mocks.searchPatients).not.toHaveBeenCalled();
  });

  it('returns 400 when query exceeds maxQueryLength', async () => {
    const oversized = 'a'.repeat(PATIENT_SEARCH_CONFIG.maxQueryLength + 1);
    const req = new NextRequest(
      `http://localhost:3000/api/admin/patients/search?q=${oversized}&limit=5`
    );
    const res = await GET(req);

    expect(res.status).toBe(400);
    expect(mocks.searchPatients).not.toHaveBeenCalled();
  });

  it('returns matching patients with trimmed query, default limit, and no-store header when omitted', async () => {
    const mockPatients = [
      { name: 'PAT-001', patient_name: 'Ali Hassan', mobile: '01000000001' },
    ];
    mocks.searchPatients.mockResolvedValueOnce(mockPatients);

    const req = new NextRequest('http://localhost:3000/api/admin/patients/search?q=%20Ali%20');
    const res = await GET(req);

    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(await res.json()).toEqual({ patients: mockPatients });
    expect(mocks.searchPatients).toHaveBeenCalledWith(
      'Ali',
      PATIENT_SEARCH_CONFIG.defaultSearchLimit,
      { includeDisabled: false }
    );
  });

  it('passes explicit limit and includeDisabled flag to searchPatients', async () => {
    mocks.searchPatients.mockResolvedValueOnce([]);

    const req = new NextRequest(
      'http://localhost:3000/api/admin/patients/search?q=&limit=5&includeDisabled=true'
    );
    const res = await GET(req);

    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(await res.json()).toEqual({ patients: [] });
    expect(mocks.searchPatients).toHaveBeenCalledWith('', 5, { includeDisabled: true });
  });

  it('returns 400 when includeDisabled has an invalid value', async () => {
    const req = new NextRequest(
      'http://localhost:3000/api/admin/patients/search?q=ali&includeDisabled=yes'
    );
    const res = await GET(req);

    expect(res.status).toBe(400);
    expect(mocks.searchPatients).not.toHaveBeenCalled();
  });

  it('returns 500 JSON when searchPatients throws an error', async () => {
    mocks.searchPatients.mockRejectedValueOnce(new Error('ERPNext unavailable'));

    const req = new NextRequest('http://localhost:3000/api/admin/patients/search?q=ali&limit=5');
    const res = await GET(req);

    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: 'ERPNext unavailable' });
  });
});
