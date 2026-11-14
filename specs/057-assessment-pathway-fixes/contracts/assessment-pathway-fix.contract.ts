/**
 * Design Contracts: Appointment-to-Assessment Dispatch, Webhook Security,
 * Durable MariaDB Ledger, Idempotent ERPNext Sync & Review Actions (Spec 057)
 *
 * Notice: Runtime modules must define concrete Zod schemas inside src/modules/assessments/
 * and src/config/assessments.ts rather than importing from specs/.
 */

import { z } from 'zod';

// ============================================================================
// 1. Outbound Assessment Dispatch & Booking Link Contracts
// ============================================================================

export const DispatchStatusSchema = z.enum([
  'pending',
  'sent',
  'partial',
  'skipped_no_provider',
  'failed',
]);

export type DispatchStatus = z.infer<typeof DispatchStatusSchema>;

export const DispatchChannelSchema = z.enum(['whatsapp', 'email']);

export type DispatchChannel = z.infer<typeof DispatchChannelSchema>;

export const ChannelDeliveryOutcomeSchema = z.object({
  status: z.enum(['sent', 'skipped_synthetic_email', 'skipped_no_destination', 'skipped_no_provider', 'failed']),
  messageId: z.string().optional(),
  providerType: z.string().optional(),
  error: z.string().optional(),
});

export type ChannelDeliveryOutcome = z.infer<typeof ChannelDeliveryOutcomeSchema>;

export const AppointmentAssessmentDispatchSchema = z.object({
  id: z.string().uuid(),
  appointmentId: z.string().min(1),
  patientId: z.string().min(1),
  patientName: z.string().min(1),
  patientPhone: z.string().nullable(),
  patientEmail: z.string().nullable(),
  formId: z.string().min(1),
  assessmentUrl: z.string().url(),
  primaryChannel: DispatchChannelSchema,
  dispatchStatus: DispatchStatusSchema,
  channelResults: z.object({
    whatsapp: ChannelDeliveryOutcomeSchema.optional(),
    email: ChannelDeliveryOutcomeSchema.optional(),
  }),
  providerMessageId: z.string().nullable(),
  attemptCount: z.number().int().nonnegative(),
  lastError: z.string().nullable(),
  submittedAssessmentId: z.string().uuid().nullable(),
  lastDispatchedAt: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type AppointmentAssessmentDispatch = z.infer<typeof AppointmentAssessmentDispatchSchema>;

export const BookingAssessmentLinkSummarySchema = z.object({
  appointmentId: z.string().min(1),
  assessmentUrl: z.string().url(),
  dispatchStatus: DispatchStatusSchema,
  lastError: z.string().nullable().optional(),
});

export type BookingAssessmentLinkSummary = z.infer<typeof BookingAssessmentLinkSummarySchema>;

export const ManualDispatchActionInputSchema = z.object({
  appointmentId: z.string().min(1),
  channel: DispatchChannelSchema.default('whatsapp'),
  forceResend: z.boolean().default(true),
});

export type ManualDispatchActionInput = z.infer<typeof ManualDispatchActionInputSchema>;

export const ManualDispatchActionResultSchema = z.object({
  success: z.boolean(),
  dispatchStatus: DispatchStatusSchema,
  assessmentUrl: z.string().url(),
  providerMessageId: z.string().nullable().optional(),
  error: z.string().optional(),
});

export type ManualDispatchActionResult = z.infer<typeof ManualDispatchActionResultSchema>;

// ============================================================================
// 2. Fail-Closed Webhook Verification Contracts
// ============================================================================

export const FilloutWebhookVerificationResultSchema = z.discriminatedUnion('valid', [
  z.object({
    valid: z.literal(true),
    mode: z.enum(['hmac_sha256', 'shared_secret', 'test_bypass']),
  }),
  z.object({
    valid: z.literal(false),
    httpStatus: z.union([z.literal(401), z.literal(500)]),
    reason: z.enum([
      'missing_server_secret',
      'missing_signature_header',
      'invalid_hmac_signature',
      'invalid_shared_secret',
    ]),
  }),
]);

export type FilloutWebhookVerificationResult = z.infer<typeof FilloutWebhookVerificationResultSchema>;

// ============================================================================
// 3. Durable Ledger & Multi-Target Sync Contracts
// ============================================================================

export const SyncTargetStateSchema = z.object({
  status: z.enum(['pending', 'synced', 'skipped_conflict', 'skipped_no_vitals', 'failed']),
  remoteId: z.string().nullable().optional(),
  syncedAt: z.string().nullable().optional(),
  error: z.string().nullable().optional(),
});

export type SyncTargetState = z.infer<typeof SyncTargetStateSchema>;

export const AssessmentSyncStateSchema = z.object({
  mariadb: SyncTargetStateSchema,
  erpnext_assessment: SyncTargetStateSchema,
  erpnext_vitals: SyncTargetStateSchema,
});

export type AssessmentSyncState = z.infer<typeof AssessmentSyncStateSchema>;

export const ClinicalFlagsSchema = z.object({
  hasChronicDiseases: z.boolean().default(false),
  chronicDiseasesNotes: z.string().optional(),
  hasMedications: z.boolean().default(false),
  medicationsNotes: z.string().optional(),
  hasAllergies: z.boolean().default(false),
  allergiesNotes: z.string().optional(),
  isPregnantOrLactating: z.boolean().default(false),
});

export type ClinicalFlags = z.infer<typeof ClinicalFlagsSchema>;

export const PatientAssessmentStatusSchema = z.enum([
  'Submitted',
  'In_Review',
  'Approved',
  'Archived',
  'Conflict',
]);

export type PatientAssessmentStatus = z.infer<typeof PatientAssessmentStatusSchema>;

export const PatientAssessmentLedgerEntrySchema = z.object({
  id: z.string().uuid(),
  externalSubmissionId: z.string().min(1),
  formId: z.string().min(1),
  appointmentId: z.string().nullable(),
  dispatchId: z.string().uuid().nullable(),
  patientId: z.string().nullable(),
  patientNameSubmitted: z.string().nullable(),
  patientPhoneSubmitted: z.string().nullable(),
  patientEmailSubmitted: z.string().nullable(),
  status: PatientAssessmentStatusSchema,
  modality: z.enum(['online-care', 'physical-clinic', 'unassigned']),
  assessmentType: z.enum(['intake', 'weekly_checkin', 'monthly_reassessment']),
  identityTier: z.string().min(1),
  conflictReason: z.string().nullable(),
  warnings: z.array(z.string()),
  vitals: z.object({
    weightKg: z.number().nullable().optional(),
    heightCm: z.number().nullable().optional(),
    bmi: z.number().nullable().optional(),
    age: z.number().int().nullable().optional(),
    gender: z.enum(['Male', 'Female']).nullable().optional(),
  }),
  clinicalFlags: ClinicalFlagsSchema,
  sections: z.record(z.string(), z.unknown()),
  rawUnmappedQuestions: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      type: z.string(),
      value: z.unknown(),
    })
  ),
  syncStatus: AssessmentSyncStateSchema,
  erpnextAssessmentName: z.string().nullable(),
  erpnextVitalsName: z.string().nullable(),
  staffNotes: z.string().nullable(),
  reviewedBy: z.string().nullable(),
  reviewedAt: z.string().nullable(),
  version: z.number().int().positive(),
  submittedAt: z.string(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type PatientAssessmentLedgerEntry = z.infer<typeof PatientAssessmentLedgerEntrySchema>;

// ============================================================================
// 4. Conflict Resolution, Clinical Review & Verification Tooling Contracts
// ============================================================================

export const ResolveConflictAndSyncResultSchema = z.object({
  success: z.boolean(),
  assessmentId: z.string(),
  resolvedPatientId: z.string().optional(),
  updatedStatus: PatientAssessmentStatusSchema.optional(),
  vitalsSynced: z.boolean().default(false),
  erpnextAssessmentSynced: z.boolean().default(false),
  syncErrors: z.array(z.string()).default([]),
  message: z.string(),
});

export type ResolveConflictAndSyncResult = z.infer<typeof ResolveConflictAndSyncResultSchema>;

export const TransitionAssessmentReviewInputSchema = z.object({
  assessmentId: z.string().min(1),
  expectedVersion: z.number().int().positive().optional(),
  nextStatus: z.enum(['In_Review', 'Approved', 'Archived']),
  staffNotes: z.string().max(4000).optional(),
});

export type TransitionAssessmentReviewInput = z.infer<typeof TransitionAssessmentReviewInputSchema>;

export const VerifyFilloutConfigResultSchema = z.object({
  formId: z.string(),
  source: z.enum(['fillout_api', 'sample_payload']),
  totalQuestionsInspected: z.number().int().nonnegative(),
  matchedWidgets: z.array(
    z.object({
      configKey: z.string(),
      widgetId: z.string(),
      questionName: z.string(),
      questionType: z.string(),
    })
  ),
  missingConfiguredWidgets: z.array(
    z.object({
      configKey: z.string(),
      configuredWidgetId: z.string(),
      isLikelyPlaceholder: z.boolean(),
    })
  ),
  unmappedFormQuestions: z.array(
    z.object({
      widgetId: z.string(),
      questionName: z.string(),
      questionType: z.string(),
    })
  ),
  hasBlockingPlaceholders: z.boolean(),
});

export type VerifyFilloutConfigResult = z.infer<typeof VerifyFilloutConfigResultSchema>;

// ============================================================================
// 5. Repository & Sync Projector Ports (SOLID Dependency Inversion)
// ============================================================================

export interface IAssessmentDispatchRepository {
  upsertInitial(input: {
    appointmentId: string;
    patientId: string;
    patientName: string;
    patientPhone: string | null;
    patientEmail: string | null;
    formId: string;
    assessmentUrl: string;
    primaryChannel: DispatchChannel;
  }): Promise<AppointmentAssessmentDispatch>;

  markAttemptOutcome(
    appointmentId: string,
    update: {
      dispatchStatus: DispatchStatus;
      channelResults: AppointmentAssessmentDispatch['channelResults'];
      providerMessageId?: string | null;
      lastError?: string | null;
    }
  ): Promise<AppointmentAssessmentDispatch>;

  linkSubmission(appointmentId: string, assessmentId: string): Promise<void>;
  findByAppointmentId(appointmentId: string): Promise<AppointmentAssessmentDispatch | null>;
  findByPatientId(patientId: string): Promise<AppointmentAssessmentDispatch[]>;
}

export interface IAssessmentLedgerRepository {
  existsByExternalSubmissionId(submissionId: string): Promise<boolean>;
  create(entry: Omit<PatientAssessmentLedgerEntry, 'createdAt' | 'updatedAt'>): Promise<PatientAssessmentLedgerEntry>;
  findById(id: string): Promise<PatientAssessmentLedgerEntry | null>;
  findByPatientId(patientId: string): Promise<PatientAssessmentLedgerEntry[]>;
  listQueue(filters: {
    modality?: 'online-care' | 'physical-clinic' | 'all';
    status?: PatientAssessmentStatus | 'all';
    limit?: number;
  }): Promise<PatientAssessmentLedgerEntry[]>;
  transitionStatusWithLock(input: {
    id: string;
    expectedVersion: number;
    nextStatus: PatientAssessmentStatus;
    patientId?: string | null;
    staffNotes?: string | null;
    reviewedBy: string;
    conflictReason?: string | null;
  }): Promise<PatientAssessmentLedgerEntry>;
  updateSyncStatus(
    id: string,
    syncStatus: AssessmentSyncState,
    refs?: { erpnextAssessmentName?: string | null; erpnextVitalsName?: string | null }
  ): Promise<void>;
}

export interface IAssessmentSyncProjector {
  syncResolvedAssessment(
    entry: PatientAssessmentLedgerEntry
  ): Promise<AssessmentSyncState>;
}
