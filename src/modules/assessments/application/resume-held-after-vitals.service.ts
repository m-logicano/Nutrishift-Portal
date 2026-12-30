import { ASSESSMENT_CONFIG } from '@/config/assessments';
import { buildPersonalizedAssessmentUrl } from '@/lib/assessments/build-url';
import type {
  AssessmentModality,
  AssessmentVitals,
  DispatchChannel,
} from '../domain/assessment.types';
import { evaluateFormPrerequisites } from '../domain/evaluate-prerequisites';
import { assessmentDispatchRepository } from '../infrastructure/repositories/assessment-dispatch.repo';
import { assessmentFormCatalogRepository } from '../infrastructure/repositories/assessment-form-catalog.repo';
import { assessmentLedgerRepository } from '../infrastructure/repositories/assessment-ledger.repo';
import {
  buildEffectiveVitalsForAi,
  dispatchAiAnalysisWorkflow,
} from './dispatch-ai-analysis-workflow.service';
import {
  AssessmentDispatcherService,
  type IAssessmentDispatcherService,
} from './dispatch-assessment-link.service';
import type {
  IAssessmentDispatchRepository,
  IAssessmentFormCatalogRepository,
  IAssessmentLedgerRepository,
} from './ports/assessment.ports';
import { resolveAppointmentModality } from './resolve-appointment-modality';
import {
  resolveAppointmentAssessmentPrefill,
  type ResolvedAppointmentPrefill,
} from './resolve-appointment-prefill';

export interface ResumeHeldAfterVitalsDeps {
  dispatchRepo?: IAssessmentDispatchRepository;
  ledgerRepo?: IAssessmentLedgerRepository;
  catalogRepo?: Pick<IAssessmentFormCatalogRepository, 'findByFormId'>;
  dispatcher?: IAssessmentDispatcherService;
  resolveModality?: (appointmentId?: string | null) => Promise<AssessmentModality>;
  resolvePrefill?: (input: {
    appointmentId?: string | null;
    patientId?: string | null;
  }) => Promise<ResolvedAppointmentPrefill>;
  triggerAiWorkflow?: typeof dispatchAiAnalysisWorkflow;
}

export interface ResumeHeldAfterVitalsResult {
  dispatchesUnlocked: number;
  dispatchesAttempted: number;
  dispatchesSent: number;
  aiAnalysesDispatched: number;
}

/**
 * Automatically resumes held assessment dispatches (with atomic claim) and held n8n AI analyses
 * once appointment Vital Signs have been recorded.
 */
export async function resumeHeldAssessmentFlowsForAppointment(
  appointmentId: string,
  patientId?: string | null,
  deps: ResumeHeldAfterVitalsDeps = {}
): Promise<ResumeHeldAfterVitalsResult> {
  if (!appointmentId?.trim()) {
    return {
      dispatchesUnlocked: 0,
      dispatchesAttempted: 0,
      dispatchesSent: 0,
      aiAnalysesDispatched: 0,
    };
  }

  const dispatchRepo = deps.dispatchRepo ?? assessmentDispatchRepository;
  const ledgerRepo = deps.ledgerRepo ?? assessmentLedgerRepository;
  const catalogRepo = deps.catalogRepo ?? assessmentFormCatalogRepository;
  const dispatcher = deps.dispatcher ?? new AssessmentDispatcherService();
  const triggerAi = deps.triggerAiWorkflow ?? dispatchAiAnalysisWorkflow;

  const [heldDispatches, heldAssessments] = await Promise.all([
    dispatchRepo.listHeldByAppointment
      ? dispatchRepo.listHeldByAppointment(appointmentId)
      : dispatchRepo.listHeldForAutoDispatchByAppointment
        ? dispatchRepo.listHeldForAutoDispatchByAppointment(appointmentId)
        : Promise.resolve([]),
    ledgerRepo.listHeldForAiAnalysisByAppointment
      ? ledgerRepo.listHeldForAiAnalysisByAppointment(appointmentId)
      : Promise.resolve([]),
  ]);

  if (heldDispatches.length === 0 && heldAssessments.length === 0) {
    return {
      dispatchesUnlocked: 0,
      dispatchesAttempted: 0,
      dispatchesSent: 0,
      aiAnalysesDispatched: 0,
    };
  }

  const resolvedPatientId =
    patientId || heldDispatches[0]?.patientId || heldAssessments[0]?.patientId || null;

  const [modality, prefill] = await Promise.all([
    deps.resolveModality
      ? deps.resolveModality(appointmentId)
      : resolveAppointmentModality(appointmentId),
    deps.resolvePrefill
      ? deps.resolvePrefill({ appointmentId, patientId: resolvedPatientId })
      : resolveAppointmentAssessmentPrefill({ appointmentId, patientId: resolvedPatientId }),
  ]);

  let dispatchesUnlocked = 0;
  let dispatchesAttempted = 0;
  let dispatchesSent = 0;

  for (const held of heldDispatches) {
    const formDef = await catalogRepo.findByFormId(held.formId).catch(() => null);
    const evalRes = evaluateFormPrerequisites({
      formSchema: formDef?.formSchema,
      modality,
      prefill: {
        patientCode: held.patientId,
        appointmentId: held.appointmentId,
        patientPhone: held.patientPhone,
        patientName: held.patientName,
        patientEmail: held.patientEmail || prefill.patientEmail,
        vitals: prefill.vitals,
      },
    });

    if (!evalRes.satisfied && evalRes.blockDispatch) {
      continue;
    }

    // Manual-send held forms transition to 'pending' with a fresh URL once vitals exist
    if (!held.autoDispatchWhenReady) {
      if (dispatchRepo.unlockHeldDispatch) {
        const unlockedUrl = buildPersonalizedAssessmentUrl({
          appointmentId: held.appointmentId,
          patientId: held.patientId,
          patientName: held.patientName,
          patientPhone: held.patientPhone ?? '',
          patientEmail: held.patientEmail ?? prefill.patientEmail,
          vitals: prefill.vitals,
          modality,
          formId: held.formId,
          baseFormUrl: formDef?.baseUrl,
          urlParamsMapping: formDef?.urlParams,
          formSchema: formDef?.formSchema,
        });
        const unlocked = await dispatchRepo.unlockHeldDispatch(
          held.appointmentId,
          held.formId,
          unlockedUrl
        );
        if (unlocked) {
          dispatchesUnlocked += 1;
        }
      }
      continue;
    }

    const claimed = dispatchRepo.claimHeldDispatchForAutoSend
      ? await dispatchRepo.claimHeldDispatchForAutoSend(held.appointmentId, held.formId)
      : true;
    if (!claimed) {
      continue;
    }

    dispatchesAttempted += 1;
    const channels: DispatchChannel[] =
      held.autoDispatchChannels && held.autoDispatchChannels.length > 0
        ? held.autoDispatchChannels
        : [held.primaryChannel || ASSESSMENT_CONFIG.dispatch.primaryChannel];

    try {
      const result = await dispatcher.dispatchAssessmentInvitation({
        appointmentId: held.appointmentId,
        patientId: held.patientId,
        patientName: held.patientName,
        patientPhone: held.patientPhone ?? '',
        patientEmail: held.patientEmail ?? prefill.patientEmail,
        customerId: '',
        formId: held.formId,
        baseFormUrl: formDef?.baseUrl,
        urlParamsMapping: formDef?.urlParams,
        formSchema: formDef?.formSchema,
        vitals: prefill.vitals,
        modality,
        targetChannels: channels,
        attemptKey: ASSESSMENT_CONFIG.dispatch.prereqUnlockAttemptKey,
        dispatchMode: 'outbox',
      });
      if (['sent', 'partial', 'pending'].includes(result.dispatchStatus)) {
        dispatchesSent += 1;
      }
    } catch (err) {
      console.error(
        `[resumeHeldAssessmentFlowsForAppointment] Auto-dispatch failed for ${held.appointmentId}/${held.formId}:`,
        err
      );
      if (dispatchRepo.restoreHeldDispatchAutoSend) {
        await dispatchRepo.restoreHeldDispatchAutoSend(held.appointmentId, held.formId).catch(() => {});
      }
    }
  }

  let aiAnalysesDispatched = 0;

  for (const entry of heldAssessments) {
    const formDef = await catalogRepo.findByFormId(entry.formId).catch(() => null);
    const effectiveModality = entry.modality === 'unassigned' ? modality : entry.modality;
    const effectiveVitals = buildEffectiveVitalsForAi(entry.vitals, prefill.vitals);

    const evalRes = evaluateFormPrerequisites({
      formSchema: formDef?.formSchema,
      modality: effectiveModality,
      prefill: {
        patientCode: entry.patientId,
        appointmentId: entry.appointmentId,
        patientPhone: entry.patientPhoneSubmitted,
        patientName: entry.patientNameSubmitted,
        patientEmail: entry.patientEmailSubmitted ?? prefill.patientEmail,
        vitals: {
          ...prefill.vitals,
          weightKg: effectiveVitals.weightKg ?? null,
          heightCm: effectiveVitals.heightCm ?? null,
          bmi: effectiveVitals.bmi ?? null,
          age: effectiveVitals.age ?? null,
          gender: effectiveVitals.gender ?? null,
        },
      },
    });

    if (!evalRes.satisfied && evalRes.holdAiAnalysisIfMissing) {
      continue;
    }

    const aiRes = await triggerAi({
      assessmentId: entry.id,
      externalSubmissionId: entry.externalSubmissionId,
      formId: entry.formId,
      assessmentType: entry.assessmentType,
      patientId: entry.patientId,
      patientName: entry.patientNameSubmitted,
      patientPhone: entry.patientPhoneSubmitted,
      patientEmail: entry.patientEmailSubmitted,
      submittedAt: entry.submittedAt,
      vitals: effectiveVitals as Partial<AssessmentVitals>,
      clinicalFlags: entry.clinicalFlags,
      sections: entry.sections,
      rawUnmappedQuestions: entry.rawUnmappedQuestions,
    });

    if (ledgerRepo.updateAiAnalysisStatus) {
      await ledgerRepo.updateAiAnalysisStatus(entry.id, aiRes.dispatched ? 'dispatched' : 'failed');
    }
    if (aiRes.dispatched) {
      aiAnalysesDispatched += 1;
    }
  }

  return { dispatchesUnlocked, dispatchesAttempted, dispatchesSent, aiAnalysesDispatched };
}

/**
 * Resumes held assessment dispatches across a patient's appointments after unlinked vitals
 * are recorded (when fallback policy allows unlinked vitals to satisfy prerequisites).
 */
export async function resumeHeldAssessmentFlowsForPatient(
  patientId: string,
  deps: ResumeHeldAfterVitalsDeps = {}
): Promise<ResumeHeldAfterVitalsResult> {
  const empty: ResumeHeldAfterVitalsResult = {
    dispatchesUnlocked: 0,
    dispatchesAttempted: 0,
    dispatchesSent: 0,
    aiAnalysesDispatched: 0,
  };
  if (
    !patientId?.trim() ||
    ASSESSMENT_CONFIG.prerequisites.vitalsFallbackPolicy === 'appointment_only'
  ) {
    return empty;
  }

  const dispatchRepo = deps.dispatchRepo ?? assessmentDispatchRepository;
  const dispatches = await dispatchRepo.findByPatientId(patientId.trim());
  const heldAppointmentIds = Array.from(
    new Set(
      dispatches
        .filter((d) => d.dispatchStatus === 'awaiting_prerequisites' && !d.submittedAssessmentId)
        .map((d) => d.appointmentId)
        .filter(Boolean)
    )
  );

  const totals = { ...empty };
  for (const appointmentId of heldAppointmentIds) {
    const res = await resumeHeldAssessmentFlowsForAppointment(appointmentId, patientId, deps);
    totals.dispatchesUnlocked += res.dispatchesUnlocked;
    totals.dispatchesAttempted += res.dispatchesAttempted;
    totals.dispatchesSent += res.dispatchesSent;
    totals.aiAnalysesDispatched += res.aiAnalysesDispatched;
  }
  return totals;
}
