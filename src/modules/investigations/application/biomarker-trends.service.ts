import type { InvestigationCatalogItem, InvestigationPanelTemplate } from '../domain/catalog.types';
import type { InvestigationOrder } from '../domain/order.types';
import type { IInvestigationObservationsRepository } from '../domain/ports/result.repo.port';
import type {
  BiomarkerTrendSeries,
  InvestigationClinicalAlertEvent,
  InvestigationResultRecord,
} from '../domain/result.types';
import { investigationObservationsRepository } from '../infrastructure/repositories/investigation-observations.repo';

export interface PatientBiomarkerTrendsSummary {
  readonly totalVerifiedSeries: number;
  readonly criticalPointsCount: number;
  readonly abnormalPointsCount: number;
}

export interface PatientBiomarkerTrendsResult {
  readonly series: readonly BiomarkerTrendSeries[];
  readonly summary: PatientBiomarkerTrendsSummary;
}

export interface PatientInvestigationsDossierBundle {
  readonly orders: readonly InvestigationOrder[];
  readonly results: readonly InvestigationResultRecord[];
  readonly trends: PatientBiomarkerTrendsResult;
  readonly criticalAlerts: readonly InvestigationClinicalAlertEvent[];
  readonly catalogItems: readonly InvestigationCatalogItem[];
  readonly panels: readonly InvestigationPanelTemplate[];
}

export interface BiomarkerTrendsDeps {
  readonly obsRepo?: Pick<IInvestigationObservationsRepository, 'getPatientTrends'>;
}

/**
 * Pure read query service returning chronological verified biomarker trends
 * (`status IN ('final', 'amended')`) from `investigation_observations`.
 * Never marks `'use server'` — strictly invoked from Server Components and GET Route Handlers.
 */
export async function getPatientBiomarkerTrends(
  params: {
    readonly tenantId: string;
    readonly patientId: string;
    readonly analyteCodes?: readonly string[];
    readonly fromDate?: string;
    readonly toDate?: string;
  },
  deps: BiomarkerTrendsDeps = {}
): Promise<PatientBiomarkerTrendsResult> {
  const obsRepo = deps.obsRepo ?? investigationObservationsRepository;
  const series = await obsRepo.getPatientTrends({
    tenantId: params.tenantId,
    patientId: params.patientId,
    analyteCodes: params.analyteCodes,
    fromDate: params.fromDate,
    toDate: params.toDate,
  });

  let criticalPointsCount = 0;
  let abnormalPointsCount = 0;
  for (const s of series) {
    for (const pt of s.points) {
      if (pt.flag === 'critical') criticalPointsCount += 1;
      if (pt.flag === 'low' || pt.flag === 'high' || pt.flag === 'critical') {
        abnormalPointsCount += 1;
      }
    }
  }

  return {
    series,
    summary: {
      totalVerifiedSeries: series.length,
      criticalPointsCount,
      abnormalPointsCount,
    },
  };
}
