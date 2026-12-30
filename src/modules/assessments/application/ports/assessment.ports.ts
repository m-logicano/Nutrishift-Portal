import type {
  AiAnalysisStatus,
  AnalysisValidationDefect,
  AppointmentAssessmentDispatch,
  AppointmentAssessmentSummary,
  AssessmentAiMeta,
  AssessmentAssignmentRule,
  AssessmentFormDefinition,
  AssessmentModality,
  AssessmentStatus,
  AssessmentSyncState,
  AssignmentSource,
  DispatchChannel,
  DispatchStatus,
  DoctorSectionNoteEntry,
  PatientAssessmentLedgerEntry,
  SectionAiAnalysisEntry,
} from '../../domain/assessment.types';

export interface UpsertDispatchInitialInput {
  appointmentId: string;
  patientId: string;
  patientName: string;
  patientPhone: string | null;
  patientEmail: string | null;
  formId: string;
  assessmentUrl: string;
  primaryChannel: DispatchChannel;
  dispatchStatus?: DispatchStatus;
  assignmentSource?: AssignmentSource;
  assignmentRuleId?: string | null;
  assignedBy?: string | null;
  autoDispatchWhenReady?: boolean;
  autoDispatchChannels?: DispatchChannel[] | null;
}

export interface MarkDispatchOutcomeInput {
  dispatchStatus: DispatchStatus;
  channelResults: AppointmentAssessmentDispatch['channelResults'];
  providerMessageId?: string | null;
  lastError?: string | null;
  autoDispatchWhenReady?: boolean;
  autoDispatchChannels?: DispatchChannel[] | null;
}

export interface ListAwaitingDispatchesOptions {
  appointmentIds?: string[];
  limit?: number;
}

export interface IAssessmentDispatchRepository {
  upsertInitial(input: UpsertDispatchInitialInput): Promise<AppointmentAssessmentDispatch>;
  upsertForAppointmentForm(input: UpsertDispatchInitialInput): Promise<AppointmentAssessmentDispatch>;
  markAttemptOutcome(
    appointmentId: string,
    update: MarkDispatchOutcomeInput
  ): Promise<AppointmentAssessmentDispatch>;
  markAttemptOutcome(
    appointmentId: string,
    formId: string,
    update: MarkDispatchOutcomeInput
  ): Promise<AppointmentAssessmentDispatch>;
  linkSubmission(appointmentId: string, assessmentId: string): Promise<void>;
  linkSubmission(appointmentId: string, formId: string, assessmentId: string): Promise<void>;
  findByAppointmentId(appointmentId: string): Promise<AppointmentAssessmentDispatch | null>;
  findByAppointmentAndForm(
    appointmentId: string,
    formId: string
  ): Promise<AppointmentAssessmentDispatch | null>;
  findAllByAppointmentId(appointmentId: string): Promise<AppointmentAssessmentDispatch[]>;
  findByPatientId(patientId: string): Promise<AppointmentAssessmentDispatch[]>;
  findSummariesByAppointmentIds(
    appointmentIds: string[]
  ): Promise<Record<string, AppointmentAssessmentSummary>>;
  listAwaitingDispatches?(
    options?: ListAwaitingDispatchesOptions
  ): Promise<AppointmentAssessmentDispatch[]>;
  listHeldForAutoDispatchByAppointment?(
    appointmentId: string
  ): Promise<AppointmentAssessmentDispatch[]>;
  listHeldByAppointment?(appointmentId: string): Promise<AppointmentAssessmentDispatch[]>;
  unlockHeldDispatch?(
    appointmentId: string,
    formId: string,
    assessmentUrl: string
  ): Promise<boolean>;
  claimHeldDispatchForAutoSend?(appointmentId: string, formId: string): Promise<boolean>;
  restoreHeldDispatchAutoSend?(appointmentId: string, formId: string): Promise<void>;
  deleteUnsubmittedByAppointmentId?(appointmentId: string): Promise<void>;
}

export type CreateAssessmentLedgerInput = Omit<
  PatientAssessmentLedgerEntry,
  'createdAt' | 'updatedAt' | 'aiAnalysisStatus'
> & {
  aiAnalysisStatus?: AiAnalysisStatus;
};

export interface ListAssessmentQueueFilters {
  modality?: AssessmentModality | 'all';
  status?: AssessmentStatus | 'all';
  limit?: number;
}

export interface TransitionAssessmentWithLockInput {
  id: string;
  expectedVersion: number;
  nextStatus: AssessmentStatus;
  patientId?: string | null;
  staffNotes?: string | null;
  reviewedBy: string;
  conflictReason?: string | null;
  modality?: AssessmentModality;
}

export interface MergeSectionAiAnalysisInput {
  id: string;
  executionId?: string;
  sectionAiAnalysis?: Record<string, SectionAiAnalysisEntry>;
  aiAnalysisMeta?: AssessmentAiMeta;
  validationDefects?: readonly AnalysisValidationDefect[];
  foodRecallAnalysis?: Record<string, unknown>;
}

export interface UpdateSectionDoctorNoteInput {
  id: string;
  expectedVersion: number;
  sectionId: string;
  noteEntry: DoctorSectionNoteEntry;
}

export interface UpdateSectionAiAnalysisInput {
  id: string;
  expectedVersion: number;
  sectionId: string;
  analysisEntry: SectionAiAnalysisEntry;
}

export interface UpdateAssessmentConclusionsInput {
  id: string;
  expectedVersion: number;
  privateConclusions?: string | null;
  publicRecommendations?: string | null;
  updatedBy: string;
}

export interface IAssessmentLedgerRepository {
  existsByExternalSubmissionId(submissionId: string): Promise<boolean>;
  create(entry: CreateAssessmentLedgerInput): Promise<PatientAssessmentLedgerEntry>;
  findById(id: string): Promise<PatientAssessmentLedgerEntry | null>;
  findByPatientId(patientId: string): Promise<PatientAssessmentLedgerEntry[]>;
  findByAppointmentId?(appointmentId: string): Promise<PatientAssessmentLedgerEntry[]>;
  findLatestByPatientAndForm?(
    patientId: string,
    formId?: string
  ): Promise<PatientAssessmentLedgerEntry | null>;
  findLatestByPhoneAndForm?(
    phone: string,
    formId?: string
  ): Promise<PatientAssessmentLedgerEntry | null>;
  listQueue(filters: ListAssessmentQueueFilters): Promise<PatientAssessmentLedgerEntry[]>;
  transitionStatusWithLock(
    input: TransitionAssessmentWithLockInput
  ): Promise<PatientAssessmentLedgerEntry>;
  mergeSectionAiAnalysis?(
    input: MergeSectionAiAnalysisInput
  ): Promise<PatientAssessmentLedgerEntry>;
  updateSectionDoctorNoteWithLock?(
    input: UpdateSectionDoctorNoteInput
  ): Promise<PatientAssessmentLedgerEntry>;
  updateSectionAiAnalysisWithLock?(
    input: UpdateSectionAiAnalysisInput
  ): Promise<PatientAssessmentLedgerEntry>;
  updateConclusionsWithLock?(
    input: UpdateAssessmentConclusionsInput
  ): Promise<PatientAssessmentLedgerEntry>;
  updateSyncStatus(
    id: string,
    syncStatus: AssessmentSyncState,
    refs?: { erpnextAssessmentName?: string | null; erpnextVitalsName?: string | null }
  ): Promise<void>;
  listHeldForAiAnalysisByAppointment?(
    appointmentId: string
  ): Promise<PatientAssessmentLedgerEntry[]>;
  updateAiAnalysisStatus?(id: string, status: AiAnalysisStatus): Promise<void>;
}

export interface IAssessmentSyncProjector {
  syncResolvedAssessment(entry: PatientAssessmentLedgerEntry): Promise<AssessmentSyncState>;
}

export interface IAssessmentAssignmentRuleRepository {
  listAll(options?: { activeOnly?: boolean }): Promise<AssessmentAssignmentRule[]>;
  findById(ruleId: string): Promise<AssessmentAssignmentRule | null>;
  upsert(
    input: Omit<AssessmentAssignmentRule, 'createdAt' | 'updatedAt' | 'updatedBy'> & {
      updatedBy: string;
    }
  ): Promise<AssessmentAssignmentRule>;
  setActive(
    ruleId: string,
    isActive: boolean,
    updatedBy: string
  ): Promise<AssessmentAssignmentRule>;
  deleteById(ruleId: string): Promise<void>;
  seedIgnore(
    rules: Array<Omit<AssessmentAssignmentRule, 'createdAt' | 'updatedAt'>>
  ): Promise<number>;
}

export interface IAssessmentFormCatalogRepository {
  listAll(options?: {
    activeOnly?: boolean;
    kind?: AssessmentFormDefinition['formKind'];
  }): Promise<AssessmentFormDefinition[]>;
  findByFormId(formId: string): Promise<AssessmentFormDefinition | null>;
  upsert(
    input: Omit<AssessmentFormDefinition, 'createdAt' | 'updatedAt' | 'updatedBy'> & {
      updatedBy: string;
    }
  ): Promise<AssessmentFormDefinition>;
  setActive(
    formId: string,
    isActive: boolean,
    updatedBy: string
  ): Promise<AssessmentFormDefinition>;
  seedIgnore(
    forms: Array<Omit<AssessmentFormDefinition, 'createdAt' | 'updatedAt'>>
  ): Promise<number>;
}
