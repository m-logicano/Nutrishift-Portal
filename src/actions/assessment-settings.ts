'use server';

import { revalidatePath } from 'next/cache';
import { requirePermission } from '@/modules/auth/application/permission-engine';
import { auth } from '@/auth';
import { assessmentSettingsService } from '@/modules/assessments/application/assessment-settings.service';
import {
  erpNextAssessmentTemplateGateway,
  type ErpNextTemplateItem,
} from '@/modules/assessments/infrastructure/erpnext-template.gateway';
import type {
  AssessmentFormDefinition,
  AssessmentAssignmentRule,
  InternalFormSchemaDefinition,
} from '@/modules/assessments/domain/assessment.types';

async function getActor(): Promise<string> {
  const ctx = await requirePermission('admin:settings:general');
  const session = await auth();
  return session?.user?.email || ctx.userId || 'admin@nutrishift.com';
}

/**
 * Retrieves all registered assessment forms from MariaDB.
 */
export async function listAssessmentFormsAction(options?: {
  activeOnly?: boolean;
}): Promise<{ success: boolean; data?: AssessmentFormDefinition[]; error?: string }> {
  try {
    await requirePermission('admin:settings:general');
    const data = await assessmentSettingsService.listForms(options);
    return { success: true, data };
  } catch (error: unknown) {
    console.error('[listAssessmentFormsAction] Error:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'فشل تحميل قائمة نماذج التقييم',
    };
  }
}

/**
 * Creates or updates an assessment form definition in the catalog.
 */
export async function upsertAssessmentFormAction(
  rawInput: unknown
): Promise<{ success: boolean; data?: AssessmentFormDefinition; error?: string }> {
  try {
    const actor = await getActor();
    const data = await assessmentSettingsService.saveForm(rawInput, actor);
    revalidatePath('/admin/settings/assessments/forms');
    revalidatePath('/admin/appointments');
    return { success: true, data };
  } catch (error: unknown) {
    console.error('[upsertAssessmentFormAction] Error:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'فشل حفظ نموذج التقييم',
    };
  }
}

/**
 * Toggles the active status of an assessment form.
 */
export async function toggleAssessmentFormActiveAction(
  formId: string,
  isActive: boolean
): Promise<{ success: boolean; data?: AssessmentFormDefinition; error?: string }> {
  try {
    const actor = await getActor();
    const data = await assessmentSettingsService.toggleFormActive(formId, isActive, actor);
    revalidatePath('/admin/settings/assessments/forms');
    return { success: true, data };
  } catch (error: unknown) {
    console.error('[toggleAssessmentFormActiveAction] Error:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'فشل تعديل حالة تفعيل النموذج',
    };
  }
}

/**
 * Retrieves all assessment assignment rules from MariaDB.
 */
export async function listAssessmentAssignmentRulesAction(options?: {
  activeOnly?: boolean;
}): Promise<{ success: boolean; data?: AssessmentAssignmentRule[]; error?: string }> {
  try {
    await requirePermission('admin:settings:general');
    const data = await assessmentSettingsService.listRules(options);
    return { success: true, data };
  } catch (error: unknown) {
    console.error('[listAssessmentAssignmentRulesAction] Error:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'فشل تحميل قواعد إسناد النماذج',
    };
  }
}

/**
 * Creates or updates an assessment assignment rule.
 */
export async function upsertAssignmentRuleAction(
  rawInput: unknown
): Promise<{ success: boolean; data?: AssessmentAssignmentRule; error?: string }> {
  try {
    const actor = await getActor();
    const data = await assessmentSettingsService.saveRule(rawInput, actor);
    revalidatePath('/admin/settings/assessments/rules');
    return { success: true, data };
  } catch (error: unknown) {
    console.error('[upsertAssignmentRuleAction] Error:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'فشل حفظ قاعدة الإسناد',
    };
  }
}

/**
 * Toggles the active status of an assignment rule.
 */
export async function toggleAssignmentRuleActiveAction(
  ruleId: string,
  isActive: boolean
): Promise<{ success: boolean; data?: AssessmentAssignmentRule; error?: string }> {
  try {
    const actor = await getActor();
    const data = await assessmentSettingsService.toggleRuleActive(ruleId, isActive, actor);
    revalidatePath('/admin/settings/assessments/rules');
    return { success: true, data };
  } catch (error: unknown) {
    console.error('[toggleAssignmentRuleActiveAction] Error:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'فشل تعديل حالة تفعيل القاعدة',
    };
  }
}

/**
 * Deletes an assignment rule by ID.
 */
export async function deleteAssignmentRuleAction(
  ruleId: string
): Promise<{ success: boolean; error?: string }> {
  try {
    await getActor();
    await assessmentSettingsService.deleteRule(ruleId);
    revalidatePath('/admin/settings/assessments/rules');
    return { success: true };
  } catch (error: unknown) {
    console.error('[deleteAssignmentRuleAction] Error:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'فشل حذف قاعدة الإسناد',
    };
  }
}

/**
 * Seeds default forms and rules into MariaDB idempotently (INSERT IGNORE).
 */
export async function seedAssessmentDefaultsAction(): Promise<{
  success: boolean;
  formsSeeded?: number;
  rulesSeeded?: number;
  error?: string;
}> {
  try {
    await getActor();
    const result = await assessmentSettingsService.seedPlatformDefaults();
    revalidatePath('/admin/settings/assessments/forms');
    revalidatePath('/admin/settings/assessments/rules');
    return { success: true, ...result };
  } catch (error: unknown) {
    console.error('[seedAssessmentDefaultsAction] Error:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'فشل تهيئة البيانات الافتراضية',
    };
  }
}

/**
 * Lists available Patient Assessment Templates from ERPNext.
 */
export async function listErpNextTemplatesAction(): Promise<{
  success: boolean;
  templates?: ErpNextTemplateItem[];
  error?: string;
}> {
  try {
    await getActor();
    const templates = await erpNextAssessmentTemplateGateway.listTemplates();
    return { success: true, templates };
  } catch (error: unknown) {
    console.error('[listErpNextTemplatesAction] Error:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'فشل جلب قوالب التقييم من ERPNext',
    };
  }
}

/**
 * Fetches schema for a specific Patient Assessment Template from ERPNext.
 */
export async function fetchErpNextTemplateSchemaAction(templateName: string): Promise<{
  success: boolean;
  schema?: InternalFormSchemaDefinition;
  error?: string;
}> {
  try {
    await getActor();
    const schema = await erpNextAssessmentTemplateGateway.getTemplateSchema(templateName);
    return { success: true, schema };
  } catch (error: unknown) {
    console.error('[fetchErpNextTemplateSchemaAction] Error:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'فشل جلب حقول القالب من ERPNext',
    };
  }
}

