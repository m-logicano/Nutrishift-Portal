import crypto from 'node:crypto';
import { formatMariaDbDateTime } from '@/server/db/schema';
import { resolvePatientIdentity } from '@/modules/patients/application/resolve-patient-identity';
import { ERPNextPatientGateway } from '@/modules/patients/infrastructure/erpnext-patient.gateway';
import { extractAssessmentAnalysis } from '../domain/vitals-extractor';
import { evaluateFormPrerequisites } from '../domain/evaluate-prerequisites';
import { adaptFilloutSubmission } from '../infrastructure/adapters/fillout.adapter';
import { formSchemaAdapterRegistry } from '@/config/forms/registry';
import { assessmentFormCatalogRepository } from '../infrastructure/repositories/assessment-form-catalog.repo';
import { assessmentDispatchRepository } from '../infrastructure/repositories/assessment-dispatch.repo';
import { assessmentLedgerRepository } from '../infrastructure/repositories/assessment-ledger.repo';
import { erpnextAssessmentSyncProjector } from '../infrastructure/sync/erpnext-assessment-sync.projector';
import {
  buildEffectiveVitalsForAi,
  dispatchAiAnalysisWorkflow,
} from './dispatch-ai-analysis-workflow.service';
import { resolveAppointmentModality } from './resolve-appointment-modality';
import { resolveAppointmentAssessmentPrefill } from './resolve-appointment-prefill';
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
  resolveModality?: (
    appointmentId?: string | null,
    fallbackHint?: string | null
  ) => Promise<AssessmentModality>;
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
      email: emailParam ?? undefined,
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
  let formDef = null;
  try {
    formDef = await assessmentFormCatalogRepository.findByFormId(formId);
  } catch {
    formDef = null;
  }

  let sections: Record<string, unknown>;
  try {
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

  const resolvedModality = deps.resolveModality
    ? await deps.resolveModality(effectiveAppointmentId, urlParameters.modality)
    : await resolveAppointmentModality(effectiveAppointmentId, urlParameters.modality);

  const submittedVitals = {
    weightKg: vitals.weightKg,
    heightCm: vitals.heightCm,
    bmi: vitals.bmi,
    age: vitals.age,
    gender: vitals.gender,
  };

  let aiHydrationPrefill = null;
  if (effectiveAppointmentId) {
    try {
      aiHydrationPrefill = await resolveAppointmentAssessmentPrefill({
        appointmentId: effectiveAppointmentId,
        patientId: resolvedPatientId,
      });
    } catch {
      aiHydrationPrefill = null;
    }
  }

  const effectiveVitalsForAi = buildEffectiveVitalsForAi(
    submittedVitals,
    aiHydrationPrefill?.vitals
  );
  const aiPrereqEval = evaluateFormPrerequisites({
    formSchema: formDef?.formSchema,
    modality: resolvedModality,
    prefill: {
      patientCode: resolvedPatientId,
      appointmentId: effectiveAppointmentId,
      patientPhone: phoneParam,
      patientName: nameParam,
      patientEmail: emailParam ?? aiHydrationPrefill?.patientEmail,
      vitals: {
        ...aiHydrationPrefill?.vitals,
        weightKg: effectiveVitalsForAi.weightKg ?? null,
        heightCm: effectiveVitalsForAi.heightCm ?? null,
        bmi: effectiveVitalsForAi.bmi ?? null,
        age: effectiveVitalsForAi.age ?? null,
        gender: effectiveVitalsForAi.gender ?? null,
      },
    },
  });
  const shouldHoldAiAnalysis = !aiPrereqEval.satisfied && aiPrereqEval.holdAiAnalysisIfMissing;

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
    modality: resolvedModality,
    assessmentType: resolvedAssessmentType,
    recallScope: resolvedRecallScope,
    identityTier: identityRes.status,
    conflictReason: identityRes.conflictReason ?? null,
    warnings: identityRes.warnings ?? [],
    vitals: submittedVitals,
    clinicalFlags,
    sections: { ...sections },
    rawUnmappedQuestions,
    syncStatus: initialSyncState,
    aiAnalysisStatus: shouldHoldAiAnalysis ? 'awaiting_prerequisites' : 'pending',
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

  // Trigger n8n AI-Analysis only when prerequisites are satisfied; otherwise hold until vitals arrive.
  // Awaited because n8n responds immediately (responseMode: onReceived) and Vercel freezes un-awaited work.
  if (!shouldHoldAiAnalysis) {
    try {
      const aiRes = await dispatchAiAnalysisWorkflow({
        assessmentId: createdEntry.id,
        externalSubmissionId: createdEntry.externalSubmissionId,
        formId: createdEntry.formId,
        assessmentType: createdEntry.assessmentType,
        patientId: createdEntry.patientId,
        patientName: createdEntry.patientNameSubmitted,
        patientPhone: createdEntry.patientPhoneSubmitted,
        patientEmail: createdEntry.patientEmailSubmitted,
        submittedAt: createdEntry.submittedAt,
        vitals: effectiveVitalsForAi,
        clinicalFlags: createdEntry.clinicalFlags,
        sections: createdEntry.sections,
        rawUnmappedQuestions: createdEntry.rawUnmappedQuestions,
      });
      if (ledgerRepo.updateAiAnalysisStatus) {
        await ledgerRepo.updateAiAnalysisStatus(
          createdEntry.id,
          aiRes.dispatched ? 'dispatched' : 'failed'
        );
      }
    } catch (err) {
      console.error('[Ingest Assessment] AI workflow trigger error:', err);
      if (ledgerRepo.updateAiAnalysisStatus) {
        await ledgerRepo.updateAiAnalysisStatus(createdEntry.id, 'failed').catch(() => {});
      }
    }
  }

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
