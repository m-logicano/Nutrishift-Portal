import crypto from 'node:crypto';
import { formatMariaDbDateTime } from '@/server/db/schema';
import { resolvePatientIdentity } from '@/modules/patients/application/resolve-patient-identity';
import { ERPNextPatientGateway } from '@/modules/patients/infrastructure/erpnext-patient.gateway';
import { extractAssessmentAnalysis } from '../domain/vitals-extractor';
import { adaptFilloutSubmission } from '../infrastructure/adapters/fillout.adapter';
import { formSchemaAdapterRegistry } from '@/config/forms/registry';
import { assessmentFormCatalogRepository } from '../infrastructure/repositories/assessment-form-catalog.repo';
import { assessmentDispatchRepository } from '../infrastructure/repositories/assessment-dispatch.repo';
import { assessmentLedgerRepository } from '../infrastructure/repositories/assessment-ledger.repo';
import { erpnextAssessmentSyncProjector } from '../infrastructure/sync/erpnext-assessment-sync.projector';
import { dispatchAiAnalysisWorkflow } from './dispatch-ai-analysis-workflow.service';
import type {
  IAssessmentDispatchRepository,
  IAssessmentLedgerRepository,
  IAssessmentSyncProjector,
} from './ports/assessment.ports';
import type {
  AssessmentModality,
  AssessmentStatus,
  AssessmentSyncState,
  AssessmentType,
} from '../domain/assessment.types';
import type { FoodRecallScope } from '../domain/food-recall.types';

export interface IngestAssessmentInput {
  submissionId: string;
  formId: string;
  formName?: string;
  submittedAt: string;
  urlParameters?: Record<string, string | undefined>;
  questions: Array<{
    id: string;
    name: string;
    type: string;
    value: unknown;
  }>;
  rawPayload?: Record<string, unknown>;
}

export interface IngestAssessmentResult {
  success: boolean;
  assessmentId: string;
  status: AssessmentStatus;
  patientId: string | null;
  vitalsRecorded: boolean;
  conflictReason?: string;
  syncStatus?: AssessmentSyncState;
  message?: string;
}

export interface IngestAssessmentDeps {
  ledgerRepo?: IAssessmentLedgerRepository;
  dispatchRepo?: IAssessmentDispatchRepository;
  patientGateway?: ERPNextPatientGateway;
  syncProjector?: IAssessmentSyncProjector;
}

function readOptionalQuestionString(
  questions: IngestAssessmentInput['questions'],
  predicate: (q: IngestAssessmentInput['questions'][number]) => boolean
): string | null {
  const match = questions.find(predicate);
  if (!match || match.value === undefined || match.value === null) {
    return null;
  }
  const str = String(match.value).trim();
  return str.length > 0 ? str : null;
}

function resolveModalityFromParams(urlParameters: Record<string, string | undefined>): AssessmentModality {
  const raw = urlParameters.modality;
  if (raw === 'online-care' || raw === 'physical-clinic') {
    return raw;
  }
  return 'unassigned';
}

export async function ingestAssessmentAction(
  input: IngestAssessmentInput,
  deps: IngestAssessmentDeps = {}
): Promise<IngestAssessmentResult> {
  const {
    ledgerRepo = assessmentLedgerRepository,
    dispatchRepo = assessmentDispatchRepository,
    patientGateway = new ERPNextPatientGateway(),
    syncProjector = erpnextAssessmentSyncProjector,
  } = deps;

  const {
    submissionId,
    formId,
    submittedAt,
    urlParameters = {},
    questions,
  } = input;

  const { vitals, clinicalFlags, rawUnmappedQuestions } = extractAssessmentAnalysis(formId, questions);

  const codeParam = urlParameters.code || urlParameters.patient_id;
  const appointmentParam = urlParameters.appointment || urlParameters.appointment_id || null;
  const phoneParam =
    urlParameters.phone ||
    readOptionalQuestionString(questions, (q) => q.name.includes('هاتف') || q.type === 'PhoneNumber') ||
    undefined;
  const nameParam =
    urlParameters.name ||
    readOptionalQuestionString(
      questions,
      (q) => q.name.includes('اسم') || q.name.toLowerCase().includes('name')
    ) ||
    undefined;
  const emailParam =
    urlParameters.email ||
    readOptionalQuestionString(questions, (q) => q.type === 'EmailInput') ||
    null;

  const identityRes = await resolvePatientIdentity(
    {
      code: codeParam,
      phone: phoneParam,
      fullName: nameParam,
      appointmentId: appointmentParam ?? undefined,
      age: vitals.age ?? undefined,
      gender: vitals.gender ?? undefined,
    },
    patientGateway
  );

  const isConflict =
    identityRes.status === 'CONFLICT_UNREGISTERED' ||
    identityRes.status === 'CONFLICT_AMBIGUOUS' ||
    identityRes.status === 'CONFLICT_TAMPERED' ||
    identityRes.status === 'CONFLICT_CANCELLED';

  const status: AssessmentStatus = isConflict ? 'Conflict' : 'Submitted';
  const resolvedPatientId = identityRes.resolvedPatient?.patientId || null;

  // Dynamically resolve form schema adapter from catalog or registry
  let sections: Record<string, unknown>;
  try {
    const formDef = await assessmentFormCatalogRepository.findByFormId(formId);
    const adapterKey = formDef?.schemaAdapterKey || formId;
    const adapter = formSchemaAdapterRegistry.resolve(adapterKey);
    sections = adapter
      ? adapter.extractSections(questions)
      : (adaptFilloutSubmission(formId, questions) as unknown as Record<string, unknown>);
  } catch {
    sections = adaptFilloutSubmission(formId, questions) as unknown as Record<string, unknown>;
  }

  let dispatchId: string | null = null;
  let effectiveAppointmentId = appointmentParam;

  if (effectiveAppointmentId) {
    try {
      const dispatchRecord = await dispatchRepo.findByAppointmentAndForm(effectiveAppointmentId, formId);
      dispatchId = dispatchRecord?.id ?? null;
    } catch (err) {
      console.warn('[Ingest Assessment] Dispatch lookup warning:', err);
    }
  } else if (resolvedPatientId && typeof dispatchRepo.findByPatientId === 'function') {
    try {
      const patientDispatches = await dispatchRepo.findByPatientId(resolvedPatientId);
      const pendingDispatch = patientDispatches.find(
        (d) => d.formId === formId && !d.submittedAssessmentId
      );
      if (pendingDispatch) {
        effectiveAppointmentId = pendingDispatch.appointmentId;
        dispatchId = pendingDispatch.id;
      }
    } catch (err) {
      console.warn('[Ingest Assessment] Auto dispatch link warning:', err);
    }
  }

  const assessmentUuid = crypto.randomUUID();
  const initialSyncState: AssessmentSyncState = {
    mariadb: { status: 'synced', remoteId: assessmentUuid, syncedAt: formatMariaDbDateTime(new Date()) },
    erpnext_assessment: { status: resolvedPatientId ? 'pending' : 'skipped_conflict' },
    erpnext_vitals: { status: resolvedPatientId ? 'pending' : 'skipped_conflict' },
  };

  const isFoodRecall =
    Boolean(sections.foodRecallAnalysis) ||
    urlParameters.assessment_type === 'food_recall' ||
    formId.toLowerCase().includes('recall');

  const isSymptomsAssessment =
    Boolean(sections.chiefComplaints) ||
    urlParameters.assessment_type === 'symptoms' ||
    formId === 'aevNFNY2Gcus';

  const resolvedAssessmentType: AssessmentType = isFoodRecall
    ? 'food_recall'
    : isSymptomsAssessment
    ? 'symptoms'
    : 'intake';
  const resolvedRecallScope: FoodRecallScope | null = isFoodRecall
    ? ((sections.foodRecallAnalysis as { recallMeta?: { recallScope?: FoodRecallScope } })?.recallMeta?.recallScope ?? '72-h')
    : null;

  const createdEntry = await ledgerRepo.create({
    id: assessmentUuid,
    externalSubmissionId: submissionId,
    formId,
    appointmentId: effectiveAppointmentId,
    dispatchId,
    patientId: resolvedPatientId,
    patientNameSubmitted: nameParam ?? null,
    patientPhoneSubmitted: phoneParam ?? null,
    patientEmailSubmitted: emailParam,
    status,
    modality: resolveModalityFromParams(urlParameters),
    assessmentType: resolvedAssessmentType,
    recallScope: resolvedRecallScope,
    identityTier: identityRes.status,
    conflictReason: identityRes.conflictReason ?? null,
    warnings: identityRes.warnings ?? [],
    vitals: {
      weightKg: vitals.weightKg,
      heightCm: vitals.heightCm,
      bmi: vitals.bmi,
      age: vitals.age,
      gender: vitals.gender,
    },
    clinicalFlags,
    sections: { ...sections },
    rawUnmappedQuestions,
    syncStatus: initialSyncState,
    erpnextAssessmentName: null,
    erpnextVitalsName: null,
    staffNotes: null,
    reviewedBy: null,
    reviewedAt: null,
    version: 1,
    submittedAt: formatMariaDbDateTime(submittedAt),
  });

  if (effectiveAppointmentId) {
    try {
      await dispatchRepo.linkSubmission(effectiveAppointmentId, formId, createdEntry.id);
    } catch (linkErr) {
      console.warn('[Ingest Assessment] Failed to link dispatch submission:', linkErr);
    }
  }

  const syncStatus = await syncProjector.syncResolvedAssessment(createdEntry);
  await ledgerRepo.updateSyncStatus(createdEntry.id, syncStatus, {
    erpnextAssessmentName: syncStatus.erpnext_assessment.remoteId ?? null,
    erpnextVitalsName: syncStatus.erpnext_vitals.remoteId ?? null,
  });

  // Fire-and-forget async n8n AI-Analysis trigger; never fails assessment ingestion
  void dispatchAiAnalysisWorkflow({
    assessmentId: createdEntry.id,
    externalSubmissionId: createdEntry.externalSubmissionId,
    formId: createdEntry.formId,
    assessmentType: createdEntry.assessmentType,
    patientId: createdEntry.patientId,
    patientName: createdEntry.patientNameSubmitted,
    patientPhone: createdEntry.patientPhoneSubmitted,
    patientEmail: createdEntry.patientEmailSubmitted,
    submittedAt: createdEntry.submittedAt,
    vitals: createdEntry.vitals,
    clinicalFlags: createdEntry.clinicalFlags,
    sections: createdEntry.sections,
    rawUnmappedQuestions: createdEntry.rawUnmappedQuestions,
  }).catch((err) => {
    console.warn('[Ingest Assessment] Async AI workflow trigger warning:', err);
  });

  return {
    success: true,
    assessmentId: createdEntry.id,
    status,
    patientId: resolvedPatientId,
    vitalsRecorded: syncStatus.erpnext_vitals.status === 'synced',
    conflictReason: identityRes.conflictReason,
    syncStatus,
    message: isConflict
      ? 'Assessment held in conflict queue for review'
      : 'Assessment linked and synced cleanly',
  };
}
