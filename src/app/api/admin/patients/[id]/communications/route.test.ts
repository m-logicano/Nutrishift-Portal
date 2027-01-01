import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

const {
  getApiStaffSessionMock,
  requirePermissionMock,
  getSectionMock,
  getUpdatesMock,
} = vi.hoisted(() => ({
  getApiStaffSessionMock: vi.fn(),
  requirePermissionMock: vi.fn(),
  getSectionMock: vi.fn(),
  getUpdatesMock: vi.fn(),
}));

vi.mock('@/lib/auth/guards', () => ({
  getApiStaffSession: getApiStaffSessionMock,
}));

vi.mock('@/modules/auth/application/permission-engine', () => ({
  requirePermission: requirePermissionMock,
}));

vi.mock('@/config/communications', () => ({
  getRequiredDefaultTenantId: () => 'nutrishift',
}));

vi.mock('@/lib/communications/patient-communications.service', () => ({
  getPatientCommunicationsSection: getSectionMock,
  getPatientCommunicationsUpdates: getUpdatesMock,
}));

import { GET } from './route';

describe('GET /api/admin/patients/[id]/communications', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getApiStaffSessionMock.mockResolvedValue({
      ok: true,
      staff: { userId: 'staff_1', email: 'doc@nutri-shift.com', staffRole: 'doctor' },
    });
    requirePermissionMock.mockResolvedValue(undefined);
  });

  it('uses lightweight getPatientCommunicationsUpdates when updatesOnly=true', async () => {
    getUpdatesMock.mockResolvedValue({ messages: [], workflowRuns: [] });

    const req = new NextRequest(
      'http://localhost/api/admin/patients/PAT-001/communications?updatesOnly=true'
    );
    const res = await GET(req, { params: Promise.resolve({ id: 'PAT-001' }) });
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(getUpdatesMock).toHaveBeenCalledWith({
      tenantId: 'nutrishift',
      patientId: 'PAT-001',
      limit: undefined,
    });
    expect(getSectionMock).not.toHaveBeenCalled();
    expect(json).toEqual({ messages: [], workflowRuns: [] });
  });

  it('returns 401 JSON when unauthenticated', async () => {
    getApiStaffSessionMock.mockResolvedValue({
      ok: false,
      status: 401,
      error: 'Unauthorized: staff session required',
    });

    const req = new NextRequest(
      'http://localhost/api/admin/patients/PAT-001/communications?updatesOnly=true'
    );
    const res = await GET(req, { params: Promise.resolve({ id: 'PAT-001' }) });

    expect(res.status).toBe(401);
    expect(getUpdatesMock).not.toHaveBeenCalled();
    expect(getSectionMock).not.toHaveBeenCalled();
  });
});
