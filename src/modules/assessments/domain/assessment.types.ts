import { z } from 'zod';
import {
  AI_ANALYSIS_STATUSES,
  ANALYSIS_STRUCTURE_BUCKETS,
  ASSESSMENT_CONFIG,
  ASSESSMENT_TYPES,
  DISPATCH_STATUSES,
  PREFILL_SOURCE_KEYS,
  RECOMMENDATION_DISPATCH_STATUSES,
  SYNC_TARGET_STATUSES,
} from '@/config/assessments';
import { TEMPLATE_CHANNELS } from '@/config/resources';

export const AssessmentStatusSchema = z.enum([
  'Submitted',
  'In_Review',
  'Approved',
  'Archived',
  'Conflict',
]);

export type AssessmentStatus = z.infer<typeof AssessmentStatusSchema>;

export const AssessmentTypeSchema = z.enum(ASSESSMENT_TYPES);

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

export const AssessmentPrefillVitalsSchema = z.object({
  weightKg: z.number().nullable().optional(),
  heightCm: z.number().nullable().optional(),
  bmi: z.number().nullable().optional(),
  age: z.number().int().nullable().optional(),
  gender: z.enum(['Male', 'Female', 'Other']).nullable().optional(),
  upperWaistCm: z.number().nullable().optional(),
  lowerWaistCm: z.number().nullable().optional(),
  midWaistCm: z.number().nullable().optional(),
  bpSystolic: z.number().int().nullable().optional(),
  bpDiastolic: z.number().int().nullable().optional(),
  pulse: z.number().int().nullable().optional(),
  spo2: z.number().int().nullable().optional(),
  respiratoryRate: z.number().int().nullable().optional(),
  temperature: z.number().nullable().optional(),
  rbs: z.number().nullable().optional(),
});

export type AssessmentPrefillVitals = z.infer<typeof AssessmentPrefillVitalsSchema>;

export const UrlParamsMappingSchema = z.object({
  codeKey: z.string().min(1).default('code'),
  appointmentKey: z.string().min(1).default('appointment'),
  phoneKey: z.string().min(1).default('phone'),
  nameKey: z.string().min(1).default('name'),
});
export type UrlParamsMapping = z.infer<typeof UrlParamsMappingSchema>;

export const PrefillSourceKeySchema = z.enum(PREFILL_SOURCE_KEYS);
export type PrefillSourceKey = z.infer<typeof PrefillSourceKeySchema>;

export const FormPrefillBindingSchema = z.object({
  source: PrefillSourceKeySchema,
  urlParamKey: z.string().min(1).optional(),
  fieldId: z.string().min(1).optional(),
});
export type FormPrefillBinding = z.infer<typeof FormPrefillBindingSchema>;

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
  originalQuestionAr: z.string().max(500).optional(),
  originalQuestionEn: z.string().max(500).optional(),
  descriptionAr: z.string().optional(),
  descriptionEn: z.string().optional(),
  type: InternalFormFieldTypeSchema,
  required: z.boolean().optional().default(false),
  options: z.array(InternalFormFieldOptionSchema).optional(),
  min: z.number().optional(),
  max: z.number().optional(),
  placeholderAr: z.string().optional(),
  placeholderEn: z.string().optional(),
  erpnextParameter: z.string().optional(),
  prefillSource: PrefillSourceKeySchema.optional(),
  urlParamKey: z.string().min(1).optional(),
  icon: z.string().optional(),
});
export type InternalFormField = z.infer<typeof InternalFormFieldSchema>;

export const AnalysisTelemetryBannerSchema = z.enum(['none', 'food_recall_macros']);
export type AnalysisTelemetryBanner = z.infer<typeof AnalysisTelemetryBannerSchema>;

export const FormAnalysisUiPanelsSchema = z.object({
  showOverallTriage: z.boolean().default(true),
  showPriorityActions: z.boolean().default(true),
  showClinicalDataQuality: z.boolean().default(true),
  showCalculatedMetrics: z.boolean().default(true),
  showSectionSummary: z.boolean().default(false),
});
export type FormAnalysisUiPanels = z.infer<typeof FormAnalysisUiPanelsSchema>;

export const FormAnalysisClinicalDirectivesSchema = z.object({
  guidelines: z.array(z.string()).default([]),
  kpiFocus: z.array(z.string()).default([]),
  safetyRules: z.array(z.string()).default([]),
  systemPromptOverride: z.string().optional(),
});
export type FormAnalysisClinicalDirectives = z.infer<typeof FormAnalysisClinicalDirectivesSchema>;

export const FormAnalysisConfigSchema = z
  .object({
    schemaVersion: z.string().min(1).default('clinical_analysis_v2'),
    webhookPath: z.string().min(1).optional(),
    webhookUrl: z.string().url().optional(),
    telemetryBanner: AnalysisTelemetryBannerSchema.default('none'),
    strictValidation: z.boolean().default(true),
    outputStructure: z
      .array(z.enum(ANALYSIS_STRUCTURE_BUCKETS))
      .default([...ANALYSIS_STRUCTURE_BUCKETS]),
    uiPanels: FormAnalysisUiPanelsSchema.optional(),
    clinicalDirectives: FormAnalysisClinicalDirectivesSchema.optional(),
  })
  .refine((cfg) => Boolean(cfg.webhookUrl || cfg.webhookPath), {
    message: 'analysisConfig requires either webhookPath or webhookUrl',
  });
export type FormAnalysisConfig = z.infer<typeof FormAnalysisConfigSchema>;

export const AnalysisValidationDefectCodeSchema = z.enum([
  'MISSING_SECTION',
  'UNKNOWN_SECTION',
  'INVALID_FIELD_REF',
]);
export type AnalysisValidationDefectCode = z.infer<typeof AnalysisValidationDefectCodeSchema>;

export const AnalysisValidationDefectSchema = z.object({
  code: AnalysisValidationDefectCodeSchema,
  sectionId: z.string().min(1),
  fieldId: z.string().optional(),
  message: z.string().min(1),
});
export type AnalysisValidationDefect = z.infer<typeof AnalysisValidationDefectSchema>;

export const InternalFormSectionSchema = z.object({
  id: z.string().min(1),
  titleAr: z.string().min(1),
  titleEn: z.string().min(1),
  descriptionAr: z.string().optional(),
  descriptionEn: z.string().optional(),
  analysisGuidanceAr: z.string().optional(),
  analysisGuidanceEn: z.string().optional(),
  fields: z.array(InternalFormFieldSchema).min(1),
});
export type InternalFormSection = z.infer<typeof InternalFormSectionSchema>;

export const AssessmentModalitySchema = z.enum(['online-care', 'physical-clinic', 'unassigned']);

export type AssessmentModality = z.infer<typeof AssessmentModalitySchema>;

export const ConcreteCareModalitySchema = z.enum(['online-care', 'physical-clinic']);
export type ConcreteCareModality = z.infer<typeof ConcreteCareModalitySchema>;

export const FormPrerequisiteRuleSchema = z.object({
  modalities: z.array(ConcreteCareModalitySchema).min(1),
  requiredKeys: z.array(PrefillSourceKeySchema).min(1),
  omitUrlKeys: z.array(PrefillSourceKeySchema).optional(),
  blockDispatch: z.boolean().default(true),
  holdAiAnalysisIfMissing: z.boolean().default(true),
});
export type FormPrerequisiteRule = z.infer<typeof FormPrerequisiteRuleSchema>;

export const FormDispatchRequirementsSchema = z.object({
  rules: z.array(FormPrerequisiteRuleSchema).default([]),
});
export type FormDispatchRequirements = z.infer<typeof FormDispatchRequirementsSchema>;

export const AiAnalysisStatusSchema = z.enum(AI_ANALYSIS_STATUSES);
export type AiAnalysisStatus = z.infer<typeof AiAnalysisStatusSchema>;

export const InternalFormSchemaDefinitionSchema = z
  .object({
    analysisConfig: FormAnalysisConfigSchema.optional(),
    sections: z.array(InternalFormSectionSchema).optional().default([]),
    prefillBindings: z.array(FormPrefillBindingSchema).optional(),
    dispatchRequirements: FormDispatchRequirementsSchema.optional(),
  })
  .passthrough();
export type InternalFormSchemaDefinition = z.infer<typeof InternalFormSchemaDefinitionSchema>;

export const AssessmentDispatchPayloadSchema = z.object({
  appointmentId: z.string(),
  patientId: z.string(),
  patientName: z.string(),
  patientPhone: z.string(),
  patientEmail: z.string().nullable().optional(),
  patientOccupation: z.string().nullable().optional(),
  patientGender: z.enum(['Male', 'Female', 'Other']).nullable().optional(),
  tenantId: z.string().optional(),
  branchId: z.string().nullable().optional(),
  customerId: z.string(),
  formId: z.string().default('evu5SnvQzaus'),
  formTitleAr: z.string().nullable().optional(),
  formTitleEn: z.string().nullable().optional(),
  dispatchMessageAr: z.string().nullable().optional(),
  dispatchMessageEn: z.string().nullable().optional(),
  defaultTemplateId: z.string().nullable().optional(),
  baseFormUrl: z.string().optional(),
  urlParamsMapping: UrlParamsMappingSchema.partial().optional(),
  formSchema: InternalFormSchemaDefinitionSchema.nullable().optional(),
  vitals: AssessmentPrefillVitalsSchema.nullable().optional(),
  modality: AssessmentModalitySchema.optional(),
  autoDispatchOnUnlock: z.boolean().optional(),
  targetChannels: z.array(z.enum(['whatsapp', 'sms', 'email'])).default(['whatsapp', 'email']),
  attemptKey: z.string().optional(),
  dispatchMode: z.enum(['sync', 'outbox']).optional(),
});

export type AssessmentDispatchPayload = z.infer<typeof AssessmentDispatchPayloadSchema>;

// ============================================================================
// Feature 057: Durable Dispatch & Clinical Ledger Contracts
// ============================================================================

export const DispatchStatusSchema = z.enum(DISPATCH_STATUSES);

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
  autoDispatchWhenReady: z.boolean().optional(),
  autoDispatchChannels: z.array(DispatchChannelSchema).nullable().optional(),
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
  status: z.enum(SYNC_TARGET_STATUSES),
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
  recallScope: z.enum(['24-h', '72-h', '1-week', 'custom']).nullable().optional(),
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
  aiAnalysisStatus: AiAnalysisStatusSchema.optional(),
  erpnextAssessmentName: z.string().nullable(),
  erpnextVitalsName: z.string().nullable(),
  staffNotes: z.string().nullable(),
  privateConclusions: z.string().nullable().optional(),
  publicRecommendations: z.string().nullable().optional(),
  conclusionsUpdatedBy: z.string().nullable().optional(),
  conclusionsUpdatedAt: z.string().nullable().optional(),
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

export const RecommendationDispatchStatusSchema = z.enum(RECOMMENDATION_DISPATCH_STATUSES);
export type RecommendationDispatchStatus = z.infer<typeof RecommendationDispatchStatusSchema>;

export const RecommendationDispatchAttemptSchema = z.object({
  messageId: z.string().min(1),
  channel: z.enum(TEMPLATE_CHANNELS),
  status: RecommendationDispatchStatusSchema,
  deliveryPath: z.enum(['auto', 'manual_wa_me']),
  destination: z.string(),
  subject: z.string().nullable().optional(),
  body: z.string(),
  templateSlug: z.string().nullable().optional(),
  sentBy: z.string().nullable().optional(),
  sentAt: z.string(),
  deliveredAt: z.string().nullable().optional(),
  errorMessage: z.string().nullable().optional(),
  contentHash: z.string().nullable().optional(),
});
export type RecommendationDispatchAttempt = z.infer<typeof RecommendationDispatchAttemptSchema>;

export const RecommendationDispatchSummarySchema = z.object({
  status: RecommendationDispatchStatusSchema,
  isOutdated: z.boolean().default(false),
  attemptCount: z.number().int().nonnegative(),
  latestChannel: z.enum(TEMPLATE_CHANNELS).nullable(),
  latestMessageId: z.string().nullable(),
  latestSentAt: z.string().nullable(),
  latestDeliveredAt: z.string().nullable(),
  latestSentBy: z.string().nullable(),
  latestError: z.string().nullable(),
  history: z.array(RecommendationDispatchAttemptSchema).default([]),
});
export type RecommendationDispatchSummary = z.infer<typeof RecommendationDispatchSummarySchema>;

export const AssessmentConclusionsFormSchema = z.object({
  privateConclusions: z
    .string()
    .max(ASSESSMENT_CONFIG.recommendations.maxPrivateConclusionsLength),
  publicRecommendations: z
    .string()
    .max(ASSESSMENT_CONFIG.recommendations.maxPublicRecommendationsLength),
});
export type AssessmentConclusionsFormValues = z.infer<typeof AssessmentConclusionsFormSchema>;

export const SaveAssessmentConclusionsInputSchema = z.object({
  assessmentId: z.string().trim().min(1),
  expectedVersion: z.number().int().positive(),
  privateConclusions: z
    .string()
    .max(ASSESSMENT_CONFIG.recommendations.maxPrivateConclusionsLength)
    .nullable()
    .optional(),
  publicRecommendations: z
    .string()
    .max(ASSESSMENT_CONFIG.recommendations.maxPublicRecommendationsLength)
    .nullable()
    .optional(),
});
export type SaveAssessmentConclusionsInput = z.infer<typeof SaveAssessmentConclusionsInputSchema>;

export const SendAssessmentRecommendationsInputSchema = z.object({
  assessmentId: z.string().trim().min(1),
  channel: z.enum(TEMPLATE_CHANNELS),
  subject: z
    .string()
    .trim()
    .max(ASSESSMENT_CONFIG.recommendations.maxSubjectLength)
    .nullable()
    .optional(),
  body: z
    .string()
    .trim()
    .min(1)
    .max(ASSESSMENT_CONFIG.recommendations.maxPublicRecommendationsLength),
  templateId: z.string().trim().max(64).nullable().optional(),
  templateSlug: z.string().trim().max(96).nullable().optional(),
  idempotencyNonce: z.string().trim().min(8).max(80),
  locale: z.enum(['ar', 'en']).optional().default('ar'),
});
export type SendAssessmentRecommendationsInput = z.infer<
  typeof SendAssessmentRecommendationsInputSchema
>;

export const ConfirmManualRecommendationSendInputSchema = z.object({
  assessmentId: z.string().trim().min(1),
  body: z
    .string()
    .trim()
    .min(1)
    .max(ASSESSMENT_CONFIG.recommendations.maxPublicRecommendationsLength),
  templateId: z.string().trim().max(64).nullable().optional(),
  templateSlug: z.string().trim().max(96).nullable().optional(),
  locale: z.enum(['ar', 'en']).optional().default('ar'),
});
export type ConfirmManualRecommendationSendInput = z.infer<
  typeof ConfirmManualRecommendationSendInputSchema
>;

export class AssessmentConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AssessmentConflictError';
  }
}

// ─── Feature 061: Assessment Forms Catalog, Assignment Rules & Dynamic Schemas ──

export const FormKindSchema = z.enum(['external', 'internal']);
export type FormKind = z.infer<typeof FormKindSchema>;

export const FormPlatformSchema = z.enum(['fillout', 'tally', 'google_forms', 'internal']);
export type FormPlatform = z.infer<typeof FormPlatformSchema>;

export const AssignmentSourceSchema = z.enum([
  'rule_auto',
  'manual_staff',
  'webhook_unscheduled',
  'seed_backfill',
]);
export type AssignmentSource = z.infer<typeof AssignmentSourceSchema>;

export const AssessmentFormDefinitionSchema = z.object({
  formId: z.string().min(2).max(64),
  formKind: FormKindSchema,
  titleAr: z.string().min(1).max(160),
  titleEn: z.string().min(1).max(160),
  descriptionAr: z.string().nullable().optional(),
  descriptionEn: z.string().nullable().optional(),
  dispatchMessageAr: z.string().nullable().optional(),
  dispatchMessageEn: z.string().nullable().optional(),
  defaultTemplateId: z.string().nullable().optional(),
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
  dispatchMessageAr: z.string().trim().max(2000).nullable().optional(),
  dispatchMessageEn: z.string().trim().max(2000).nullable().optional(),
  defaultTemplateId: z.string().trim().max(64).nullable().optional(),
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
  awaitingPrerequisitesCount: z.number().int().nonnegative().optional(),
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
  dispatchMessageAr: z.string().nullable().optional(),
  dispatchMessageEn: z.string().nullable().optional(),
  defaultTemplateId: z.string().nullable().optional(),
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
  isManualConfirmed: z.boolean().optional(),
  sortOrder: z.number().int().optional(),
  prerequisitesSatisfied: z.boolean().optional(),
  missingPrerequisites: z.array(PrefillSourceKeySchema).optional(),
  autoDispatchWhenReady: z.boolean().optional(),
});
export type AppointmentFormInstanceCard = z.infer<typeof AppointmentFormInstanceCardSchema>;

export const AppointmentAssessmentsModalPayloadSchema = z.object({
  appointmentId: z.string(),
  appointmentStatus: z.string(),
  patientId: z.string(),
  patientName: z.string(),
  patientPhone: z.string().nullable(),
  patientSalutationAr: z.string().nullable().optional(),
  patientSalutationEn: z.string().nullable().optional(),
  pendingForms: z.array(AppointmentFormInstanceCardSchema),
  completedForms: z.array(AppointmentFormInstanceCardSchema),
  assignableForms: z.array(
    z.object({
      formId: z.string(),
      formKind: FormKindSchema,
      titleAr: z.string(),
      titleEn: z.string(),
      platform: FormPlatformSchema,
      sortOrder: z.number().int().optional(),
      isActive: z.boolean().optional(),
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

// ============================================================================
// n8n AI-Analysis & Per-Section Doctor Notes Contracts
// ============================================================================

export const AiMatchedFieldInsightSchema = z.object({
  fieldId: z.string().min(1),
  originalQuestion: z.string().optional(),
  valueSummary: z.string().optional(),
  findingAr: z.string().optional(),
  findingEn: z.string().optional(),
  severity: z.enum(['info', 'advisory', 'important', 'critical']).default('advisory'),
});
export type AiMatchedFieldInsight = z.infer<typeof AiMatchedFieldInsightSchema>;

export const AiClinicalPointSchema = z.object({
  textAr: z.string().min(1),
  textEn: z.string().optional(),
  fieldIds: z.array(z.string().min(1)).default([]),
});
export type AiClinicalPoint = z.infer<typeof AiClinicalPointSchema>;

export const SectionAiAnalysisEntrySchema = z.object({
  sectionId: z.string().min(1),
  summaryAr: z.string().optional(),
  summaryEn: z.string().optional(),
  riskLevel: z.enum(['low', 'moderate', 'high', 'critical']).optional(),
  pros: z.array(AiClinicalPointSchema).default([]),
  cons: z.array(AiClinicalPointSchema).default([]),
  suggestedActions: z.array(AiClinicalPointSchema).default([]),
  highlights: z.array(z.string()).default([]),
  recommendations: z.array(z.string()).default([]),
  matchedFields: z.array(AiMatchedFieldInsightSchema).default([]),
  analyzedAt: z.string().optional(),
  model: z.string().optional(),
});
export type SectionAiAnalysisEntry = z.infer<typeof SectionAiAnalysisEntrySchema>;

export const DoctorSectionNoteEntrySchema = z.object({
  note: z.string(),
  updatedBy: z.string().nullable().optional(),
  updatedAt: z.string(),
});
export type DoctorSectionNoteEntry = z.infer<typeof DoctorSectionNoteEntrySchema>;

export const AiClinicalDataQualitySchema = z.object({
  redFlags: z.array(z.string()).default([]),
  missingInfoFlags: z.array(z.string()).default([]),
  followUpChecklist: z.array(z.string()).default([]),
  dietitianReviewFlags: z.array(z.string()).default([]),
});
export type AiClinicalDataQuality = z.infer<typeof AiClinicalDataQualitySchema>;

export const AiCalculatedMetricsSchema = z.object({
  bmi: z.number().nullable().optional(),
  bmiClass: z.string().nullable().optional(),
  ibwKg: z.number().nullable().optional(),
  adjBwKg: z.number().nullable().optional(),
  bmrKcal: z.number().nullable().optional(),
  tdeeEstimatedKcal: z.number().nullable().optional(),
  proteinTargetRangeG: z.array(z.number()).optional(),
  fluidTargetRangeL: z.array(z.number()).optional(),
  oneYearDeltaKg: z.number().nullable().optional(),
  yoyoAmplitudeKg: z.number().nullable().optional(),
  eiBmrRatio: z.number().nullable().optional(),
});
export type AiCalculatedMetrics = z.infer<typeof AiCalculatedMetricsSchema>;

export const AssessmentAiMetaSchema = z.object({
  googleDocId: z.string().optional(),
  googleDocUrl: z.string().url().optional(),
  googleDriveJsonId: z.string().optional(),
  googleDriveJsonUrl: z.string().url().optional(),
  workflowId: z.string().optional(),
  executionId: z.string().optional(),
  overallSummaryAr: z.string().optional(),
  overallSummaryEn: z.string().optional(),
  clinicalRiskTier: z.string().optional(),
  priorityActions: z.array(z.string()).optional(),
  clinicalDataQuality: AiClinicalDataQualitySchema.optional(),
  calculatedMetrics: AiCalculatedMetricsSchema.optional(),
  analyzedAt: z.string().optional(),
  validationDefects: z.array(AnalysisValidationDefectSchema).optional(),
});
export type AssessmentAiMeta = z.infer<typeof AssessmentAiMetaSchema>;


