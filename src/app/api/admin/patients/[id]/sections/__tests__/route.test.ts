import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  requireStaff: vi.fn(),
  getPatientProfileSectionsBundle: vi.fn(),
}));

vi.mock('@/lib/auth/guards', () => ({
  requireStaff: mocks.requireStaff,
}));

vi.mock('@/lib/patients/patient-profile-sections.service', () => ({
  getPatientProfileSectionsBundle: mocks.getPatientProfileSectionsBundle,
}));

import { GET } from '../route';

describe('GET /api/admin/patients/[id]/sections', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireStaff.mockResolvedValue({
      email: 'dietitian@nutrishift.clinic',
      name: 'Dr. Sarah',
      staffRole: 'dietitian',
    });
  });

  it('rejects access if staff authentication fails', async () => {
    mocks.requireStaff.mockRejectedValueOnce(new Error('Unauthorized'));

    const req = new NextRequest('http://localhost:3000/api/admin/patients/PAT-001/sections');
    const res = await GET(req, { params: Promise.resolve({ id: 'PAT-001' }) });

    expect(res.status).toBe(500);
    const json = await res.json();
    expect(json.error).toBe('Unauthorized');
  });

  it('returns 400 when patientId parameter is empty or whitespace', async () => {
    const req = new NextRequest('http://localhost:3000/api/admin/patients/%20/sections');
    const res = await GET(req, { params: Promise.resolve({ id: ' ' }) });

    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.error).toContain('Missing or invalid patientId parameter');
  });

  it('successfully returns sections bundle for valid patientId and customerId', async () => {
    const mockBundle = {
      appointments: { ok: true, data: { appointments: [], summariesByAppointment: {} } },
      documents: { ok: true, data: [] },
      assessments: { ok: true, data: { assessments: [], dispatches: [] } },
      vitals: { ok: true, data: [] },
      inbody: { ok: true, data: [] },
      invoices: { ok: true, data: [] },
      audit: { ok: true, data: [] },
    };
    mocks.getPatientProfileSectionsBundle.mockResolvedValueOnce(mockBundle);

    const req = new NextRequest(
      'http://localhost:3000/api/admin/patients/PAT-2026-00008/sections?customerId=CUST-123'
    );
    const res = await GET(req, {
      params: Promise.resolve({ id: 'PAT-2026-00008' }),
    });

    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json).toEqual(mockBundle);
    expect(mocks.getPatientProfileSectionsBundle).toHaveBeenCalledWith({
      patientId: 'PAT-2026-00008',
      customerId: 'CUST-123',
    });
  });
});
