import type {
  AppointmentAssessmentsModalPayload,
  AppointmentFormInstanceCard,
  AssessmentModality,
  AssessmentStatus,
} from '../domain/assessment.types';
import { evaluateFormPrerequisites } from '../domain/evaluate-prerequisites';
import type {
  IAssessmentDispatchRepository,
  IAssessmentLedgerRepository,
} from './ports/assessment.ports';
import { assessmentDispatchRepository } from '../infrastructure/repositories/assessment-dispatch.repo';
import { assessmentLedgerRepository } from '../infrastructure/repositories/assessment-ledger.repo';
import {
  assessmentFormCatalogRepository,
  type MariaDbAssessmentFormCatalogRepository,
} from '../infrastructure/repositories/assessment-form-catalog.repo';
import { buildPersonalizedAssessmentUrl } from '@/lib/assessments/build-url';
import { resolveBilingualPatientSalutations } from '@/modules/occupations/application/salutation.service';
import { resolveAppointmentModality } from './resolve-appointment-modality';
import {
  resolveAppointmentAssessmentPrefill,
  type ResolvedAppointmentPrefill,
} from './resolve-appointment-prefill';

export interface AppointmentAssessmentsQueryDeps {
  dispatchRepo?: IAssessmentDispatchRepository;
  ledgerRepo?: IAssessmentLedgerRepository;
  catalogRepo?: MariaDbAssessmentFormCatalogRepository;
  resolveModality?: (appointmentId?: string | null) => Promise<AssessmentModality>;
  resolvePrefill?: (input: {
    appointmentId?: string | null;
    patientId?: string | null;
  }) => Promise<ResolvedAppointmentPrefill>;
}

interface ReconcilableCommMessage {
  id: string;
  status: string;
  channel: string;
  provider_type: string;
  body?: string | null;
  metadata_json?: Record<string, unknown> | null;
}

function findMatchingCommMessageForForm(
  messages: ReadonlyArray<ReconcilableCommMessage>,
  formId: string,
  baseUrl?: string | null
): ReconcilableCommMessage | undefined {
  const normalizedBaseUrl = baseUrl?.trim().replace(/\/+$/, '');
  return messages.find((m) => {
    const metaFormId = m.metadata_json?.formId;
    if (typeof metaFormId === 'string' && metaFormId.trim()) {
      return metaFormId.trim() === formId;
    }
    const body = m.body ?? '';
    if (!body) {
      return false;
    }
    if (body.includes(formId)) {
      return true;
    }
    return Boolean(normalizedBaseUrl && body.includes(normalizedBaseUrl));
  });
}

export class AppointmentAssessmentsQueryService {
  private dispatchRepo: IAssessmentDispatchRepository;
  private ledgerRepo: IAssessmentLedgerRepository;
  private catalogRepo: MariaDbAssessmentFormCatalogRepository;
  private resolveModality: (appointmentId?: string | null) => Promise<AssessmentModality>;
  private resolvePrefill: (input: {
    appointmentId?: string | null;
    patientId?: string | null;
  }) => Promise<ResolvedAppointmentPrefill>;

  constructor(deps: AppointmentAssessmentsQueryDeps = {}) {
    this.dispatchRepo = deps.dispatchRepo ?? assessmentDispatchRepository;
    this.ledgerRepo = deps.ledgerRepo ?? assessmentLedgerRepository;
    this.catalogRepo = deps.catalogRepo ?? assessmentFormCatalogRepository;
    this.resolveModality = deps.resolveModality ?? resolveAppointmentModality;
    this.resolvePrefill = deps.resolvePrefill ?? resolveAppointmentAssessmentPrefill;
  }

  async getAppointmentAssessmentsModalPayload(
    appointmentId: string
  ): Promise<AppointmentAssessmentsModalPayload> {
    const [dispatches, assessments, catalogForms] = await Promise.all([
      this.dispatchRepo.findAllByAppointmentId(appointmentId),
      this.ledgerRepo.findByAppointmentId
        ? this.ledgerRepo.findByAppointmentId(appointmentId)
        : Promise.resolve([]),
      this.catalogRepo.listAll({ activeOnly: true }),
    ]);

    const catalogMap = new Map(catalogForms.map((f) => [f.formId, f]));

    let patientId = '';
    let patientName = '';
    let patientPhone: string | null = null;
    const appointmentStatus = 'Scheduled';

    if (dispatches.length > 0) {
      patientId = dispatches[0].patientId;
      patientName = dispatches[0].patientName;
      patientPhone = dispatches[0].patientPhone;
    } else if (assessments.length > 0) {
      patientId = assessments[0].patientId || '';
      patientName = assessments[0].patientNameSubmitted || '';
      patientPhone = assessments[0].patientPhoneSubmitted;
    }

    const pendingForms: AppointmentFormInstanceCard[] = [];
    const completedForms: AppointmentFormInstanceCard[] = [];
    const processedFormIds = new Set<string>();

    // Auto-reconcile pending/unlocked dispatches against actual communication messages per form
    const hasReconcilableDispatches = dispatches.some(
      (d) => d.dispatchStatus === 'pending' || d.dispatchStatus === 'awaiting_prerequisites'
    );
    let dispatchedCommMessages: ReconcilableCommMessage[] = [];
    if (hasReconcilableDispatches) {
      try {
        const { communicationMessageRepo } = await import(
          '@/modules/communications/infrastructure/communication-message.repo'
        );
        const commMsgs = await communicationMessageRepo.findByCorrelationId(appointmentId);
        dispatchedCommMessages = commMsgs.filter(
          (m) =>
            m.source_module === 'assessments' &&
            ['dispatched', 'delivered', 'read'].includes(m.status)
        );
      } catch (err) {
        console.warn(
          '[AppointmentAssessmentsQueryService] Comm message reconciliation skipped:',
          err
        );
      }
    }

    let prefill: ResolvedAppointmentPrefill | null = null;
    let modality: AssessmentModality = 'unassigned';
    let patientSalutationAr: string | null = null;
    let patientSalutationEn: string | null = null;
    if (dispatches.length > 0) {
      [prefill, modality] = await Promise.all([
        this.resolvePrefill({
          appointmentId,
          patientId: patientId || null,
        }),
        this.resolveModality(appointmentId),
      ]);
      try {
        const salutations = await resolveBilingualPatientSalutations({
          patientName: patientName || prefill.patientName,
          occupation: prefill.occupation,
          gender: prefill.vitals?.gender,
        });
        patientSalutationAr = salutations.ar;
        patientSalutationEn = salutations.en;
      } catch (err) {
        console.warn('[AppointmentAssessmentsQueryService] Salutation resolution skipped:', err);
      }
    }

    for (const d of dispatches) {
      processedFormIds.add(d.formId);
      const formDef = catalogMap.get(d.formId);
      const matchedPa = assessments.find(
        (pa) => (d.submittedAssessmentId && pa.id === d.submittedAssessmentId) || pa.formId === d.formId
      );
      const isCompleted = Boolean(d.submittedAssessmentId) || Boolean(matchedPa);
      const prereqEval = !isCompleted
        ? evaluateFormPrerequisites({
            formSchema: formDef?.formSchema,
            modality,
            prefill: {
              patientCode: d.patientId,
              appointmentId,
              patientPhone: d.patientPhone,
              patientName: d.patientName,
              patientEmail: d.patientEmail || prefill?.patientEmail,
              vitals: prefill?.vitals,
            },
          })
        : null;
      const isBlockedByPrereqs = Boolean(
        prereqEval && !prereqEval.satisfied && prereqEval.blockDispatch
      );

      let resolvedUrl = isBlockedByPrereqs ? '' : d.assessmentUrl;
      if (!isCompleted && !isBlockedByPrereqs && formDef && prefill) {
        resolvedUrl = buildPersonalizedAssessmentUrl({
          appointmentId,
          patientId: d.patientId,
          patientName: d.patientName,
          patientPhone: d.patientPhone || '',
          patientEmail: d.patientEmail || prefill.patientEmail,
          vitals: prefill.vitals,
          modality,
          formId: d.formId,
          baseFormUrl: formDef.baseUrl,
          urlParamsMapping: formDef.urlParams,
          formSchema: formDef.formSchema,
        });
      }

      let currentStatus = isBlockedByPrereqs ? ('awaiting_prerequisites' as const) : d.dispatchStatus;
      const matchedCommMsg =
        !isBlockedByPrereqs &&
        resolvedUrl &&
        (currentStatus === 'pending' || currentStatus === 'awaiting_prerequisites')
          ? findMatchingCommMessageForForm(dispatchedCommMessages, d.formId, formDef?.baseUrl)
          : undefined;
      if (matchedCommMsg) {
        const channelKey = matchedCommMsg.channel === 'email' ? 'email' : 'whatsapp';
        currentStatus = 'sent';
        this.dispatchRepo
          .markAttemptOutcome(appointmentId, d.formId, {
            dispatchStatus: 'sent',
            channelResults: {
              [channelKey]: {
                status: 'sent',
                messageId: matchedCommMsg.id,
                providerType: matchedCommMsg.provider_type,
              },
            },
            providerMessageId: matchedCommMsg.id,
            lastError: null,
          })
          .catch((err) =>
            console.warn('[AppointmentAssessmentsQueryService] Reconcile persist error:', err)
          );
      } else if (!isBlockedByPrereqs && currentStatus === 'awaiting_prerequisites') {
        currentStatus = 'pending';
      }

      const isManual = Boolean(
        currentStatus === 'sent' &&
          (d.channelResults?.whatsapp?.providerType === 'manual_staff' ||
            (d.providerMessageId && d.providerMessageId.startsWith('manual-')))
      );

      const card: AppointmentFormInstanceCard = {
        formId: d.formId,
        formKind: formDef?.formKind ?? 'external',
        formTitleAr: formDef?.titleAr ?? 'استمارة التقييم',
        formTitleEn: formDef?.titleEn ?? 'Assessment Form',
        formDescriptionAr: formDef?.descriptionAr ?? null,
        dispatchMessageAr: formDef?.dispatchMessageAr ?? null,
        dispatchMessageEn: formDef?.dispatchMessageEn ?? null,
        platform: formDef?.platform ?? 'fillout',
        sortOrder: formDef?.sortOrder ?? 100,
        assignmentSource: d.assignmentSource ?? 'rule_auto',
        assignmentRuleId: d.assignmentRuleId ?? null,
        assignedBy: d.assignedBy ?? null,
        assessmentUrl: resolvedUrl,
        dispatchStatus: currentStatus,
        primaryChannel: d.primaryChannel,
        attemptCount: d.attemptCount,
        lastError: d.lastError,
        lastDispatchedAt: d.lastDispatchedAt,
        submittedAssessmentId: d.submittedAssessmentId ?? matchedPa?.id ?? null,
        submissionStatus: (matchedPa?.status as AssessmentStatus) ?? (isCompleted ? 'Submitted' : null),
        submittedAt: matchedPa?.submittedAt ?? null,
        completenessScore: matchedPa ? 100 : null,
        isManualConfirmed: isManual,
        prerequisitesSatisfied: !isBlockedByPrereqs,
        missingPrerequisites: prereqEval?.missingKeys ?? [],
        autoDispatchWhenReady: Boolean(d.autoDispatchWhenReady),
      };

      if (isCompleted) {
        completedForms.push(card);
      } else {
        pendingForms.push(card);
      }
    }

    for (const pa of assessments) {
      if (!processedFormIds.has(pa.formId)) {
        processedFormIds.add(pa.formId);
        const formDef = catalogMap.get(pa.formId);
        completedForms.push({
          formId: pa.formId,
          formKind: formDef?.formKind ?? 'external',
          formTitleAr: formDef?.titleAr ?? 'استمارة التقييم',
          formTitleEn: formDef?.titleEn ?? 'Assessment Form',
          formDescriptionAr: formDef?.descriptionAr ?? null,
          platform: formDef?.platform ?? 'fillout',
          sortOrder: formDef?.sortOrder ?? 100,
          assignmentSource: 'webhook_unscheduled',
          assignmentRuleId: null,
          assignedBy: null,
          assessmentUrl: '',
          dispatchStatus: 'sent',
          primaryChannel: 'whatsapp',
          attemptCount: 0,
          lastError: null,
          lastDispatchedAt: null,
          submittedAssessmentId: pa.id,
          submissionStatus: pa.status,
          submittedAt: pa.submittedAt,
          completenessScore: 100,
          isManualConfirmed: false,
          prerequisitesSatisfied: true,
          missingPrerequisites: [],
          autoDispatchWhenReady: false,
        });
      }
    }

    const assignedFormIds = new Set([
      ...pendingForms.map((f) => f.formId),
      ...completedForms.map((f) => f.formId),
    ]);

    const assignableForms = catalogForms
      .filter((f) => f.allowMultiplePerAppointment || !assignedFormIds.has(f.formId))
      .map((f) => ({
        formId: f.formId,
        formKind: f.formKind,
        titleAr: f.titleAr,
        titleEn: f.titleEn,
        platform: f.platform,
        sortOrder: f.sortOrder ?? 100,
      }));

    const sortByPriority = <
      T extends { sortOrder?: number; formTitleAr?: string; titleAr?: string }
    >(
      a: T,
      b: T
    ) => {
      const orderA = a.sortOrder ?? 100;
      const orderB = b.sortOrder ?? 100;
      if (orderA !== orderB) {
        return orderA - orderB;
      }
      const titleA = ('formTitleAr' in a ? a.formTitleAr : a.titleAr) ?? '';
      const titleB = ('formTitleAr' in b ? b.formTitleAr : b.titleAr) ?? '';
      return titleA.localeCompare(titleB, 'ar');
    };

    pendingForms.sort(sortByPriority);
    completedForms.sort(sortByPriority);
    assignableForms.sort(sortByPriority);

    return {
      appointmentId,
      appointmentStatus,
      patientId,
      patientName,
      patientPhone,
      patientSalutationAr,
      patientSalutationEn,
      pendingForms,
      completedForms,
      assignableForms,
    };
  }
}

export const appointmentAssessmentsQueryService = new AppointmentAssessmentsQueryService();
