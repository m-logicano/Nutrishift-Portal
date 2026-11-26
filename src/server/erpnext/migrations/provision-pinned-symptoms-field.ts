/**
 * Idempotent Provisioning Script: provision-pinned-symptoms-field.ts
 * Feature 089: 3-Symptoms Complaint System
 *
 * Responsibilities:
 * Provision 'custom_pinned_symptoms_json' on ERPNext 'Patient' DocType.
 */

import { erpnext } from '@/lib/erpnext/client';
import { z } from 'zod';

const CustomFieldResponseSchema = z.object({
  name: z.string().optional(),
});

export const PINNED_SYMPTOMS_CUSTOM_FIELD = {
  dt: 'Patient',
  fieldname: 'custom_pinned_symptoms_json',
  label: 'Pinned Symptoms Assessment Summary',
  fieldtype: 'Small Text',
  description: 'Compact JSON snapshot of clinician-pinned chief symptoms and complaints (Feature 089)',
  insert_after: 'custom_pinned_food_recall_json',
} as const;

export async function provisionPinnedSymptomsCustomField(): Promise<void> {
  const field = PINNED_SYMPTOMS_CUSTOM_FIELD;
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
