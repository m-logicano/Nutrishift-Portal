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

export interface AppointmentAssessmentsQueryDeps {
  dispatchRepo?: IAssessmentDispatchRepository;
  ledgerRepo?: IAssessmentLedgerRepository;
  catalogRepo?: MariaDbAssessmentFormCatalogRepository;
}

export class AppointmentAssessmentsQueryService {
  private dispatchRepo: IAssessmentDispatchRepository;
  private ledgerRepo: IAssessmentLedgerRepository;
  private catalogRepo: MariaDbAssessmentFormCatalogRepository;

  constructor(deps: AppointmentAssessmentsQueryDeps = {}) {
    this.dispatchRepo = deps.dispatchRepo ?? assessmentDispatchRepository;
    this.ledgerRepo = deps.ledgerRepo ?? assessmentLedgerRepository;
    this.catalogRepo = deps.catalogRepo ?? assessmentFormCatalogRepository;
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

    for (const d of dispatches) {
      processedFormIds.add(d.formId);
      const formDef = catalogMap.get(d.formId);
      const matchedPa = assessments.find(
        (pa) => (d.submittedAssessmentId && pa.id === d.submittedAssessmentId) || pa.formId === d.formId
      );
      const isCompleted = Boolean(d.submittedAssessmentId) || Boolean(matchedPa);

      const card: AppointmentFormInstanceCard = {
        formId: d.formId,
        formKind: formDef?.formKind ?? 'external',
        formTitleAr: formDef?.titleAr ?? 'استمارة التقييم',
        formTitleEn: formDef?.titleEn ?? 'Assessment Form',
        formDescriptionAr: formDef?.descriptionAr ?? null,
        platform: formDef?.platform ?? 'fillout',
        assignmentSource: d.assignmentSource ?? 'rule_auto',
        assignmentRuleId: d.assignmentRuleId ?? null,
        assignedBy: d.assignedBy ?? null,
        assessmentUrl: d.assessmentUrl,
        dispatchStatus: d.dispatchStatus,
        primaryChannel: d.primaryChannel,
        attemptCount: d.attemptCount,
        lastError: d.lastError,
        lastDispatchedAt: d.lastDispatchedAt,
        submittedAssessmentId: d.submittedAssessmentId ?? matchedPa?.id ?? null,
        submissionStatus: (matchedPa?.status as AssessmentStatus) ?? (isCompleted ? 'Submitted' : null),
        submittedAt: matchedPa?.submittedAt ?? null,
        completenessScore: matchedPa ? 100 : null,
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
      }));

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
