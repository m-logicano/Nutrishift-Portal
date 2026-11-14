import type {
  AppointmentAssessmentDispatch,
  AppointmentAssessmentSummary,
  AssessmentAssignmentRule,
  AssessmentFormDefinition,
  AssessmentModality,
  AssessmentStatus,
  AssessmentSyncState,
  AssignmentSource,
  DispatchChannel,
  DispatchStatus,
  PatientAssessmentLedgerEntry,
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
  assignmentSource?: AssignmentSource;
  assignmentRuleId?: string | null;
  assignedBy?: string | null;
}

export interface MarkDispatchOutcomeInput {
  dispatchStatus: DispatchStatus;
  channelResults: AppointmentAssessmentDispatch['channelResults'];
  providerMessageId?: string | null;
  lastError?: string | null;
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
}

export type CreateAssessmentLedgerInput = Omit<
  PatientAssessmentLedgerEntry,
  'createdAt' | 'updatedAt'
>;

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

export interface IAssessmentLedgerRepository {
  existsByExternalSubmissionId(submissionId: string): Promise<boolean>;
  create(entry: CreateAssessmentLedgerInput): Promise<PatientAssessmentLedgerEntry>;
  findById(id: string): Promise<PatientAssessmentLedgerEntry | null>;
  findByPatientId(patientId: string): Promise<PatientAssessmentLedgerEntry[]>;
  findByAppointmentId?(appointmentId: string): Promise<PatientAssessmentLedgerEntry[]>;
  listQueue(filters: ListAssessmentQueueFilters): Promise<PatientAssessmentLedgerEntry[]>;
  transitionStatusWithLock(
    input: TransitionAssessmentWithLockInput
  ): Promise<PatientAssessmentLedgerEntry>;
  updateSyncStatus(
    id: string,
    syncStatus: AssessmentSyncState,
    refs?: { erpnextAssessmentName?: string | null; erpnextVitalsName?: string | null }
  ): Promise<void>;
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
