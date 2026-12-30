import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  requireStaff: vi.fn(),
  getAppointmentVitalsBundle: vi.fn(),
}));

vi.mock('@/lib/auth/guards', () => ({
  requireStaff: mocks.requireStaff,
}));

vi.mock('@/lib/care/get-appointment-vitals.service', () => ({
  getAppointmentVitalsBundle: mocks.getAppointmentVitalsBundle,
}));

import { GET } from '../route';

describe('GET /api/admin/appointments/[id]/vitals', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireStaff.mockResolvedValue({
      email: 'dr.sara@nutrishift.eg',
      name: 'Dr. Sara',
      staffRole: 'dietitian',
    });
  });

  it('rejects access when staff authentication fails', async () => {
    mocks.requireStaff.mockRejectedValueOnce(new Error('Unauthorized'));

    const req = new NextRequest(
      'http://localhost:3000/api/admin/appointments/APPT-001/vitals?patientId=PAT-001'
    );
    const res = await GET(req, { params: Promise.resolve({ id: 'APPT-001' }) });

    expect(res.status).toBe(500);
    const json = await res.json();
    expect(json.success).toBe(false);
    expect(json.error).toBe('Unauthorized');
  });

  it('returns 400 when both appointmentId and patientId are missing', async () => {
    const req = new NextRequest(
      'http://localhost:3000/api/admin/appointments/%20/vitals'
    );
    const res = await GET(req, { params: Promise.resolve({ id: ' ' }) });

    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.error).toContain('Appointment ID or Patient ID is required');
  });

  it('returns appointment vitals and patient history bundle via HTTP GET', async () => {
    const mockData = {
      appointmentVitals: {
        id: 'HLC-VTS-2026-00039',
        patientId: 'PAT-001',
        patientName: 'Sarah',
        appointmentId: 'APPT-001',
        recordedDate: '2026-12-29',
        source: 'physical-clinic',
        weightKg: 75,
        heightCm: 165,
        modified: '2026-12-29 19:18:41.000000',
      },
      patientHistory: [],
    };
    mocks.getAppointmentVitalsBundle.mockResolvedValueOnce(mockData);

    const req = new NextRequest(
      'http://localhost:3000/api/admin/appointments/APPT-001/vitals?patientId=PAT-001'
    );
    const res = await GET(req, { params: Promise.resolve({ id: 'APPT-001' }) });

    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json).toEqual({ success: true, data: mockData });
    expect(mocks.getAppointmentVitalsBundle).toHaveBeenCalledWith('APPT-001', 'PAT-001');
  });
});
