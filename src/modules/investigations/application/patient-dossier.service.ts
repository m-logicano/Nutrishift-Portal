import { investigationAlertSinkRegistry } from '../infrastructure/alert-sink-registry';
import { investigationOrderRepository } from '../infrastructure/repositories/investigation-order.repo';
import { investigationResultRepository } from '../infrastructure/repositories/investigation-result.repo';
import { catalogAdminService } from './catalog-admin.service';
import {
  getPatientBiomarkerTrends,
  type PatientInvestigationsDossierBundle,
} from './biomarker-trends.service';

/**
 * Pure read query service hydrating a single patient's complete Investigations dossier bundle.
 * Shared across Server Components, `patient-profile-sections.service.ts`, and HTTP GET endpoints.
 */
export async function getPatientInvestigationsDossierBundle(params: {
  readonly tenantId: string;
  readonly patientId: string;
  readonly practitionerId?: string;
}): Promise<PatientInvestigationsDossierBundle> {
  const [orders, results, trends, criticalAlerts, catalogOverview] = await Promise.all([
    investigationOrderRepository.listByPatient(params.tenantId, params.patientId),
    investigationResultRepository.listByPatient(params.tenantId, params.patientId),
    getPatientBiomarkerTrends({ tenantId: params.tenantId, patientId: params.patientId }),
    investigationAlertSinkRegistry.listPatientCriticalAlerts(params.patientId),
    catalogAdminService.listCatalogOverview(params.tenantId, {
      practitionerId: params.practitionerId,
    }),
  ]);

  return {
    orders,
    results,
    trends,
    criticalAlerts,
    catalogItems: catalogOverview.items,
    panels: catalogOverview.panels,
  };
}
