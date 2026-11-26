import type { DiscriminatedInvestigationPayload } from '../result.types';

/**
 * Idempotent Marely HMS (ERPNext Healthcare) projection port.
 * External commercial labs only: never links to Sample Collection or clinic Lab Invoices.
 */
export interface IInvestigationEhrPort {
  syncVerifiedResult(params: {
    tenantId: string;
    resultId: string;
    patientId: string;
    practitionerId: string | null;
    performingCenter: string | null;
    reportDate: string;
    payload: DiscriminatedInvestigationPayload;
    templateNamesByCatalogItemId?: Readonly<Record<string, string | null>>;
  }): Promise<{ externalDoctype: 'Lab Test' | 'Clinical Procedure'; externalDocName: string }>;
}
