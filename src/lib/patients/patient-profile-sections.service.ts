import { z } from 'zod';
import { requireStaff } from '@/lib/auth/guards';
import { requirePermission } from '@/modules/auth/application/permission-engine';
import {
  getPatientAppointments,
  getPatientFiles,
  getPatientInvoices,
  getPatientVitalSigns,
} from '@/lib/erpnext/services';
import type {
  AppointmentDoc,
  ClinicalFile,
  SalesInvoiceDoc,
  VitalSignsDoc,
} from '@/lib/erpnext/types';
import { getPatientAuditLogs, type AuditEntry } from '@/lib/audit/logger';
import { PATIENT_PROFILE_CONFIG } from '@/config/patient-profile';
import { assessmentDispatchRepository } from '@/modules/assessments/infrastructure/repositories/assessment-dispatch.repo';
import { assessmentFormCatalogRepository } from '@/modules/assessments/infrastructure/repositories/assessment-form-catalog.repo';
import { assessmentLedgerRepository } from '@/modules/assessments/infrastructure/repositories/assessment-ledger.repo';
import type {
  AppointmentAssessmentDispatch,
  AppointmentAssessmentSummary,
  AssessmentFormDefinition,
  PatientAssessmentLedgerEntry,
} from '@/modules/assessments/domain/assessment.types';
import { inBodyAssessmentRepository } from '@/modules/service-reports/infrastructure/inbody-assessment.repo';
import type { PatientInBodyAssessmentRecord } from '@/modules/service-reports/domain/service-report.types';
import { getRequiredDefaultTenantId } from '@/config/communications';
import type { PatientInvestigationsDossierBundle } from '@/modules/investigations/application/biomarker-trends.service';
import { getPatientInvestigationsDossierBundle } from '@/modules/investigations/application/patient-dossier.service';
import {
  getPatientCommunicationsSection,
  type PatientCommunicationsSectionData,
} from '@/lib/communications/patient-communications.service';

export const PatientSectionsBundleInputSchema = z.object({
  patientId: z.string().trim().min(1),
  customerId: z.string().trim().optional().nullable(),
});

export type PatientSectionsBundleInput = z.infer<typeof PatientSectionsBundleInputSchema>;

export type SectionFetchResult<T> =
  | { readonly ok: true; readonly data: T }
  | { readonly ok: false; readonly error: string };

export interface PatientAppointmentsSectionData {
  readonly appointments: AppointmentDoc[];
  readonly summariesByAppointment: Record<string, AppointmentAssessmentSummary>;
}

export interface PatientAssessmentsSectionData {
  readonly assessments: PatientAssessmentLedgerEntry[];
  readonly dispatches: AppointmentAssessmentDispatch[];
  readonly formCatalog?: Record<string, AssessmentFormDefinition>;
}

export interface PatientProfileSectionsBundle {
  readonly appointments: SectionFetchResult<PatientAppointmentsSectionData>;
  readonly communications: SectionFetchResult<PatientCommunicationsSectionData>;
  readonly documents: SectionFetchResult<ClinicalFile[]>;
  readonly assessments: SectionFetchResult<PatientAssessmentsSectionData>;
  readonly vitals: SectionFetchResult<VitalSignsDoc[]>;
  readonly inbody: SectionFetchResult<PatientInBodyAssessmentRecord[]>;
  readonly investigations: SectionFetchResult<PatientInvestigationsDossierBundle>;
  readonly invoices: SectionFetchResult<SalesInvoiceDoc[]>;
  readonly audit: SectionFetchResult<AuditEntry[]>;
}

function toSectionResult<T>(
  settled: PromiseSettledResult<T>,
  sectionName: string,
  patientId: string
): SectionFetchResult<T> {
  if (settled.status === 'fulfilled') {
    return { ok: true, data: settled.value };
  }
  const message =
    settled.reason instanceof Error
      ? settled.reason.message
      : `Failed to load ${sectionName}`;
  console.error(
    `[getPatientProfileSectionsBundle] Section="${sectionName}" failed for patientId="${patientId}":`,
    settled.reason
  );
  return { ok: false, error: message };
}

async function fetchAppointmentsSection(
  patientId: string
): Promise<PatientAppointmentsSectionData> {
  const appointments = await getPatientAppointments(patientId);
  const apptIds = appointments.map((a) => a.name).filter(Boolean);
  let summariesByAppointment: Record<string, AppointmentAssessmentSummary> = {};
  if (apptIds.length > 0) {
    try {
      summariesByAppointment =
        await assessmentDispatchRepository.findSummariesByAppointmentIds(apptIds);
    } catch (err) {
      console.warn(
        `[getPatientProfileSectionsBundle] Assessment summaries hydration warning for patientId="${patientId}":`,
        err
      );
    }
  }
  return { appointments, summariesByAppointment };
}

async function fetchAssessmentsSection(
  patientId: string
): Promise<PatientAssessmentsSectionData> {
  const [assessments, dispatches, catalogForms] = await Promise.all([
    assessmentLedgerRepository.findByPatientId(patientId),
    assessmentDispatchRepository.findByPatientId(patientId),
    assessmentFormCatalogRepository.listAll().catch((err) => {
      console.warn(
        `[getPatientProfileSectionsBundle] Form catalog lookup warning for patientId="${patientId}":`,
        err
      );
      return [] as AssessmentFormDefinition[];
    }),
  ]);
  const formCatalog: Record<string, AssessmentFormDefinition> = {};
  for (const form of catalogForms) {
    formCatalog[form.formId] = form;
  }
  return { assessments, dispatches, formCatalog };
}

async function fetchCommunicationsSection(
  patientId: string
): Promise<PatientCommunicationsSectionData> {
  await requirePermission('clinical:communications:read');
  return getPatientCommunicationsSection({
    tenantId: getRequiredDefaultTenantId(),
    patientId,
  });
}

async function fetchInBodySection(
  patientId: string
): Promise<PatientInBodyAssessmentRecord[]> {
  await requirePermission('clinical:inbody:read');
  return inBodyAssessmentRepository.listByPatientId(patientId);
}

async function fetchInvestigationsSection(
  patientId: string,
  practitionerId: string
): Promise<PatientInvestigationsDossierBundle> {
  await requirePermission('clinical:investigations:read');
  return getPatientInvestigationsDossierBundle({
    tenantId: getRequiredDefaultTenantId(),
    patientId,
    practitionerId,
  });
}

/**
 * Pure server-side query service hydrating all 8 secondary sections of a single patient
 * clinical dossier in parallel with isolated per-section error handling.
 */
export async function getPatientProfileSectionsBundle(input: {
  readonly patientId: string;
  readonly customerId?: string | null;
}): Promise<PatientProfileSectionsBundle> {
  const staff = await requireStaff();
  const { patientId, customerId } = PatientSectionsBundleInputSchema.parse(input);

  const [
    appointments,
    communications,
    documents,
    assessments,
    vitals,
    inbody,
    investigations,
    invoices,
    audit,
  ] = await Promise.allSettled([
    fetchAppointmentsSection(patientId),
    fetchCommunicationsSection(patientId),
    getPatientFiles(patientId),
    fetchAssessmentsSection(patientId),
    getPatientVitalSigns(patientId),
    fetchInBodySection(patientId),
    fetchInvestigationsSection(patientId, staff.email || 'system'),
    customerId ? getPatientInvoices(customerId) : Promise.resolve([] as SalesInvoiceDoc[]),
    getPatientAuditLogs(patientId, PATIENT_PROFILE_CONFIG.auditLogLimit),
  ]);

  return {
    appointments: toSectionResult(appointments, 'appointments', patientId),
    communications: toSectionResult(communications, 'communications', patientId),
    documents: toSectionResult(documents, 'documents', patientId),
    assessments: toSectionResult(assessments, 'assessments', patientId),
    vitals: toSectionResult(vitals, 'vitals', patientId),
    inbody: toSectionResult(inbody, 'inbody', patientId),
    investigations: toSectionResult(investigations, 'investigations', patientId),
    invoices: toSectionResult(invoices, 'invoices', patientId),
    audit: toSectionResult(audit, 'audit', patientId),
  };
}
