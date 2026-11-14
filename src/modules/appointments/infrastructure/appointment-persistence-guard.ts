import { z } from 'zod';
import { erpnext } from '@/lib/erpnext/client';
import { APPOINTMENTS_CONFIG } from '@/config/appointments';
import { AppointmentDurationPersistenceError } from '@/lib/errors';
import { DURATION_SETUP_REMEDIATION_CMD } from '@/lib/erpnext/appointment-schema-guard';

export const OptionalNonNegativeIntSchema = z.number().int().nonnegative().nullable().optional();

export const PersistedAppointmentWriteResponseSchema = z.object({
  name: z.string(),
  status: z.string().optional(),
  appointment_type: z.string().nullable().optional(),
  duration: OptionalNonNegativeIntSchema,
  custom_duration_minutes: OptionalNonNegativeIntSchema,
  custom_catalog_item_id: z.string().nullable().optional(),
  custom_price_snapshot: z.string().nullable().optional(),
});

export type PersistedAppointmentWriteResponse = z.infer<
  typeof PersistedAppointmentWriteResponseSchema
>;

/**
 * Resolves the base Appointment Type name, stripping any previously appended duration suffix
 * (e.g., "Nutrition Consultation - 15m" -> "Nutrition Consultation").
 */
export function resolveBaseAppointmentType(
  rawAppointmentType: string | null | undefined,
  clinicDefaultType: string | null | undefined
): string {
  const { baseTypeFallback, durationNameSeparator, durationSuffix } =
    APPOINTMENTS_CONFIG.appointmentTypes;
  const candidate = clinicDefaultType?.trim() || rawAppointmentType?.trim() || baseTypeFallback;
  const escapedSep = durationNameSeparator.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const escapedSuf = durationSuffix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const suffixPattern = new RegExp(`${escapedSep}\\d+${escapedSuf}$`);
  return candidate.replace(suffixPattern, '').trim() || baseTypeFallback;
}

/**
 * Deletes a mis-persisted ERPNext appointment, falling back to Cancelled status if deletion is denied.
 */
export async function rollbackCreatedAppointment(appointmentId: string): Promise<boolean> {
  const endpoint = `/api/resource/Patient Appointment/${encodeURIComponent(appointmentId)}`;
  try {
    await erpnext.delete(endpoint, z.unknown());
    return true;
  } catch {
    try {
      await erpnext.put(endpoint, PersistedAppointmentWriteResponseSchema, { status: 'Cancelled' });
      return true;
    } catch (cancelErr) {
      console.error(
        `[Appointment Persistence Guard] Failed to roll back mismatched appointment ${appointmentId}:`,
        cancelErr
      );
      return false;
    }
  }
}

/**
 * Asserts ERPNext persisted exact native duration, custom_duration_minutes, and snapshot
 * immediately after insert; otherwise rolls back before downstream side effects execute.
 */
export async function verifyPersistedDurationOrRollback(
  created: PersistedAppointmentWriteResponse,
  expectedDuration: number,
  expectSnapshot: boolean
): Promise<void> {
  const hasSnapshot = !expectSnapshot || Boolean(created.custom_price_snapshot?.trim());
  const matches =
    created.duration === expectedDuration &&
    created.custom_duration_minutes === expectedDuration &&
    hasSnapshot;
  if (matches) {
    return;
  }

  const rollbackSucceeded = await rollbackCreatedAppointment(created.name);
  throw new AppointmentDurationPersistenceError({
    appointmentId: created.name,
    expectedDuration,
    actualNativeDuration: created.duration ?? null,
    actualCustomDuration: created.custom_duration_minutes ?? null,
    rollbackSucceeded,
    remediationHint: `Verify ERPNext Appointment Type and Custom Fields via: ${DURATION_SETUP_REMEDIATION_CMD}`,
  });
}
