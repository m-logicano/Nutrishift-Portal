import { describe, it, expect, vi, beforeEach } from 'vitest';
import { InBodyAssessmentRepository } from '../inbody-assessment.repo';
import * as poolModule from '@/server/db/pool';

vi.mock('@/server/db/pool', () => ({
  getMariaDbPool: vi.fn(),
  assertMariaDbOrTest: vi.fn(),
  executeQuery: vi.fn(),
  isVitestRuntime: vi.fn().mockReturnValue(true),
}));

describe('InBodyAssessmentRepository', () => {
  let repo: InBodyAssessmentRepository;

  const mockDbRow = {
    id: 'test-assessment-uuid',
    patient_id: 'PAT-1001',
    service_report_id: 'report-uuid-1',
    document_id: 'DOC-123',
    assessed_at: '2026-11-21 01:23:14',
    weight_kg: 85.5,
    height_cm: 178,
    bmi: 27.0,
    smm_kg: 36.2,
    bfm_kg: 21.4,
    ffm_kg: 64.1,
    pbf: 25.0,
    visceral_fat_level: 8,
    bmr_kcal: 1720,
    whr: 0.88,
    inbody_score: 75,
    tbw_liters: 45.2,
    capture_method: 'device_file_import',
    device_model: 'H40',
    external_scan_id: 'H40-20261121012314',
    extended_metrics_json: JSON.stringify({ softLeanMassKg: 60.5, legMuscleLevel: 7 }),
    is_pinned: 0,
    pinned_at: null,
    pinned_by: null,
    verified_by: 'dr.marley@nutrishift.com',
    created_at: '2026-11-21 01:30:00',
    updated_at: '2026-11-21 01:30:00',
  };

  beforeEach(() => {
    vi.clearAllMocks();
    repo = new InBodyAssessmentRepository();
    vi.mocked(poolModule.getMariaDbPool).mockReturnValue(
      {} as unknown as ReturnType<typeof poolModule.getMariaDbPool>
    );
  });

  describe('listByPatientId', () => {
    it('returns mapped assessments sorted newest-first', async () => {
      vi.mocked(poolModule.executeQuery).mockResolvedValueOnce([mockDbRow] as never);

      const results = await repo.listByPatientId('PAT-1001', 10);
      expect(results).toHaveLength(1);
      expect(results[0].id).toBe('test-assessment-uuid');
      expect(results[0].patientId).toBe('PAT-1001');
      expect(results[0].deviceModel).toBe('H40');
      expect(results[0].externalScanId).toBe('H40-20261121012314');
      expect(results[0].extendedMetricsJson).toEqual({ softLeanMassKg: 60.5, legMuscleLevel: 7 });
      expect(results[0].isPinned).toBe(false);
    });
  });

  describe('upsertByServiceReportId', () => {
    it('executes ON DUPLICATE KEY UPDATE query and returns mapped assessment', async () => {
      vi.mocked(poolModule.executeQuery)
        .mockResolvedValueOnce({ affectedRows: 1 } as never)
        .mockResolvedValueOnce([mockDbRow] as never);

      const result = await repo.upsertByServiceReportId({
        id: 'test-assessment-uuid',
        patientId: 'PAT-1001',
        serviceReportId: 'report-uuid-1',
        documentId: 'DOC-123',
        assessedAt: '2026-11-21 01:23:14',
        weightKg: 85.5,
        heightCm: 178,
        bmi: 27.0,
        smmKg: 36.2,
        bfmKg: 21.4,
        ffmKg: 64.1,
        pbf: 25.0,
        visceralFatLevel: 8,
        bmrKcal: 1720,
        whr: 0.88,
        inbodyScore: 75,
        tbwLiters: 45.2,
        captureMethod: 'device_file_import',
        deviceModel: 'H40',
        externalScanId: 'H40-20261121012314',
        extendedMetricsJson: { softLeanMassKg: 60.5, legMuscleLevel: 7 },
        verifiedBy: 'dr.marley@nutrishift.com',
      });

      expect(result.id).toBe('test-assessment-uuid');
      expect(result.deviceModel).toBe('H40');
      expect(poolModule.executeQuery).toHaveBeenCalledTimes(2);
    });

    it('throws when upserted row cannot be retrieved', async () => {
      vi.mocked(poolModule.executeQuery)
        .mockResolvedValueOnce({ affectedRows: 1 } as never)
        .mockResolvedValueOnce([] as never);

      await expect(
        repo.upsertByServiceReportId({
          id: 'test-assessment-uuid',
          patientId: 'PAT-1001',
          serviceReportId: 'report-uuid-1',
          documentId: null,
          assessedAt: '2026-11-21 01:23:14',
          weightKg: 85.5,
          heightCm: null,
          bmi: null,
          smmKg: null,
          bfmKg: null,
          ffmKg: null,
          pbf: null,
          visceralFatLevel: null,
          bmrKcal: null,
          whr: null,
          inbodyScore: null,
          tbwLiters: null,
          captureMethod: 'device_file_import',
          verifiedBy: 'dr.marley@nutrishift.com',
        })
      ).rejects.toThrow('InBodyAssessmentRepository: upserted row missing');
    });
  });

  describe('checkExistingScanOwnership', () => {
    it('returns empty record when passed empty scanIds list without DB query', async () => {
      const result = await repo.checkExistingScanOwnership([]);
      expect(result).toEqual({});
      expect(poolModule.executeQuery).not.toHaveBeenCalled();
    });

    it('returns ownership dictionary for matches in database', async () => {
      vi.mocked(poolModule.executeQuery).mockResolvedValueOnce([
        {
          external_scan_id: 'H40-20261121012314',
          patient_id: 'PAT-1001',
          assessed_at: '2026-11-21 01:23:14',
        },
      ] as never);

      const result = await repo.checkExistingScanOwnership([
        'H40-20261121012314',
        'H40-20261121020000',
      ]);

      expect(result).toEqual({
        'H40-20261121012314': {
          patientId: 'PAT-1001',
          assessedAt: '2026-11-21 01:23:14',
        },
      });
      expect(poolModule.executeQuery).toHaveBeenCalledWith(
        expect.stringContaining('WHERE external_scan_id IN (?,?)'),
        ['H40-20261121012314', 'H40-20261121020000']
      );
    });
  });

  describe('baseline pinning methods', () => {
    it('sets pinned assessment atomically: unpins previous, pins target, and returns updated record', async () => {
      const pinnedDbRow = {
        ...mockDbRow,
        is_pinned: 1,
        pinned_at: '2026-11-22 14:00:00',
        pinned_by: 'dr.marley@nutrishift.com',
      };

      vi.mocked(poolModule.executeQuery)
        .mockResolvedValueOnce({ affectedRows: 1 } as never) // clear previous
        .mockResolvedValueOnce({ affectedRows: 1 } as never) // set new pinned
        .mockResolvedValueOnce([pinnedDbRow] as never); // select updated

      const updated = await repo.setPinnedAssessment(
        'PAT-1001',
        'test-assessment-uuid',
        'dr.marley@nutrishift.com'
      );

      expect(updated.isPinned).toBe(true);
      expect(updated.pinnedBy).toBe('dr.marley@nutrishift.com');
      expect(poolModule.executeQuery).toHaveBeenCalledTimes(3);
    });

    it('clears pinned assessment for patient', async () => {
      vi.mocked(poolModule.executeQuery).mockResolvedValueOnce({ affectedRows: 1 } as never);

      await repo.clearPinnedAssessment('PAT-1001');

      expect(poolModule.executeQuery).toHaveBeenCalledWith(
        expect.stringContaining('SET is_pinned = 0, pinned_at = NULL, pinned_by = NULL'),
        ['PAT-1001']
      );
    });

    it('gets pinned assessment if one exists', async () => {
      const pinnedDbRow = {
        ...mockDbRow,
        is_pinned: 1,
        pinned_at: '2026-11-22 14:00:00',
        pinned_by: 'dr.marley@nutrishift.com',
      };
      vi.mocked(poolModule.executeQuery).mockResolvedValueOnce([pinnedDbRow] as never);

      const pinned = await repo.getPinnedAssessment('PAT-1001');
      expect(pinned).not.toBeNull();
      expect(pinned?.isPinned).toBe(true);
      expect(pinned?.id).toBe('test-assessment-uuid');
    });

    it('returns null if no pinned assessment exists', async () => {
      vi.mocked(poolModule.executeQuery).mockResolvedValueOnce([] as never);

      const pinned = await repo.getPinnedAssessment('PAT-1001');
      expect(pinned).toBeNull();
    });
  });
});
