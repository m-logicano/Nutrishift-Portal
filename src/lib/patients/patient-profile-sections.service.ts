import { z } from 'zod';
import { requireStaff } from '@/lib/auth/guards';
import { requirePermission } from '@/modules/auth/application/permission-engine';
import {
  getPatientAppointments,
  getPatientFiles,
  getPatientInvoices,
  getPatientVitalSigns,
  getCustomerPurchasedItems,
} from '@/lib/erpnext/services';
import type {
  AppointmentDoc,
  ClinicalFile,
  PurchasedDigitalProduct,
  SalesInvoiceDoc,
  VitalSignsDoc,
} from '@/lib/erpnext/types';
import { getClinicToday } from '@/lib/timezone';
import {
  resourceEntitlementRepo,
  type ActiveCustomerAssetEntitlement,
} from '@/modules/resources/infrastructure/repos/resource-entitlement.repo';
import { erpnextSubscriptionGateway } from '@/modules/subscriptions/infrastructure/erpnext-subscription.gateway';
import { hasPermission } from '@/modules/auth/application/permission-engine';
import { getPatientAuditLogs, type AuditEntry } from '@/lib/audit/logger';
import { ASSESSMENT_CONFIG } from '@/config/assessments';
import { PATIENT_PROFILE_CONFIG } from '@/config/patient-profile';
import { buildPersonalizedAssessmentUrl } from '@/lib/assessments/build-url';
import { groupRecommendationDispatchesByAssessmentId } from '@/lib/assessments/recommendation-dispatch-summary';
import { resolveAppointmentModality } from '@/modules/assessments/application/resolve-appointment-modality';
import { resolveAppointmentAssessmentPrefill } from '@/modules/assessments/application/resolve-appointment-prefill';
import { evaluateFormPrerequisites } from '@/modules/assessments/domain/evaluate-prerequisites';
import { assessmentDispatchRepository } from '@/modules/assessments/infrastructure/repositories/assessment-dispatch.repo';
import { assessmentFormCatalogRepository } from '@/modules/assessments/infrastructure/repositories/assessment-form-catalog.repo';
import { assessmentLedgerRepository } from '@/modules/assessments/infrastructure/repositories/assessment-ledger.repo';
import { communicationMessageRepo } from '@/modules/communications/infrastructure/communication-message.repo';
import type {
  AppointmentAssessmentDispatch,
  AppointmentAssessmentSummary,
  AssessmentFormDefinition,
  PatientAssessmentLedgerEntry,
  RecommendationDispatchSummary,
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
  readonly recommendationDispatchByAssessmentId?: Record<string, RecommendationDispatchSummary>;
}

export interface PatientResourcesSectionData {
  readonly customerId: string | null;
  readonly clinicToday: string;
  readonly canManage: boolean;
  readonly registeredAssets: ActiveCustomerAssetEntitlement[];
  readonly digitalProducts: PurchasedDigitalProduct[];
}

export interface PatientProfileSectionsBundle {
  readonly appointments: SectionFetchResult<PatientAppointmentsSectionData>;
  readonly communications: SectionFetchResult<PatientCommunicationsSectionData>;
  readonly resources: SectionFetchResult<PatientResourcesSectionData>;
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

async function reconcileHeldPatientDispatches(
  patientId: string,
  dispatches: AppointmentAssessmentDispatch[],
  formCatalog: Readonly<Record<string, AssessmentFormDefinition>>
): Promise<AppointmentAssessmentDispatch[]> {
  const heldDispatches = dispatches.filter(
    (d) => d.dispatchStatus === 'awaiting_prerequisites' && !d.submittedAssessmentId
  );
  if (heldDispatches.length === 0) {
    return dispatches;
  }

  const uniqueHeldApptIds = Array.from(
    new Set(heldDispatches.map((d) => d.appointmentId).filter(Boolean))
  );
  const contextByAppt = new Map<
    string,
    {
      modality: Awaited<ReturnType<typeof resolveAppointmentModality>>;
      prefill: Awaited<ReturnType<typeof resolveAppointmentAssessmentPrefill>>;
    }
  >();

  await Promise.all(
    uniqueHeldApptIds.map(async (appointmentId) => {
      try {
        const [modality, prefill] = await Promise.all([
          resolveAppointmentModality(appointmentId),
          resolveAppointmentAssessmentPrefill({ appointmentId, patientId }),
        ]);
        contextByAppt.set(appointmentId, { modality, prefill });
      } catch (err) {
        console.warn(
          `[getPatientProfileSectionsBundle] Held dispatch reconciliation skipped for appointment="${appointmentId}":`,
          err
        );
      }
    })
  );

  return dispatches.map((d) => {
    if (d.dispatchStatus !== 'awaiting_prerequisites' || d.submittedAssessmentId) {
      return d;
    }
    const ctx = contextByAppt.get(d.appointmentId);
    const formDef = formCatalog[d.formId];
    if (!ctx || !formDef) {
      return d;
    }
    const effectiveEmail = d.patientEmail || ctx.prefill.patientEmail;
    const prereqEval = evaluateFormPrerequisites({
      formSchema: formDef.formSchema,
      modality: ctx.modality,
      prefill: {
        patientCode: d.patientId,
        appointmentId: d.appointmentId,
        patientPhone: d.patientPhone,
        patientName: d.patientName,
        patientEmail: effectiveEmail,
        vitals: ctx.prefill.vitals,
      },
    });
    if (!prereqEval.satisfied && prereqEval.blockDispatch) {
      return { ...d, assessmentUrl: '' };
    }
    const freshUrl = buildPersonalizedAssessmentUrl({
      appointmentId: d.appointmentId,
      patientId: d.patientId,
      patientName: d.patientName,
      patientPhone: d.patientPhone ?? '',
      patientEmail: effectiveEmail,
      vitals: ctx.prefill.vitals,
      modality: ctx.modality,
      formId: d.formId,
      baseFormUrl: formDef.baseUrl,
      urlParamsMapping: formDef.urlParams,
      formSchema: formDef.formSchema,
    });
    assessmentDispatchRepository
      .unlockHeldDispatch?.(d.appointmentId, d.formId, freshUrl)
      .catch((err) =>
        console.warn(
          `[getPatientProfileSectionsBundle] Held dispatch DB unlock warning for ${d.appointmentId}/${d.formId}:`,
          err
        )
      );
    return { ...d, dispatchStatus: 'pending', assessmentUrl: freshUrl };
  });
}

async function fetchAssessmentsSection(
  patientId: string
): Promise<PatientAssessmentsSectionData> {
  const [assessments, rawDispatches, catalogForms] = await Promise.all([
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

  const dispatches = await reconcileHeldPatientDispatches(patientId, rawDispatches, formCatalog);

  let recommendationDispatchByAssessmentId: Record<string, RecommendationDispatchSummary> = {};
  if (assessments.length > 0) {
    try {
      const tenantId = getRequiredDefaultTenantId();
      const recMessages = await communicationMessageRepo.findByCorrelationIds(
        tenantId,
        ASSESSMENT_CONFIG.dispatch.sourceModule,
        assessments.map((a) => a.id)
      );
      const publicById: Record<string, string | null | undefined> = {};
      for (const a of assessments) {
        publicById[a.id] = a.publicRecommendations;
      }
      recommendationDispatchByAssessmentId = groupRecommendationDispatchesByAssessmentId(
        recMessages,
        publicById
      );
    } catch (err) {
      console.warn(
        `[getPatientProfileSectionsBundle] Recommendation dispatch hydration warning for patientId="${patientId}":`,
        err
      );
    }
  }

  return { assessments, dispatches, formCatalog, recommendationDispatchByAssessmentId };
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

async function fetchResourcesSection(
  customerId: string | null | undefined
): Promise<PatientResourcesSectionData> {
  const permCtx = await requirePermission('catalog:resources:read');
  const clinicToday = getClinicToday();
  const canManage = hasPermission(permCtx, 'catalog:resources:manage');

  if (!customerId) {
    return {
      customerId: null,
      clinicToday,
      canManage,
      registeredAssets: [],
      digitalProducts: [],
    };
  }

  let resolvedTier = 'free';
  try {
    const customerSub =
      await erpnextSubscriptionGateway.getActiveSubscriptionForCustomer(customerId);
    if (customerSub && customerSub.tier !== 'free') {
      resolvedTier = customerSub.tier;
    }
  } catch (err) {
    console.warn(
      `[getPatientProfileSectionsBundle] Subscription tier lookup warning for customer="${customerId}":`,
      err
    );
  }

  const [registeredAssets, digitalProducts] = await Promise.all([
    resourceEntitlementRepo.listAllForCustomer(getRequiredDefaultTenantId(), customerId),
    getCustomerPurchasedItems(customerId, resolvedTier),
  ]);

  return {
    customerId,
    clinicToday,
    canManage,
    registeredAssets,
    digitalProducts,
  };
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
    resources,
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
    fetchResourcesSection(customerId),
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
    resources: toSectionResult(resources, 'resources', patientId),
    documents: toSectionResult(documents, 'documents', patientId),
    assessments: toSectionResult(assessments, 'assessments', patientId),
    vitals: toSectionResult(vitals, 'vitals', patientId),
    inbody: toSectionResult(inbody, 'inbody', patientId),
    investigations: toSectionResult(investigations, 'investigations', patientId),
    invoices: toSectionResult(invoices, 'invoices', patientId),
    audit: toSectionResult(audit, 'audit', patientId),
  };
}
