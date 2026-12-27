import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  requireStaff: vi.fn(),
  findPatientByCode: vi.fn(),
}));

vi.mock('@/lib/auth/guards', () => ({
  requireStaff: mocks.requireStaff,
}));

vi.mock('@/modules/patients/infrastructure/erpnext-patient.gateway', () => ({
  erpnextPatientGateway: {
    findPatientByCode: mocks.findPatientByCode,
  },
}));

import { GET } from '../route';

function makeRedirectError(destination: string): Error & { digest: string } {
  const err = new Error('NEXT_REDIRECT') as Error & { digest: string };
  err.digest = `NEXT_REDIRECT;replace;${destination};307;`;
  return err;
}

describe('GET /api/admin/patients/[id]/contact', () => {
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

  it('returns 401 when unauthenticated', async () => {
    mocks.requireStaff.mockRejectedValueOnce(makeRedirectError('/login?reason=session_expired'));

    const res = await GET(
      new NextRequest('http://localhost:3000/api/admin/patients/PAT-001/contact'),
      { params: Promise.resolve({ id: 'PAT-001' }) }
    );

    expect(res.status).toBe(401);
    expect(mocks.findPatientByCode).not.toHaveBeenCalled();
  });

  it('returns 400 when patient id is empty or whitespace', async () => {
    const res = await GET(
      new NextRequest('http://localhost:3000/api/admin/patients/%20/contact'),
      { params: Promise.resolve({ id: '   ' }) }
    );

    expect(res.status).toBe(400);
    expect(mocks.findPatientByCode).not.toHaveBeenCalled();
  });

  it('returns 404 when patient is not found', async () => {
    mocks.findPatientByCode.mockResolvedValueOnce(null);

    const res = await GET(
      new NextRequest('http://localhost:3000/api/admin/patients/PAT-MISSING/contact'),
      { params: Promise.resolve({ id: 'PAT-MISSING' }) }
    );

    expect(res.status).toBe(404);
  });

  it('returns normalized contact summary when patient exists', async () => {
    mocks.findPatientByCode.mockResolvedValueOnce({
      name: 'PAT-001',
      patient_name: '  أحمد محمد  ',
      mobile: '  01012345678 ',
      email: '   ',
    });

    const res = await GET(
      new NextRequest('http://localhost:3000/api/admin/patients/PAT-001/contact'),
      { params: Promise.resolve({ id: 'PAT-001' }) }
    );

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      patientId: 'PAT-001',
      patientName: 'أحمد محمد',
      phone: '01012345678',
      email: null,
    });
  });
});
