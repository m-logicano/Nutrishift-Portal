import { describe, expect, it, vi } from 'vitest';
import type { IInvestigationObservationsRepository, IInvestigationResultRepository } from '../../domain/ports/result.repo.port';
import type { BiomarkerTrendSeries, InvestigationResultRecord } from '../../domain/result.types';
import { getPatientBiomarkerTrends } from '../biomarker-trends.service';
import { buildApprovedClinicalInvestigationExport } from '../export-clinical-report.service';

describe('Biomarker trends & verified-only PDF report export', () => {
  it('computes verified biomarker trend summary counts', async () => {
    const sampleSeries: BiomarkerTrendSeries[] = [
      {
        analyteCode: 'hba1c',
        analyteNameEn: 'HbA1c',
        analyteNameAr: 'السكر التراكمي',
        unit: '%',
        points: [
          {
            observationId: 'o1',
            resultId: 'r1',
            observedAt: '2026-06-01',
            numericValue: 7.4,
            textValue: null,
            unit: '%',
            refLow: 4.0,
            refHigh: 5.6,
            flag: 'high',
            performingCenter: 'Al Mokhtabar',
          },
          {
            observationId: 'o2',
            resultId: 'r2',
            observedAt: '2026-11-25',
            numericValue: 6.1,
            textValue: null,
            unit: '%',
            refLow: 4.0,
            refHigh: 5.6,
            flag: 'high',
            performingCenter: 'Alfa',
          },
        ],
      },
    ];

    const obsRepo: Pick<IInvestigationObservationsRepository, 'getPatientTrends'> = {
      getPatientTrends: vi.fn().mockResolvedValue(sampleSeries),
    };

    const result = await getPatientBiomarkerTrends(
      { tenantId: 'default', patientId: 'PAT-001' },
      { obsRepo }
    );

    expect(result.summary.totalVerifiedSeries).toBe(1);
    expect(result.summary.abnormalPointsCount).toBe(2);
    expect(result.summary.criticalPointsCount).toBe(0);
  });

  it('excludes unverified drafts and unreadable records from on-demand PDF export', async () => {
    const mockRows = [
      {
        id: 'res-draft',
        status: 'preliminary',
        domain: 'laboratory',
        reportDate: '2026-11-25',
        performingCenter: 'Alfa',
        verifiedBy: null,
        verifiedAt: null,
        createdAt: '2026-11-25 09:00:00',
        verifiedPayload: null,
      },
      {
        id: 'res-final',
        status: 'final',
        domain: 'laboratory',
        reportDate: '2026-11-20',
        performingCenter: 'Al Mokhtabar',
        verifiedBy: 'doc-1',
        verifiedAt: '2026-11-21 10:00:00',
        createdAt: '2026-11-20 09:00:00',
        verifiedPayload: {
          domain: 'laboratory',
          sampleDate: '2026-11-20',
          labSummaryComment: null,
          analytes: [],
        },
      },
    ] as unknown as InvestigationResultRecord[];

    const resultRepo: Pick<IInvestigationResultRepository, 'listByPatient'> = {
      listByPatient: vi.fn().mockResolvedValue(mockRows),
    };

    const exported = await buildApprovedClinicalInvestigationExport(
      { tenantId: 'default', patientId: 'PAT-001' },
      { resultRepo, fetchPatientName: vi.fn().mockResolvedValue('Sara Ali') }
    );

    expect(exported.results).toHaveLength(1);
    expect(exported.results[0]?.resultId).toBe('res-final');
    expect(resultRepo.listByPatient).toHaveBeenCalledWith(
      'default',
      'PAT-001',
      expect.objectContaining({ verifiedOnly: true })
    );
  });
});
