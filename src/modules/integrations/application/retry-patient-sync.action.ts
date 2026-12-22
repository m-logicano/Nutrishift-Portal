'use server';

import { z } from 'zod';
import {
  EXTERNAL_SYNC_TARGETS,
  type ExternalSyncTarget,
} from '@/config/integrations';
import { getRequiredDefaultTenantId } from '@/config/communications';
import { INTEGRATIONS_COPY_AR } from '@/copy/integrations.ar';
import { INTEGRATIONS_COPY_EN } from '@/copy/integrations.en';
import { requireStaff } from '@/lib/auth/guards';
import { patientExternalSyncService } from './patient-external-sync.service';

const RetryPatientSyncSchema = z.object({
  tenantId: z.string().trim().min(1).optional(),
  patientId: z.string().trim().min(1),
  targetSystem: z.enum(EXTERNAL_SYNC_TARGETS),
  locale: z.enum(['ar', 'en']).default('ar'),
});

export type RetryPatientSyncInput = z.input<typeof RetryPatientSyncSchema>;

export interface RetryPatientSyncResult {
  success: boolean;
  externalId?: string;
  message?: string;
  error?: string;
}

/**
 * Staff-protected Server Action to manually retry or link a Patient record to an external target.
 */
export async function retryPatientExternalSyncAction(
  rawInput: RetryPatientSyncInput
): Promise<RetryPatientSyncResult> {
  await requireStaff('admin', 'clinic_manager', 'dietitian', 'nurse', 'receptionist');

  const parsed = RetryPatientSyncSchema.safeParse(rawInput);
  if (!parsed.success) {
    const locale = rawInput.locale === 'en' ? 'en' : 'ar';
    const copy = locale === 'en' ? INTEGRATIONS_COPY_EN : INTEGRATIONS_COPY_AR;
    return {
      success: false,
      error: copy.errors.invalidInput,
    };
  }

  const { patientId, targetSystem, locale } = parsed.data;
  const tenantId = parsed.data.tenantId || getRequiredDefaultTenantId();
  const copy = locale === 'en' ? INTEGRATIONS_COPY_EN : INTEGRATIONS_COPY_AR;

  try {
    const res = await patientExternalSyncService.retrySingleTarget({
      tenantId,
      patientId,
      targetSystem: targetSystem as ExternalSyncTarget,
    });
    return {
      success: true,
      externalId: res.externalId,
      message: copy.actions.retrySuccess,
    };
  } catch (err) {
    const detail = err instanceof Error ? err.message : copy.errors.syncFailed;
    console.error('[retryPatientExternalSyncAction] Sync retry failed:', {
      tenantId,
      patientId,
      targetSystem,
      error: detail,
    });
    return {
      success: false,
      error: detail,
    };
  }
}
