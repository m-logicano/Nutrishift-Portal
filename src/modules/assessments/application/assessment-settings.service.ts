import {
  UpsertAssessmentFormInputSchema,
  UpsertAssessmentAssignmentRuleSchema,
  type AssessmentFormDefinition,
  type AssessmentAssignmentRule,
  type FormKind,
} from '../domain/assessment.types';
import {
  assessmentFormCatalogRepository,
  type MariaDbAssessmentFormCatalogRepository,
} from '../infrastructure/repositories/assessment-form-catalog.repo';
import {
  assessmentAssignmentRuleRepository,
  type MariaDbAssessmentAssignmentRuleRepository,
} from '../infrastructure/repositories/assessment-assignment-rule.repo';
import {
  SEEDED_ASSESSMENT_FORMS,
  SEEDED_ASSESSMENT_RULES,
} from '@/config/forms/seed-catalog';

export interface AssessmentSettingsDeps {
  catalogRepo?: MariaDbAssessmentFormCatalogRepository;
  ruleRepo?: MariaDbAssessmentAssignmentRuleRepository;
}

export class AssessmentSettingsService {
  private catalogRepo: MariaDbAssessmentFormCatalogRepository;
  private ruleRepo: MariaDbAssessmentAssignmentRuleRepository;

  constructor(deps: AssessmentSettingsDeps = {}) {
    this.catalogRepo = deps.catalogRepo ?? assessmentFormCatalogRepository;
    this.ruleRepo = deps.ruleRepo ?? assessmentAssignmentRuleRepository;
  }

  // ─── Forms Catalog ────────────────────────────────────────────────────────

  async listForms(options?: { activeOnly?: boolean; kind?: FormKind }): Promise<AssessmentFormDefinition[]> {
    return this.catalogRepo.listAll(options);
  }

  async getForm(formId: string): Promise<AssessmentFormDefinition | null> {
    return this.catalogRepo.findByFormId(formId);
  }

  async saveForm(
    rawInput: unknown,
    updatedBy: string
  ): Promise<AssessmentFormDefinition> {
    const input = UpsertAssessmentFormInputSchema.parse(rawInput);

    if (input.formKind === 'external' && !input.baseUrl.startsWith('http')) {
      throw new Error('External assessment form requires a valid http/https base URL');
    }

    return this.catalogRepo.upsert({
      formId: input.formId.trim(),
      formKind: input.formKind,
      titleAr: input.titleAr.trim(),
      titleEn: input.titleEn.trim(),
      descriptionAr: input.descriptionAr?.trim() || null,
      descriptionEn: input.descriptionEn?.trim() || null,
      dispatchMessageAr: input.dispatchMessageAr?.trim() || null,
      dispatchMessageEn: input.dispatchMessageEn?.trim() || null,
      defaultTemplateId: input.defaultTemplateId?.trim() || null,
      platform: input.platform,
      baseUrl: input.baseUrl.trim(),
      urlParams: input.urlParams ?? {
        codeKey: 'code',
        appointmentKey: 'appointment',
        phoneKey: 'phone',
        nameKey: 'name',
      },
      erpnextTemplateName: input.erpnextTemplateName?.trim() || null,
      formSchema: input.formSchema ?? null,
      schemaAdapterKey:
        input.schemaAdapterKey && input.schemaAdapterKey !== 'generic_qa_v1'
          ? input.schemaAdapterKey
          : input.platform === 'google_forms'
          ? 'google_forms_v1'
          : input.platform === 'internal'
          ? 'internal_form_v1'
          : 'generic_qa_v1',
      allowMultiplePerAppointment: input.allowMultiplePerAppointment ?? false,
      isDefaultFallback: input.isDefaultFallback ?? false,
      isActive: input.isActive ?? true,
      sortOrder: input.sortOrder ?? 100,
      updatedBy,
    });
  }

  async toggleFormActive(
    formId: string,
    isActive: boolean,
    updatedBy: string
  ): Promise<AssessmentFormDefinition> {
    return this.catalogRepo.setActive(formId, isActive, updatedBy);
  }

  // ─── Assignment Rules ─────────────────────────────────────────────────────

  async listRules(options?: { activeOnly?: boolean }): Promise<AssessmentAssignmentRule[]> {
    return this.ruleRepo.listAll(options);
  }

  async getRule(ruleId: string): Promise<AssessmentAssignmentRule | null> {
    return this.ruleRepo.findById(ruleId);
  }

  async saveRule(
    rawInput: unknown,
    updatedBy: string
  ): Promise<AssessmentAssignmentRule> {
    const input = UpsertAssessmentAssignmentRuleSchema.parse(rawInput);

    // Validate that the target form exists in catalog
    const existingForm = await this.catalogRepo.findByFormId(input.formId);
    if (!existingForm) {
      throw new Error(`Referenced formId "${input.formId}" does not exist in the forms catalog`);
    }

    const ruleId = input.id?.trim() || `rule_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

    return this.ruleRepo.upsert({
      id: ruleId,
      formId: input.formId.trim(),
      ruleName: input.ruleName.trim(),
      assignmentMode: input.assignmentMode,
      matchScope: input.matchScope,
      matchValue: input.matchValue?.trim() || null,
      priority: input.priority ?? 100,
      triggerTiming: input.triggerTiming ?? 'on_booking',
      dispatchChannels: input.dispatchChannels ?? ['whatsapp'],
      isActive: input.isActive ?? true,
      updatedBy,
    });
  }

  async toggleRuleActive(
    ruleId: string,
    isActive: boolean,
    updatedBy: string
  ): Promise<AssessmentAssignmentRule> {
    return this.ruleRepo.setActive(ruleId, isActive, updatedBy);
  }

  async deleteRule(ruleId: string): Promise<void> {
    return this.ruleRepo.deleteById(ruleId);
  }

  // ─── Declarative Seed Defaults ────────────────────────────────────────────

  async seedPlatformDefaults(): Promise<{ formsSeeded: number; rulesSeeded: number }> {
    const [formsSeeded, rulesSeeded] = await Promise.all([
      this.catalogRepo.seedIgnore(SEEDED_ASSESSMENT_FORMS),
      this.ruleRepo.seedIgnore(SEEDED_ASSESSMENT_RULES),
    ]);
    return { formsSeeded, rulesSeeded };
  }
}

export const assessmentSettingsService = new AssessmentSettingsService();
