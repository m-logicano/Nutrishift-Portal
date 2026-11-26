import { describe, it, expect, vi, beforeEach } from 'vitest';
import { POST } from '../route';
import { NextRequest } from 'next/server';
import { inBodyAssessmentRepository } from '@/modules/service-reports/infrastructure/inbody-assessment.repo';

vi.mock('@/lib/auth/guards', () => ({
  requireStaff: vi.fn().mockResolvedValue({ id: 'staff-1', email: 'admin@nutrishift.com' }),
}));

vi.mock('@/modules/service-reports/infrastructure/inbody-assessment.repo', () => ({
  inBodyAssessmentRepository: {
    checkExistingScanOwnership: vi.fn(),
  },
}));

describe('POST /api/admin/inbody/parse-csv', () => {
  const sampleH40Csv = `Date,Measurement device.,Weight(kg),Skeletal Muscle Mass(kg),Soft Lean Mass(kg),Body Fat Mass(kg),BMI(kg/m²),Percent Body Fat(%),Basal Metabolic Rate(kcal),InBody Score,Waist Hip Ratio,Visceral Fat Level(Level),Upper-Lower,Upper,Lower,Leg Muscle Level(Level)
20261121012314,H40,98.0,38.0,63.1,31.2,32.2,31.8,1813,71.0,1.03,14.0,1,0,0,7.0
20261121013500,H40,75.4,32.1,51.0,21.0,24.5,27.8,1540,78.0,0.85,6.0,0,0,0,8.0`;

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns 400 when CSV content is missing', async () => {
    const req = new NextRequest('http://localhost:3000/api/admin/inbody/parse-csv', {
      method: 'POST',
      body: JSON.stringify({ csvContent: '' }),
    });

    const res = await POST(req);
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.success).toBe(false);
    expect(body.error).toContain('Missing CSV content');
  });

  it('parses CSV and badges duplicate scans per Option A policy', async () => {
    // 1st scan is already imported for PAT-SAME, 2nd scan is new
    vi.mocked(inBodyAssessmentRepository.checkExistingScanOwnership).mockResolvedValueOnce({
      'H40-20261121012314': {
        patientId: 'PAT-SAME',
        assessedAt: '2026-11-21 01:23:14',
      },
    });

    const req = new NextRequest(
      'http://localhost:3000/api/admin/inbody/parse-csv?patientId=PAT-SAME',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ csvContent: sampleH40Csv }),
      }
    );

    const res = await POST(req);
    expect(res.status).toBe(200);

    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.deviceModel).toBe('H40');
    expect(body.totalRows).toBe(2);
    expect(body.newScansCount).toBe(1);
    expect(body.duplicateCount).toBe(1);

    // Check first candidate (imported for same patient)
    const scan1 = body.scans[0];
    expect(scan1.externalScanId).toBe('H40-20261121012314');
    expect(scan1.duplicateStatus).toBe('already_imported_same_patient');
    expect(scan1.assignedPatientId).toBe('PAT-SAME');

    // Check second candidate (available)
    const scan2 = body.scans[1];
    expect(scan2.externalScanId).toBe('H40-20261121013500');
    expect(scan2.duplicateStatus).toBe('available');
    expect(scan2.assignedPatientId).toBeNull();
  });

  it('badges duplicate scan as already_imported_other_patient when owned by different patient', async () => {
    vi.mocked(inBodyAssessmentRepository.checkExistingScanOwnership).mockResolvedValueOnce({
      'H40-20261121012314': {
        patientId: 'PAT-OTHER',
        assessedAt: '2026-11-21 01:23:14',
      },
    });

    const req = new NextRequest(
      'http://localhost:3000/api/admin/inbody/parse-csv?patientId=PAT-CURRENT',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ csvContent: sampleH40Csv }),
      }
    );

    const res = await POST(req);
    expect(res.status).toBe(200);

    const body = await res.json();
    expect(body.scans[0].duplicateStatus).toBe('already_imported_other_patient');
    expect(body.scans[0].assignedPatientId).toBe('PAT-OTHER');
  });
});
