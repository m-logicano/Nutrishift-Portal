'use server';

import { revalidatePath } from 'next/cache';
import { auth } from '@/auth';
import { clinicalActionRulesRepository } from '../infrastructure/clinical-action-rules.repo';
import {
  UpsertClinicalActionRuleInputSchema,
  type UpsertClinicalActionRuleInput,
  type ClinicalActionRule,
} from '../domain/clinical-action.types';

export async function listClinicalActionRulesAction(options?: {
  activeOnly?: boolean;
  category?: string;
}): Promise<{ success: boolean; data?: ClinicalActionRule[]; error?: string }> {
  try {
    const rules = await clinicalActionRulesRepository.listAll(options);
    return { success: true, data: rules };
  } catch (err: unknown) {
    console.error('[listClinicalActionRulesAction] Error:', err);
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to list clinical action rules',
    };
  }
}

export async function upsertClinicalActionRuleAction(
  rawInput: UpsertClinicalActionRuleInput
): Promise<{ success: boolean; data?: ClinicalActionRule; error?: string }> {
  try {
    const session = await auth();
    const userEmail = session?.user?.email || 'admin@nutri-shift.com';

    const parsed = UpsertClinicalActionRuleInputSchema.parse(rawInput);
    const rule = await clinicalActionRulesRepository.upsert(parsed, userEmail);

    revalidatePath('/admin/settings/assessments/clinical-actions');
    return { success: true, data: rule };
  } catch (err: unknown) {
    console.error('[upsertClinicalActionRuleAction] Error:', err);
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to upsert clinical action rule',
    };
  }
}

export async function toggleClinicalActionRuleAction(
  id: string,
  isActive: boolean
): Promise<{ success: boolean; data?: ClinicalActionRule; error?: string }> {
  try {
    const session = await auth();
    const userEmail = session?.user?.email || 'admin@nutri-shift.com';

    if (!id?.trim()) {
      return { success: false, error: 'Rule ID is required' };
    }

    const rule = await clinicalActionRulesRepository.toggleActive(id.trim(), isActive, userEmail);
    revalidatePath('/admin/settings/assessments/clinical-actions');
    return { success: true, data: rule };
  } catch (err: unknown) {
    console.error('[toggleClinicalActionRuleAction] Error:', err);
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to toggle clinical action rule status',
    };
  }
}

export async function deleteClinicalActionRuleAction(
  id: string
): Promise<{ success: boolean; error?: string }> {
  try {
    if (!id?.trim()) {
      return { success: false, error: 'Rule ID is required' };
    }

    const deleted = await clinicalActionRulesRepository.delete(id.trim());
    revalidatePath('/admin/settings/assessments/clinical-actions');
    return { success: deleted };
  } catch (err: unknown) {
    console.error('[deleteClinicalActionRuleAction] Error:', err);
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to delete clinical action rule',
    };
  }
}
