import type {
  AppointmentAssessmentsModalPayload,
  AppointmentFormInstanceCard,
  AssessmentStatus,
} from '../domain/assessment.types';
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
import {
  resolveAppointmentAssessmentPrefill,
  type ResolvedAppointmentPrefill,
} from './resolve-appointment-prefill';

export interface AppointmentAssessmentsQueryDeps {
  dispatchRepo?: IAssessmentDispatchRepository;
  ledgerRepo?: IAssessmentLedgerRepository;
  catalogRepo?: MariaDbAssessmentFormCatalogRepository;
  resolvePrefill?: (input: {
    appointmentId?: string | null;
    patientId?: string | null;
  }) => Promise<ResolvedAppointmentPrefill>;
}

export class AppointmentAssessmentsQueryService {
  private dispatchRepo: IAssessmentDispatchRepository;
  private ledgerRepo: IAssessmentLedgerRepository;
  private catalogRepo: MariaDbAssessmentFormCatalogRepository;
  private resolvePrefill: (input: {
    appointmentId?: string | null;
    patientId?: string | null;
  }) => Promise<ResolvedAppointmentPrefill>;

  constructor(deps: AppointmentAssessmentsQueryDeps = {}) {
    this.dispatchRepo = deps.dispatchRepo ?? assessmentDispatchRepository;
    this.ledgerRepo = deps.ledgerRepo ?? assessmentLedgerRepository;
    this.catalogRepo = deps.catalogRepo ?? assessmentFormCatalogRepository;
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

    // Auto-reconcile pending dispatches against actual communication messages
    const hasPendingDispatches = dispatches.some((d) => d.dispatchStatus === 'pending');
    let dispatchedCommMessages: Array<{ status: string; id: string }> = [];
    if (hasPendingDispatches) {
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
    if (dispatches.length > 0) {
      prefill = await this.resolvePrefill({
        appointmentId,
        patientId: patientId || null,
      });
    }

    for (const d of dispatches) {
      processedFormIds.add(d.formId);
      const formDef = catalogMap.get(d.formId);
      const matchedPa = assessments.find(
        (pa) => (d.submittedAssessmentId && pa.id === d.submittedAssessmentId) || pa.formId === d.formId
      );
      const isCompleted = Boolean(d.submittedAssessmentId) || Boolean(matchedPa);
      let resolvedUrl = d.assessmentUrl;
      if (!isCompleted && formDef && prefill) {
        resolvedUrl = buildPersonalizedAssessmentUrl({
          appointmentId,
          patientId: d.patientId,
          patientName: d.patientName,
          patientPhone: d.patientPhone || '',
          patientEmail: d.patientEmail || prefill.patientEmail,
          vitals: prefill.vitals,
          formId: d.formId,
          baseFormUrl: formDef.baseUrl,
          urlParamsMapping: formDef.urlParams,
          formSchema: formDef.formSchema,
        });
      }

      let currentStatus = d.dispatchStatus;
      if (currentStatus === 'pending' && dispatchedCommMessages.length > 0) {
        currentStatus = 'sent';
        this.dispatchRepo
          .markAttemptOutcome(appointmentId, d.formId, {
            dispatchStatus: 'sent',
            channelResults: {
              whatsapp: {
                status: 'sent',
                messageId: dispatchedCommMessages[0].id,
                providerType: 'whatsapp',
              },
            },
            providerMessageId: dispatchedCommMessages[0].id,
            lastError: null,
          })
          .catch((err) =>
            console.warn('[AppointmentAssessmentsQueryService] Reconcile persist error:', err)
          );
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
      pendingForms,
      completedForms,
      assignableForms,
    };
  }
}

export const appointmentAssessmentsQueryService = new AppointmentAssessmentsQueryService();
