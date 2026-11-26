import { z } from 'zod';
import { INVESTIGATIONS_CONFIG } from '@/config/investigations';
import { erpnext } from '@/lib/erpnext/client';
import { getPatientProfile } from '@/lib/erpnext/services';
import type { IInvestigationEhrPort } from '../domain/ports/ehr.port';
import type { DiscriminatedInvestigationPayload } from '../domain/result.types';

const ErpExistingDocListSchema = z.array(z.object({ name: z.string() }));
const ErpCreatedDocSchema = z.object({ name: z.string() });
const ErpTemplateNameListSchema = z.array(z.object({ name: z.string() }));

export interface ErpNextGatewayDeps {
  readonly erpGet?: typeof erpnext.get;
  readonly erpPost?: typeof erpnext.post;
  readonly fetchPatient?: typeof getPatientProfile;
}

/**
 * Idempotent Marely HMS (`Lab Test` / `Clinical Procedure`) gateway for verified external results.
 * Never creates on-site `Sample Collection` records or clinic lab `Sales Invoice` entries.
 */
export class ErpNextInvestigationGateway implements IInvestigationEhrPort {
  constructor(private readonly deps: ErpNextGatewayDeps = {}) {}

  private async findExistingByPortalResultId(
    doctype: 'Lab Test' | 'Clinical Procedure',
    resultId: string
  ): Promise<string | null> {
    const get = this.deps.erpGet ?? erpnext.get;
    const filters = encodeURIComponent(
      JSON.stringify([[INVESTIGATIONS_CONFIG.ehrSync.portalResultIdCustomField, '=', resultId]])
    );
    const existing = await get(
      `/api/resource/${encodeURIComponent(doctype)}?filters=${filters}&fields=["name"]&limit_page_length=1`,
      ErpExistingDocListSchema,
      { revalidate: false }
    );
    return existing[0]?.name ?? null;
  }

  private async resolveDefaultTemplate(
    doctype: 'Lab Test Template' | 'Clinical Procedure Template',
    preferred?: string | null
  ): Promise<string> {
    if (preferred?.trim()) return preferred.trim();
    const get = this.deps.erpGet ?? erpnext.get;
    const rows = await get(
      `/api/resource/${encodeURIComponent(doctype)}?fields=["name"]&limit_page_length=1`,
      ErpTemplateNameListSchema,
      { revalidate: 300 }
    );
    if (!rows[0]?.name) {
      throw new Error(`[Marely HMS] No active "${doctype}" exists on ERPNext to satisfy mandatory template field.`);
    }
    return rows[0].name;
  }

  async syncVerifiedResult(params: {
    tenantId: string;
    resultId: string;
    patientId: string;
    practitionerId: string | null;
    performingCenter: string | null;
    reportDate: string;
    payload: DiscriminatedInvestigationPayload;
    templateNamesByCatalogItemId?: Readonly<Record<string, string | null>>;
  }): Promise<{ externalDoctype: 'Lab Test' | 'Clinical Procedure'; externalDocName: string }> {
    const post = this.deps.erpPost ?? erpnext.post;
    const loadPatient = this.deps.fetchPatient ?? getPatientProfile;
    const patient = await loadPatient(params.patientId);
    if (!patient) {
      throw new Error(`[Marely HMS] Patient "${params.patientId}" not found for EHR investigation sync.`);
    }

    if (params.payload.domain === 'laboratory') {
      const doctype = INVESTIGATIONS_CONFIG.ehrSync.labDoctype;
      const existingName = await this.findExistingByPortalResultId(doctype, params.resultId);
      if (existingName) {
        return { externalDoctype: doctype, externalDocName: existingName };
      }

      const firstMatchedCatalogId = params.payload.analytes.find((a) => a.catalogItemId)?.catalogItemId;
      const preferredTpl = firstMatchedCatalogId
        ? params.templateNamesByCatalogItemId?.[firstMatchedCatalogId] ?? null
        : null;
      const template = await this.resolveDefaultTemplate('Lab Test Template', preferredTpl);

      const created = await post(
        `/api/resource/${encodeURIComponent(doctype)}`,
        ErpCreatedDocSchema,
        {
          naming_series: INVESTIGATIONS_CONFIG.ehrSync.labNamingSeries,
          template,
          patient: patient.name,
          patient_sex: patient.sex || 'Male',
          practitioner: params.practitionerId ?? undefined,
          result_date: params.reportDate,
          status: 'Approved',
          [INVESTIGATIONS_CONFIG.ehrSync.portalResultIdCustomField]: params.resultId,
          [INVESTIGATIONS_CONFIG.ehrSync.performingCenterCustomField]:
            params.performingCenter ?? undefined,
          lab_test_comment: params.payload.labSummaryComment ?? undefined,
          normal_test_items: params.payload.analytes.map((a) => ({
            lab_test_name: a.analyteNameEn,
            lab_test_event: a.analyteCode,
            result_value:
              a.numericValue !== null ? String(a.numericValue) : a.textValue ?? a.reportedValue ?? '',
            lab_test_uom: a.unit ?? a.reportedUnit ?? '',
            normal_range: a.refRangeText ?? (a.refLow !== null || a.refHigh !== null ? `${a.refLow ?? ''} - ${a.refHigh ?? ''}` : ''),
            lab_test_comment: `flag:${a.flag}`,
          })),
        },
        { revalidate: false }
      );
      return { externalDoctype: doctype, externalDocName: created.name };
    }

    const procDoctype = INVESTIGATIONS_CONFIG.ehrSync.procedureDoctype;
    const existingProc = await this.findExistingByPortalResultId(procDoctype, params.resultId);
    if (existingProc) {
      return { externalDoctype: procDoctype, externalDocName: existingProc };
    }

    const procedureTemplate = await this.resolveDefaultTemplate('Clinical Procedure Template', null);
    const notesText =
      params.payload.domain === 'imaging'
        ? `[${params.payload.modality} - ${params.payload.bodyRegion}]\nFindings: ${params.payload.findings}\nConclusion: ${params.payload.conclusion}`
        : `[${params.payload.studyTitle}]\nFindings: ${params.payload.summaryFindings}\nConclusion: ${params.payload.conclusion}`;

    const createdProc = await post(
      `/api/resource/${encodeURIComponent(procDoctype)}`,
      ErpCreatedDocSchema,
      {
        naming_series: INVESTIGATIONS_CONFIG.ehrSync.procedureNamingSeries,
        procedure_template: procedureTemplate,
        patient: patient.name,
        practitioner: params.practitionerId ?? undefined,
        start_date: params.reportDate,
        status: 'Completed',
        notes: notesText,
        [INVESTIGATIONS_CONFIG.ehrSync.portalResultIdCustomField]: params.resultId,
        [INVESTIGATIONS_CONFIG.ehrSync.performingCenterCustomField]:
          params.performingCenter ?? undefined,
      },
      { revalidate: false }
    );
    return { externalDoctype: procDoctype, externalDocName: createdProc.name };
  }
}

export const erpNextInvestigationGateway = new ErpNextInvestigationGateway();
