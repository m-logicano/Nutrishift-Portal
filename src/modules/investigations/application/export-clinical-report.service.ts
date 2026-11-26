import { getPatientProfile } from '@/lib/erpnext/services';
import type { InvestigationDomain } from '../domain/investigation.enums';
import type { IInvestigationResultRepository } from '../domain/ports/result.repo.port';
import type { DiscriminatedInvestigationPayload } from '../domain/result.types';
import { investigationResultRepository } from '../infrastructure/repositories/investigation-result.repo';

export interface ApprovedClinicalReportItem {
  readonly resultId: string;
  readonly status: 'final' | 'amended';
  readonly domain: InvestigationDomain;
  readonly reportDate: string;
  readonly performingCenter: string | null;
  readonly verifiedBy: string | null;
  readonly verifiedAt: string | null;
  readonly payload: DiscriminatedInvestigationPayload;
}

export interface ApprovedClinicalInvestigationExportDto {
  readonly patientId: string;
  readonly patientName: string;
  readonly generatedAtIso: string;
  readonly results: readonly ApprovedClinicalReportItem[];
}

export interface ExportClinicalReportDeps {
  readonly resultRepo?: Pick<IInvestigationResultRepository, 'listByPatient'>;
  readonly fetchPatientName?: (patientId: string) => Promise<string | null>;
}

/**
 * Pure read query service building on-demand bilingual print/PDF export payloads.
 * Strictly includes clinician-approved results (`final` / `amended`) ONLY —
 * preliminary AI drafts, unreadable scans, and unverified records are hard-excluded.
 */
export async function buildApprovedClinicalInvestigationExport(
  params: {
    readonly tenantId: string;
    readonly patientId: string;
    readonly domainFilter?: InvestigationDomain;
    readonly fromDate?: string;
    readonly toDate?: string;
  },
  deps: ExportClinicalReportDeps = {}
): Promise<ApprovedClinicalInvestigationExportDto> {
  const resultRepo = deps.resultRepo ?? investigationResultRepository;
  const loadName =
    deps.fetchPatientName ??
    (async (patientId: string) => (await getPatientProfile(patientId).catch(() => null))?.patient_name ?? null);

  const [verifiedRows, patientName] = await Promise.all([
    resultRepo.listByPatient(params.tenantId, params.patientId, {
      domain: params.domainFilter,
      verifiedOnly: true,
    }),
    loadName(params.patientId),
  ]);

  const approved: ApprovedClinicalReportItem[] = [];
  for (const row of verifiedRows) {
    if (row.status !== 'final' && row.status !== 'amended') continue;
    if (!row.verifiedPayload) continue;
    const reportDate = row.reportDate ?? row.createdAt.slice(0, 10);
    if (params.fromDate && reportDate < params.fromDate) continue;
    if (params.toDate && reportDate > params.toDate) continue;

    approved.push({
      resultId: row.id,
      status: row.status,
      domain: row.domain,
      reportDate,
      performingCenter: row.performingCenter,
      verifiedBy: row.verifiedBy,
      verifiedAt: row.verifiedAt,
      payload: row.verifiedPayload,
    });
  }

  return {
    patientId: params.patientId,
    patientName: patientName || params.patientId,
    generatedAtIso: new Date().toISOString(),
    results: approved,
  };
}
