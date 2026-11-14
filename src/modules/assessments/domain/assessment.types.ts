import { z } from 'zod';

export const AssessmentStatusSchema = z.enum([
  'Submitted',
  'In_Review',
  'Approved',
  'Archived',
  'Conflict',
]);

export type AssessmentStatus = z.infer<typeof AssessmentStatusSchema>;

export const AssessmentTypeSchema = z.enum([
  'intake',
  'weekly_checkin',
  'monthly_reassessment',
]);

export type AssessmentType = z.infer<typeof AssessmentTypeSchema>;

export const AssessmentVitalsSchema = z.object({
  weightKg: z.number().min(20).max(350).nullable().optional(),
  heightCm: z.number().min(50).max(250).nullable().optional(),
  bmi: z.number().min(10).max(100).nullable().optional(),
  age: z.number().int().min(1).max(120).nullable().optional(),
  gender: z.enum(['Male', 'Female']).nullable().optional(),
  hasChronicDiseases: z.boolean().default(false),
  chronicDiseasesNotes: z.string().optional(),
  hasMedications: z.boolean().default(false),
  medicationsNotes: z.string().optional(),
  hasAllergies: z.boolean().default(false),
  allergiesNotes: z.string().optional(),
  isPregnantOrLactating: z.boolean().default(false),
});

export type AssessmentVitals = z.infer<typeof AssessmentVitalsSchema>;

export const PersonalHistorySectionSchema = z.object({
  fullName: z.string().optional(),
  code: z.string().optional(),
  phone: z.string().optional(),
  email: z.string().optional(),
  age: z.number().optional(),
  gender: z.string().optional(),
  maritalStatus: z.string().optional(),
  job: z.string().optional(),
  workNature: z.string().optional(),
  submissionDate: z.string().optional(),
});

export const FamilyHistorySectionSchema = z.object({
  familyHasChronicDiseases: z.string().optional(),
  diseaseNature: z.string().optional(),
  familyWeightTrend: z.string().optional(),
  familyWeightKg: z.number().optional(),
});

export const MedicalHistorySectionSchema = z.object({
  takingMedications: z.string().optional(),
  medicationsList: z.string().optional(),
  takingHerbs: z.string().optional(),
  herbsList: z.string().optional(),
  hasAllergies: z.string().optional(),
  allergiesList: z.string().optional(),
  hadSurgeries: z.string().optional(),
  surgeryType: z.string().optional(),
  isSmoking: z.string().optional(),
  cigarettesPerDay: z.number().optional(),
  chronicDiseasesChecklist: z.array(z.string()).optional(),
  lactationStatus: z.string().optional(),
  deliveryType: z.string().optional(),
  pregnanciesCount: z.number().optional(),
  sleepIssues: z.string().optional(),
  stressOrDepression: z.string().optional(),
  emotionalEating: z.string().optional(),
  menstrualDisorders: z.string().optional(),
});

export const FoodPreferencesSectionSchema = z.object({
  favoriteVegetables: z.string().optional(),
  favoriteProteins: z.string().optional(),
  favoriteDairy: z.string().optional(),
  favoriteDrinks: z.string().optional(),
  dislikedFoods: z.string().optional(),
  sweetsCravings: z.string().optional(),
  appetiteType: z.string().optional(),
});

export const DietaryHabitsSectionSchema = z.object({
  mealsPerDay: z.number().optional(),
  breakfastRoutine: z.string().optional(),
  nightSnacking: z.string().optional(),
  waterLitersPerDay: z.number().optional(),
  fastFoodFrequency: z.string().optional(),
  sodaFrequency: z.string().optional(),
  caffeineIntake: z.string().optional(),
});

export const ObesityActivitySectionSchema = z.object({
  weightGainOnset: z.string().optional(),
  triedPreviousDiets: z.string().optional(),
  previousDietsSummary: z.string().optional(),
  dailyActivityLevel: z.string().optional(),
  exerciseType: z.string().optional(),
  exerciseMinutesPerWeek: z.number().optional(),
  currentWeightKg: z.number().optional(),
  currentHeightCm: z.number().optional(),
  targetWeightKg: z.number().optional(),
});

export const AssessmentDispatchPayloadSchema = z.object({
  appointmentId: z.string(),
  patientId: z.string(),
  patientName: z.string(),
  patientPhone: z.string(),
  patientEmail: z.string().nullable().optional(),
  tenantId: z.string().optional(),
  branchId: z.string().nullable().optional(),
  customerId: z.string(),
  formId: z.string().default('evu5SnvQzaus'),
  targetChannels: z.array(z.enum(['whatsapp', 'sms', 'email'])).default(['whatsapp', 'email']),
  attemptKey: z.string().optional(),
});

export type AssessmentDispatchPayload = z.infer<typeof AssessmentDispatchPayloadSchema>;

// ============================================================================
// Feature 057: Durable Dispatch & Clinical Ledger Contracts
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
  status: z.enum([
    'sent',
    'queued',
    'skipped_synthetic_email',
    'skipped_no_destination',
    'skipped_no_provider',
    'failed',
  ]),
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
  assessmentUrl: z.string().min(1),
  primaryChannel: DispatchChannelSchema,
  dispatchStatus: DispatchStatusSchema,
  assignmentSource: z.enum(['rule_auto', 'manual_staff', 'webhook_unscheduled', 'seed_backfill']).optional().default('rule_auto'),
  assignmentRuleId: z.string().nullable().optional(),
  assignedBy: z.string().nullable().optional(),
  channelResults: z.object({
    whatsapp: ChannelDeliveryOutcomeSchema.optional(),
    email: ChannelDeliveryOutcomeSchema.optional(),
  }),
  providerMessageId: z.string().nullable(),
  attemptCount: z.number().int().nonnegative(),
  lastError: z.string().nullable(),
  submittedAssessmentId: z.string().nullable(),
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

export const RawUnmappedQuestionSchema = z.object({
  id: z.string(),
  name: z.string(),
  type: z.string(),
  value: z.unknown(),
});

export type RawUnmappedQuestion = z.infer<typeof RawUnmappedQuestionSchema>;

export const AssessmentModalitySchema = z.enum(['online-care', 'physical-clinic', 'unassigned']);

export type AssessmentModality = z.infer<typeof AssessmentModalitySchema>;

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
  status: AssessmentStatusSchema,
  modality: AssessmentModalitySchema,
  assessmentType: AssessmentTypeSchema,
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
  rawUnmappedQuestions: z.array(RawUnmappedQuestionSchema),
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

export const TransitionAssessmentReviewInputSchema = z.object({
  assessmentId: z.string().min(1),
  expectedVersion: z.number().int().positive().optional(),
  nextStatus: z.enum(['In_Review', 'Approved', 'Archived']),
  staffNotes: z.string().max(4000).optional(),
});

export type TransitionAssessmentReviewInput = z.infer<typeof TransitionAssessmentReviewInputSchema>;

export class AssessmentConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AssessmentConflictError';
  }
}

// ─── Feature 061: Assessment Forms Catalog, Assignment Rules & Dynamic Schemas ──

export const FormKindSchema = z.enum(['external', 'internal']);
export type FormKind = z.infer<typeof FormKindSchema>;

export const FormPlatformSchema = z.enum(['fillout', 'tally', 'internal']);
export type FormPlatform = z.infer<typeof FormPlatformSchema>;

export const AssignmentSourceSchema = z.enum([
  'rule_auto',
  'manual_staff',
  'webhook_unscheduled',
  'seed_backfill',
]);
export type AssignmentSource = z.infer<typeof AssignmentSourceSchema>;

export const UrlParamsMappingSchema = z.object({
  codeKey: z.string().min(1).default('code'),
  appointmentKey: z.string().min(1).default('appointment'),
  phoneKey: z.string().min(1).default('phone'),
  nameKey: z.string().min(1).default('name'),
});
export type UrlParamsMapping = z.infer<typeof UrlParamsMappingSchema>;

export const InternalFormFieldTypeSchema = z.enum([
  'text',
  'number',
  'textarea',
  'select',
  'radio',
  'checkbox',
  'date',
  'scale',
]);
export type InternalFormFieldType = z.infer<typeof InternalFormFieldTypeSchema>;

export const InternalFormFieldOptionSchema = z.object({
  labelAr: z.string().min(1),
  labelEn: z.string().min(1),
  value: z.string().min(1),
  score: z.number().optional(),
});
export type InternalFormFieldOption = z.infer<typeof InternalFormFieldOptionSchema>;

export const InternalFormFieldSchema = z.object({
  id: z.string().min(1).max(64),
  labelAr: z.string().min(1).max(255),
  labelEn: z.string().min(1).max(255),
  descriptionAr: z.string().optional(),
  descriptionEn: z.string().optional(),
  type: InternalFormFieldTypeSchema,
  required: z.boolean().default(false),
  options: z.array(InternalFormFieldOptionSchema).optional(),
  min: z.number().optional(),
  max: z.number().optional(),
  placeholderAr: z.string().optional(),
  placeholderEn: z.string().optional(),
  erpnextParameter: z.string().optional(),
});
export type InternalFormField = z.infer<typeof InternalFormFieldSchema>;

export const InternalFormSectionSchema = z.object({
  id: z.string().min(1),
  titleAr: z.string().min(1),
  titleEn: z.string().min(1),
  descriptionAr: z.string().optional(),
  descriptionEn: z.string().optional(),
  fields: z.array(InternalFormFieldSchema).min(1),
});
export type InternalFormSection = z.infer<typeof InternalFormSectionSchema>;

export const InternalFormSchemaDefinitionSchema = z.object({
  sections: z.array(InternalFormSectionSchema).min(1),
});
export type InternalFormSchemaDefinition = z.infer<typeof InternalFormSchemaDefinitionSchema>;

export const AssessmentFormDefinitionSchema = z.object({
  formId: z.string().min(2).max(64),
  formKind: FormKindSchema,
  titleAr: z.string().min(1).max(160),
  titleEn: z.string().min(1).max(160),
  descriptionAr: z.string().nullable().optional(),
  descriptionEn: z.string().nullable().optional(),
  platform: FormPlatformSchema,
  baseUrl: z.string().min(1).max(512),
  urlParams: UrlParamsMappingSchema,
  erpnextTemplateName: z.string().nullable().optional(),
  formSchema: InternalFormSchemaDefinitionSchema.nullable().optional(),
  schemaAdapterKey: z.string().min(1).max(64).default('generic_qa_v1'),
  allowMultiplePerAppointment: z.boolean().default(false),
  isDefaultFallback: z.boolean().default(false),
  isActive: z.boolean().default(true),
  sortOrder: z.number().int().default(100),
  updatedBy: z.string().nullable().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type AssessmentFormDefinition = z.infer<typeof AssessmentFormDefinitionSchema>;

export const UpsertAssessmentFormInputSchema = z.object({
  formId: z.string().trim().min(2).max(64).regex(/^[a-zA-Z0-9_-]+$/),
  formKind: FormKindSchema,
  titleAr: z.string().trim().min(2).max(160),
  titleEn: z.string().trim().min(2).max(160),
  descriptionAr: z.string().trim().max(1000).nullable().optional(),
  descriptionEn: z.string().trim().max(1000).nullable().optional(),
  platform: FormPlatformSchema,
  baseUrl: z.string().trim().min(1).max(512),
  urlParams: UrlParamsMappingSchema.default({
    codeKey: 'code',
    appointmentKey: 'appointment',
    phoneKey: 'phone',
    nameKey: 'name',
  }),
  erpnextTemplateName: z.string().trim().nullable().optional(),
  formSchema: InternalFormSchemaDefinitionSchema.nullable().optional(),
  schemaAdapterKey: z.string().trim().min(1).max(64).default('generic_qa_v1'),
  allowMultiplePerAppointment: z.boolean().default(false),
  isDefaultFallback: z.boolean().default(false),
  isActive: z.boolean().default(true),
  sortOrder: z.number().int().min(0).max(10000).default(100),
});
export type UpsertAssessmentFormInput = z.infer<typeof UpsertAssessmentFormInputSchema>;

export const AssignmentModeSchema = z.enum([
  'auto_on_booking',
  'auto_attach_manual_send',
  'manual_only',
]);
export type AssignmentMode = z.infer<typeof AssignmentModeSchema>;

export const RuleMatchScopeSchema = z.enum([
  'all_appointments',
  'service_type',
  'service_id',
  'appointment_modality',
  'appointment_type',
]);
export type RuleMatchScope = z.infer<typeof RuleMatchScopeSchema>;

export const TriggerTimingSchema = z.enum(['on_booking', 'on_check_in', 'manual']);
export type TriggerTiming = z.infer<typeof TriggerTimingSchema>;

export const AssessmentAssignmentRuleSchema = z.object({
  id: z.string().min(1),
  formId: z.string().min(1),
  ruleName: z.string().min(1).max(160),
  assignmentMode: AssignmentModeSchema,
  matchScope: RuleMatchScopeSchema,
  matchValue: z.string().nullable().optional(),
  priority: z.number().int().default(100),
  triggerTiming: TriggerTimingSchema.default('on_booking'),
  dispatchChannels: z.array(DispatchChannelSchema).default(['whatsapp']),
  isActive: z.boolean().default(true),
  updatedBy: z.string().nullable().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type AssessmentAssignmentRule = z.infer<typeof AssessmentAssignmentRuleSchema>;

export const UpsertAssessmentAssignmentRuleSchema = z.object({
  id: z.string().min(1).optional(),
  formId: z.string().trim().min(1),
  ruleName: z.string().trim().min(2).max(160),
  assignmentMode: AssignmentModeSchema,
  matchScope: RuleMatchScopeSchema,
  matchValue: z.string().trim().nullable().optional(),
  priority: z.number().int().min(1).max(1000).default(100),
  triggerTiming: TriggerTimingSchema.default('on_booking'),
  dispatchChannels: z.array(DispatchChannelSchema).min(1).default(['whatsapp']),
  isActive: z.boolean().default(true),
});
export type UpsertAssessmentAssignmentRule = z.infer<typeof UpsertAssessmentAssignmentRuleSchema>;

export const AppointmentAssessmentStatusToneSchema = z.enum([
  'none',
  'pending',
  'sent',
  'partial',
  'completed',
  'failed',
]);
export type AppointmentAssessmentStatusTone = z.infer<typeof AppointmentAssessmentStatusToneSchema>;

export const AppointmentAssessmentSummarySchema = z.object({
  appointmentId: z.string(),
  totalForms: z.number().int().nonnegative(),
  completedCount: z.number().int().nonnegative(),
  pendingUnsentCount: z.number().int().nonnegative(),
  sentAwaitingCount: z.number().int().nonnegative(),
  failedCount: z.number().int().nonnegative(),
  statusTone: AppointmentAssessmentStatusToneSchema,
});
export type AppointmentAssessmentSummary = z.infer<typeof AppointmentAssessmentSummarySchema>;

export const AppointmentFormInstanceCardSchema = z.object({
  formId: z.string(),
  formKind: FormKindSchema,
  formTitleAr: z.string(),
  formTitleEn: z.string(),
  formDescriptionAr: z.string().nullable().optional(),
  platform: FormPlatformSchema,
  assignmentSource: AssignmentSourceSchema,
  assignmentRuleId: z.string().nullable().optional(),
  assignedBy: z.string().nullable().optional(),
  assessmentUrl: z.string(),
  dispatchStatus: DispatchStatusSchema,
  primaryChannel: DispatchChannelSchema,
  attemptCount: z.number().int().nonnegative(),
  lastError: z.string().nullable().optional(),
  lastDispatchedAt: z.string().nullable().optional(),
  submittedAssessmentId: z.string().nullable().optional(),
  submissionStatus: AssessmentStatusSchema.nullable().optional(),
  submittedAt: z.string().nullable().optional(),
  completenessScore: z.number().nullable().optional(),
});
export type AppointmentFormInstanceCard = z.infer<typeof AppointmentFormInstanceCardSchema>;

export const AppointmentAssessmentsModalPayloadSchema = z.object({
  appointmentId: z.string(),
  appointmentStatus: z.string(),
  patientId: z.string(),
  patientName: z.string(),
  patientPhone: z.string().nullable(),
  pendingForms: z.array(AppointmentFormInstanceCardSchema),
  completedForms: z.array(AppointmentFormInstanceCardSchema),
  assignableForms: z.array(
    z.object({
      formId: z.string(),
      formKind: FormKindSchema,
      titleAr: z.string(),
      titleEn: z.string(),
      platform: FormPlatformSchema,
    })
  ),
});
export type AppointmentAssessmentsModalPayload = z.infer<typeof AppointmentAssessmentsModalPayloadSchema>;

export interface AssignFormToAppointmentInput {
  appointmentId: string;
  patientId: string;
  patientName: string;
  patientPhone?: string | null;
  patientEmail?: string | null;
  formId: string;
  sendImmediately: boolean;
  channel?: DispatchChannel;
}

export interface DispatchFormForAppointmentInput {
  appointmentId: string;
  formId: string;
  channel?: DispatchChannel;
  forceResend?: boolean;
}


