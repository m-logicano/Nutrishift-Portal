/**
 * Idempotent Provisioning Script: provision-pinned-food-recall-field.ts
 * Feature 085: Multi-Scope Food Recall System
 *
 * Responsibilities:
 * Provision 'custom_pinned_food_recall_json' on ERPNext 'Patient' DocType.
 */

import { erpnext } from '@/lib/erpnext/client';
import { z } from 'zod';

const CustomFieldResponseSchema = z.object({
  name: z.string().optional(),
});

export const PINNED_FOOD_RECALL_CUSTOM_FIELD = {
  dt: 'Patient',
  fieldname: 'custom_pinned_food_recall_json',
  label: 'Pinned Food Recall Summary',
  fieldtype: 'Small Text',
  description: 'Compact JSON snapshot of dietitian-pinned representative food recall (Feature 085)',
  insert_after: 'custom_family_clinical_history_json',
} as const;

export async function provisionPinnedFoodRecallCustomField(): Promise<void> {
  const field = PINNED_FOOD_RECALL_CUSTOM_FIELD;
  const customFieldName = `${field.dt}-${field.fieldname}`;

  try {
    const existing = await erpnext.get<{ name?: string }>(
      `/api/resource/Custom Field/${encodeURIComponent(customFieldName)}`,
      CustomFieldResponseSchema
    );
    if (existing?.name) {
      console.log(`[Provision] Custom Field '${customFieldName}' already exists on ERPNext.`);
      return;
    }
  } catch (err: unknown) {
    const status = (err as { status?: number })?.status;
    if (status !== 404) {
      console.warn(`[Provision] Pre-check for Custom Field '${customFieldName}' returned status ${status}. Proceeding with create attempt.`);
    }
  }

  try {
    const res = await erpnext.post<{ name?: string }>(
      '/api/resource/Custom Field',
      CustomFieldResponseSchema,
      field
    );
    console.log(`[Provision] Successfully created Custom Field '${res?.name ?? customFieldName}' on ERPNext.`);
  } catch (err: unknown) {
    const message = (err as { message?: string })?.message ?? String(err);
    if (message.includes('already exists') || message.includes('Duplicate')) {
      console.log(`[Provision] Custom Field '${customFieldName}' already exists on ERPNext.`);
      return;
    }
    throw new Error(`[Provision] Failed to provision Custom Field '${customFieldName}': ${message}`);
  }
}
