/**
 * Feature 061 Contract: Assessment Forms Catalog, Assignment Rules & Multi-Form Modal APIs
 *
 * Architectural specification contract defining Ports, Registry interfaces,
 * Server Action inputs/outputs, hydrated UI DTOs, and Internal Form Schemas.
 */

import type { ServiceType } from '@/modules/catalog/domain/catalog.types';
import type {
  AppointmentAssessmentDispatch,
  AssessmentStatus,
  DispatchChannel,
  DispatchStatus,
} from '@/modules/assessments/domain/assessment.types';
import type { ExtractedVitals } from '@/modules/assessments/domain/vitals-extractor';
import type { WebhookQuestion } from '@/modules/assessments/domain/webhook-payload.schema';

// ─── Form Catalog & Schema Adapter Registry ─────────────────────────────────

export type FormKind = 'external' | 'internal';
export type FormPlatform = 'fillout' | 'tally' | 'internal';

export type AssignmentSource =
  | 'rule_auto'
  | 'manual_staff'
  | 'webhook_unscheduled'
  | 'seed_backfill';

export interface UrlParamsMapping {
  codeKey: string;
  appointmentKey: string;
  phoneKey: string;
  nameKey: string;
}

// ─── Internal Form Schema Definitions ────────────────────────────────────────

export type InternalFormFieldType =
  | 'text'
  | 'number'
  | 'textarea'
  | 'select'
  | 'radio'
  | 'checkbox'
  | 'date'
  | 'scale';

export interface InternalFormFieldOption {
  labelAr: string;
  labelEn: string;
  value: string;
  score?: number;
}

export interface InternalFormFieldDefinition {
  id: string;
  labelAr: string;
  labelEn: string;
  descriptionAr?: string;
  descriptionEn?: string;
  type: InternalFormFieldType;
  required: boolean;
  options?: InternalFormFieldOption[];
  min?: number;
  max?: number;
  placeholderAr?: string;
  placeholderEn?: string;
  erpnextParameter?: string; // Maps to ERPNext assessment_parameter
}

export interface InternalFormSectionDefinition {
  id: string;
  titleAr: string;
  titleEn: string;
  descriptionAr?: string;
  descriptionEn?: string;
  fields: InternalFormFieldDefinition[];
}

export interface InternalFormSchemaDefinition {
  sections: InternalFormSectionDefinition[];
}

export interface AssessmentFormDefinition {
  formId: string;
  formKind: FormKind;
  titleAr: string;
  titleEn: string;
  descriptionAr: string | null;
  descriptionEn: string | null;
  platform: FormPlatform;
  baseUrl: string;
  urlParams: UrlParamsMapping;
  erpnextTemplateName: string | null;
  formSchema: InternalFormSchemaDefinition | null;
  schemaAdapterKey: string;
  allowMultiplePerAppointment: boolean;
  isDefaultFallback: boolean;
  isActive: boolean;
  sortOrder: number;
  updatedBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface IFormSchemaAdapter {
  readonly adapterKey: string;
  readonly labelAr: string;
  readonly labelEn: string;
  extractSections(questions: WebhookQuestion[]): Record<string, unknown>;
  extractVitals(questions: WebhookQuestion[]): ExtractedVitals;
  computeCompleteness(questions: WebhookQuestion[]): number;
}

export interface IFormSchemaAdapterRegistry {
  resolve(adapterKey: string): IFormSchemaAdapter;
  listAvailable(): Array<{ adapterKey: string; labelAr: string; labelEn: string }>;
}

// ─── ERPNext Assessment Template Gateway (No Reinventing the Wheel) ─────────

export interface ErpNextTemplateParameterItem {
  parameterName: string;
  criterion?: string;
  maxScore?: number;
}

export interface ErpNextAssessmentTemplateSummary {
  name: string;
  parameters: ErpNextTemplateParameterItem[];
}

export interface IErpNextAssessmentTemplateGateway {
  listTemplates(): Promise<string[]>;
  getTemplateDetails(templateName: string): Promise<ErpNextAssessmentTemplateSummary | null>;
  convertTemplateToInternalSchema(template: ErpNextAssessmentTemplateSummary): InternalFormSchemaDefinition;
}

// ─── Assignment Rules & Resolver ────────────────────────────────────────────

export type AssignmentMode =
  | 'auto_on_booking'
  | 'auto_attach_manual_send'
  | 'manual_only';

export type RuleMatchScope =
  | 'all_appointments'
  | 'service_type'
  | 'service_id'
  | 'appointment_modality'
  | 'appointment_type';

export type TriggerTiming = 'on_booking' | 'on_check_in' | 'manual';

export interface AssessmentAssignmentRule {
  id: string;
  formId: string;
  ruleName: string;
  assignmentMode: AssignmentMode;
  matchScope: RuleMatchScope;
  matchValue: string | null;
  priority: number;
  triggerTiming: TriggerTiming;
  dispatchChannels: DispatchChannel[];
  isActive: boolean;
  updatedBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AppointmentRuleContext {
  appointmentId: string;
  appointmentType: string;
  modality: 'online' | 'in_clinic';
  serviceIds: string[];
  serviceTypes: ServiceType[];
}

export interface ResolvedFormAssignment {
  form: AssessmentFormDefinition;
  ruleId: string;
  assignmentMode: Exclude<AssignmentMode, 'manual_only'>;
  shouldAutoDispatch: boolean;
  dispatchChannels: DispatchChannel[];
}

// ─── Repository Ports ───────────────────────────────────────────────────────

export interface IAssessmentFormCatalogRepository {
  listAll(options?: { activeOnly?: boolean; kind?: FormKind }): Promise<AssessmentFormDefinition[]>;
  findByFormId(formId: string): Promise<AssessmentFormDefinition | null>;
  upsert(
    input: Omit<AssessmentFormDefinition, 'createdAt' | 'updatedAt' | 'updatedBy'> & {
      updatedBy: string;
    }
  ): Promise<AssessmentFormDefinition>;
  setActive(formId: string, isActive: boolean, updatedBy: string): Promise<AssessmentFormDefinition>;
  seedIgnore(forms: Array<Omit<AssessmentFormDefinition, 'createdAt' | 'updatedAt'>>): Promise<number>;
}

export interface IAssessmentAssignmentRuleRepository {
  listAll(options?: { activeOnly?: boolean }): Promise<AssessmentAssignmentRule[]>;
  findById(ruleId: string): Promise<AssessmentAssignmentRule | null>;
  upsert(
    input: Omit<AssessmentAssignmentRule, 'createdAt' | 'updatedAt' | 'updatedBy'> & {
      updatedBy: string;
    }
  ): Promise<AssessmentAssignmentRule>;
  setActive(ruleId: string, isActive: boolean, updatedBy: string): Promise<AssessmentAssignmentRule>;
  deleteById(ruleId: string): Promise<void>;
  seedIgnore(rules: Array<Omit<AssessmentAssignmentRule, 'createdAt' | 'updatedAt'>>): Promise<number>;
}

export interface IMultiFormDispatchRepository {
  upsertForAppointmentForm(input: {
    appointmentId: string;
    patientId: string;
    patientName: string;
    patientPhone: string | null;
    patientEmail: string | null;
    formId: string;
    assessmentUrl: string;
    primaryChannel: DispatchChannel;
    assignmentSource: AssignmentSource;
    assignmentRuleId?: string | null;
    assignedBy?: string | null;
  }): Promise<AppointmentAssessmentDispatch>;
  markAttemptOutcome(
    appointmentId: string,
    formId: string,
    update: {
      dispatchStatus: DispatchStatus;
      channelResults: AppointmentAssessmentDispatch['channelResults'];
      providerMessageId?: string | null;
      lastError?: string | null;
    }
  ): Promise<AppointmentAssessmentDispatch>;
  linkSubmission(appointmentId: string, formId: string, assessmentId: string): Promise<void>;
  findAllByAppointmentId(appointmentId: string): Promise<AppointmentAssessmentDispatch[]>;
  findByAppointmentAndForm(
    appointmentId: string,
    formId: string
  ): Promise<AppointmentAssessmentDispatch | null>;
  findSummariesByAppointmentIds(
    appointmentIds: string[]
  ): Promise<Record<string, AppointmentAssessmentSummary>>;
}

// ─── Hydrated Directory / Patient Profile Modal Contracts ───────────────────

export type AppointmentAssessmentStatusTone =
  | 'none'
  | 'pending'
  | 'sent'
  | 'partial'
  | 'completed'
  | 'failed';

export interface AppointmentAssessmentSummary {
  appointmentId: string;
  totalForms: number;
  completedCount: number;
  pendingUnsentCount: number;
  sentAwaitingCount: number;
  failedCount: number;
  statusTone: AppointmentAssessmentStatusTone;
}

export interface AppointmentFormInstanceCard {
  formId: string;
  formKind: FormKind;
  formTitleAr: string;
  formTitleEn: string;
  formDescriptionAr: string | null;
  platform: FormPlatform;
  assignmentSource: AssignmentSource;
  assignmentRuleId: string | null;
  assignedBy: string | null;
  assessmentUrl: string;
  dispatchStatus: DispatchStatus;
  primaryChannel: DispatchChannel;
  attemptCount: number;
  lastError: string | null;
  lastDispatchedAt: string | null;
  submittedAssessmentId: string | null;
  submissionStatus: AssessmentStatus | null;
  submittedAt: string | null;
  completenessScore: number | null;
}

export interface AppointmentAssessmentsModalPayload {
  appointmentId: string;
  appointmentStatus: string;
  patientId: string;
  patientName: string;
  patientPhone: string | null;
  pendingForms: AppointmentFormInstanceCard[];
  completedForms: AppointmentFormInstanceCard[];
  assignableForms: Array<{
    formId: string;
    formKind: FormKind;
    titleAr: string;
    titleEn: string;
    platform: FormPlatform;
  }>;
}

// ─── Server Action Contracts ────────────────────────────────────────────────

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

export interface SubmitInternalAssessmentInput {
  formId: string;
  appointmentId?: string | null;
  patientId?: string | null;
  patientName?: string | null;
  patientPhone?: string | null;
  answers: Record<string, unknown>;
}


// ─── WhatsApp & Phone Utility Contracts (Previous Improved Plan) ─────────────

export type WhatsAppButtonShape = 'default' | 'pill' | 'compact' | 'icon';
export type WhatsAppButtonSize = 'default' | 'sm' | 'lg' | 'icon';

export interface WhatsAppSendButtonProps {
  /** Target phone number (any raw format; normalized internally via toWhatsAppE164) */
  phone: string | null | undefined;
  /** Pre-rendered message or factory function for lazy evaluation */
  message?: string | (() => string);
  /**
   * Optional server action callback to perform automatic server-side dispatch.
   * When provided, renders a dual-pathway dropdown (Automatic + Manual wa.me).
   * When omitted, renders a direct wa.me link.
   */
  onAutoSend?: () => Promise<{ success: boolean; error?: string }>;
  /** Visual shape: default rounded rectangle, pill, compact, or icon-only */
  shape?: WhatsAppButtonShape;
  /** Size variant following shadcn button conventions */
  size?: WhatsAppButtonSize;
  /** Visual variant: default (emerald/green), outline, or ghost */
  variant?: 'default' | 'outline' | 'ghost';
  /** Accessible label override (defaults to "واتساب" / "WhatsApp") */
  label?: string;
  /** Disables both automatic and manual pathways */
  disabled?: boolean;
  /** Tooltip text when hovered (especially for icon shape) */
  tooltip?: string;
  /** Additional styling */
  className?: string;
  /** UI locale */
  locale?: 'ar' | 'en';
}

export interface ResilientDispatchResult {
  success: boolean;
  dispatchStatus: DispatchStatus;
  assessmentUrl: string;
  error?: string | null;
  /** True when automatic dispatch failed but the URL is valid for manual delivery */
  recoverable?: boolean;
  dispatchedAt?: string;
}
