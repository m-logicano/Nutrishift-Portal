import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  batchImportPatientInBodyAction,
  pinPatientInBodyAction,
  unpinPatientInBodyAction,
} from '../inbody-capture';
import { inBodyAssessmentRepository } from '@/modules/service-reports/infrastructure/inbody-assessment.repo';
import { serviceReportRepository } from '@/modules/service-reports/infrastructure/service-report.repo';
import { createServiceReport } from '@/modules/service-reports/application/create-service-report.service';
import { verifyServiceReport } from '@/modules/service-reports/application/verify-report.service';
import { executeProfileSync } from '@/modules/service-reports/application/execute-profile-sync.service';
import { erpnextPatientGateway } from '@/modules/patients/infrastructure/erpnext-patient.gateway';
import { revalidateTag } from 'next/cache';
import {
  resumeHeldAssessmentFlowsForAppointment,
  resumeHeldAssessmentFlowsForPatient,
} from '@/modules/assessments/application/resume-held-after-vitals.service';

vi.mock('next/cache', () => ({
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
}));

vi.mock('@/auth', () => ({
  auth: vi.fn().mockResolvedValue({ user: { email: 'dr.marley@nutrishift.com', name: 'Dr. Marley' } }),
}));

vi.mock('@/modules/auth/application/permission-engine', () => ({
  requirePermission: vi.fn().mockResolvedValue({ userId: 'staff-1', roleId: 'clinical_specialist' }),
}));

vi.mock('@/modules/service-reports/infrastructure/inbody-assessment.repo', () => ({
  inBodyAssessmentRepository: {
    checkExistingScanOwnership: vi.fn(),
    findByServiceReportId: vi.fn(),
    findById: vi.fn(),
    setPinnedAssessment: vi.fn(),
    clearPinnedAssessment: vi.fn(),
  },
}));

vi.mock('@/modules/service-reports/infrastructure/service-report.repo', () => ({
  serviceReportRepository: {
    updateExtractionResult: vi.fn(),
  },
}));

vi.mock('@/modules/service-reports/application/create-service-report.service', () => ({
  createServiceReport: vi.fn(),
}));

vi.mock('@/modules/service-reports/application/verify-report.service', () => ({
  verifyServiceReport: vi.fn(),
}));

vi.mock('@/modules/service-reports/application/execute-profile-sync.service', () => ({
  executeProfileSync: vi.fn(),
}));

vi.mock('@/modules/patients/infrastructure/erpnext-patient.gateway', () => ({
  erpnextPatientGateway: {
    updateCustomFields: vi.fn(),
  },
}));

vi.mock('@/modules/assessments/application/resume-held-after-vitals.service', () => ({
  resumeHeldAssessmentFlowsForAppointment: vi.fn().mockResolvedValue({
    dispatchesUnlocked: 0,
    dispatchesAttempted: 0,
    dispatchesSent: 0,
    aiAnalysesDispatched: 0,
  }),
  resumeHeldAssessmentFlowsForPatient: vi.fn().mockResolvedValue({
    dispatchesUnlocked: 0,
    dispatchesAttempted: 0,
    dispatchesSent: 0,
    aiAnalysesDispatched: 0,
  }),
}));

describe('inbody-capture server actions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('batchImportPatientInBodyAction', () => {
    const validCandidateScan = {
      externalScanId: 'H40-20261121012314',
      assessedAt: '2026-11-21 01:23:14',
      deviceModel: 'H40',
      metrics: {
        weightKg: 98.0,
        smmKg: 38.0,
        bmi: 32.2,
        pbf: 31.8,
        bmrKcal: 1813,
      },
      extendedMetrics: {
        softLeanMassKg: 63.1,
        legMuscleLevel: 7,
      },
    };

    it('rejects batch import if any scan is already registered (Option A)', async () => {
      vi.mocked(inBodyAssessmentRepository.checkExistingScanOwnership).mockResolvedValueOnce({
        'H40-20261121012314': {
          patientId: 'PAT-1001',
          assessedAt: '2026-11-21 01:23:14',
        },
      });

      const result = await batchImportPatientInBodyAction({
        patientId: 'PAT-1001',
        scans: [validCandidateScan],
      });

      expect(result.success).toBe(false);
      expect(result.importedCount).toBe(0);
      expect(result.error).toContain('Scans already exist');
      expect(createServiceReport).not.toHaveBeenCalled();
    });

    it('successfully processes, verifies, and syncs candidate scans', async () => {
      vi.mocked(inBodyAssessmentRepository.checkExistingScanOwnership).mockResolvedValueOnce({});

      vi.mocked(createServiceReport).mockResolvedValueOnce({
        id: 'report-1',
        version: 1,
      } as never);

      vi.mocked(serviceReportRepository.updateExtractionResult).mockResolvedValueOnce({
        id: 'report-1',
        version: 2,
      } as never);

      vi.mocked(verifyServiceReport).mockResolvedValueOnce({
        id: 'report-1',
        version: 3,
      } as never);

      vi.mocked(executeProfileSync).mockResolvedValueOnce({
        id: 'report-1',
        syncStatus: {
          inbody_assessments: {
            targetId: 'inbody_assessments',
            status: 'synced',
            externalRecordId: 'assessment-uuid-1',
          },
          erpnext_vital_signs: {
            targetId: 'erpnext_vital_signs',
            status: 'synced',
          },
        },
      } as never);

      const result = await batchImportPatientInBodyAction({
        patientId: 'PAT-1001',
        appointmentId: 'HLC-APP-2026-00103',
        scans: [validCandidateScan],
      });

      expect(result.success).toBe(true);
      expect(result.importedCount).toBe(1);
      expect(result.assessmentIds).toContain('assessment-uuid-1');
      expect(result.vitalsSyncStatus).toBe('synced');
      expect(createServiceReport).toHaveBeenCalledWith(
        expect.objectContaining({ appointmentId: 'HLC-APP-2026-00103' }),
        expect.anything()
      );
      expect(resumeHeldAssessmentFlowsForAppointment).toHaveBeenCalledWith(
        'HLC-APP-2026-00103',
        'PAT-1001'
      );
      expect(revalidateTag).toHaveBeenCalledWith('patient-PAT-1001', { expire: 0 });
      expect(revalidateTag).toHaveBeenCalledWith('doctype-vital_signs', { expire: 0 });
    });

    it('resumes patient-level held flows and invalidates vitals cache when appointmentId is omitted', async () => {
      vi.mocked(inBodyAssessmentRepository.checkExistingScanOwnership).mockResolvedValueOnce({});
      vi.mocked(createServiceReport).mockResolvedValueOnce({ id: 'report-3', version: 1 } as never);
      vi.mocked(serviceReportRepository.updateExtractionResult).mockResolvedValueOnce({
        id: 'report-3',
        version: 2,
      } as never);
      vi.mocked(verifyServiceReport).mockResolvedValueOnce({ id: 'report-3', version: 3 } as never);
      vi.mocked(executeProfileSync).mockResolvedValueOnce({
        id: 'report-3',
        syncStatus: {
          inbody_assessments: {
            targetId: 'inbody_assessments',
            status: 'synced',
            externalRecordId: 'assessment-uuid-3',
          },
          erpnext_vital_signs: {
            targetId: 'erpnext_vital_signs',
            status: 'synced',
          },
        },
      } as never);

      const result = await batchImportPatientInBodyAction({
        patientId: 'PAT-1001',
        scans: [validCandidateScan],
      });

      expect(result.success).toBe(true);
      expect(resumeHeldAssessmentFlowsForPatient).toHaveBeenCalledWith('PAT-1001');
      expect(revalidateTag).toHaveBeenCalledWith('doctype-vital_signs', { expire: 0 });
    });

    it('isolates ERPNext vitals failure while retaining successful assessment import', async () => {
      vi.mocked(inBodyAssessmentRepository.checkExistingScanOwnership).mockResolvedValueOnce({});

      vi.mocked(createServiceReport).mockResolvedValueOnce({
        id: 'report-2',
        version: 1,
      } as never);

      vi.mocked(serviceReportRepository.updateExtractionResult).mockResolvedValueOnce({
        id: 'report-2',
        version: 2,
      } as never);

      vi.mocked(verifyServiceReport).mockResolvedValueOnce({
        id: 'report-2',
        version: 3,
      } as never);

      vi.mocked(executeProfileSync).mockResolvedValueOnce({
        id: 'report-2',
        syncStatus: {
          inbody_assessments: {
            targetId: 'inbody_assessments',
            status: 'synced',
            externalRecordId: 'assessment-uuid-2',
          },
          erpnext_vital_signs: {
            targetId: 'erpnext_vital_signs',
            status: 'failed',
            error: 'ERPNext unreachable',
          },
        },
      } as never);

      const result = await batchImportPatientInBodyAction({
        patientId: 'PAT-1001',
        scans: [validCandidateScan],
      });

      expect(result.success).toBe(true);
      expect(result.importedCount).toBe(1);
      expect(result.assessmentIds).toContain('assessment-uuid-2');
      expect(result.vitalsSyncStatus).toBe('failed');
      expect(result.vitalsError).toBe('ERPNext unreachable');
    });
  });

  describe('pinPatientInBodyAction and unpinPatientInBodyAction', () => {
    const validUuid = '11111111-1111-4111-a111-111111111111';

    it('pins assessment and mirrors compact snapshot to ERPNext', async () => {
      vi.mocked(inBodyAssessmentRepository.findById).mockResolvedValueOnce({
        id: validUuid,
        patientId: 'PAT-1001',
      } as never);

      vi.mocked(inBodyAssessmentRepository.setPinnedAssessment).mockResolvedValueOnce({
        id: validUuid,
        patientId: 'PAT-1001',
        assessedAt: '2026-11-21 01:23:14',
        weightKg: 98.0,
        smmKg: 38.0,
        pbf: 31.8,
        bmi: 32.2,
        visceralFatLevel: 14,
        bmrKcal: 1813,
        deviceModel: 'H40',
        isPinned: true,
        pinnedAt: '2026-11-22 10:00:00',
        pinnedBy: 'dr.marley@nutrishift.com',
      } as never);

      const result = await pinPatientInBodyAction({
        patientId: 'PAT-1001',
        assessmentId: validUuid,
      });

      expect(result.success).toBe(true);
      expect(result.isPinned).toBe(true);
      expect(erpnextPatientGateway.updateCustomFields).toHaveBeenCalledWith(
        'PAT-1001',
        expect.objectContaining({
          custom_pinned_inbody_json: expect.stringContaining('"deviceModel":"H40"'),
        })
      );
    });

    it('unpins baseline and clears ERPNext custom field', async () => {
      const result = await unpinPatientInBodyAction({ patientId: 'PAT-1001' });

      expect(result.success).toBe(true);
      expect(result.isPinned).toBe(false);
      expect(inBodyAssessmentRepository.clearPinnedAssessment).toHaveBeenCalledWith('PAT-1001');
      expect(erpnextPatientGateway.updateCustomFields).toHaveBeenCalledWith('PAT-1001', {
        custom_pinned_inbody_json: null,
      });
    });
  });
});
