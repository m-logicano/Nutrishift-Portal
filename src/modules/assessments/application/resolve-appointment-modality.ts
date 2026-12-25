import { z } from 'zod';
import { CARE_CONFIG } from '@/config/care';
import { erpnext } from '@/lib/erpnext/client';
import {
  ERPNEXT_VERIFIED_FIELDS,
  RawModalityAppointmentSchema,
  buildErpNextListQuery,
  isOnlineAppointmentRecord,
} from '@/modules/care/infrastructure/erpnext-care.schema';
import type { AssessmentModality } from '../domain/assessment.types';

export function normalizeModalityHint(raw?: string | null): AssessmentModality {
  const trimmed = raw?.trim().toLowerCase();
  if (!trimmed) return 'unassigned';
  if (trimmed === CARE_CONFIG.modalities.online || trimmed === 'online' || trimmed === 'telehealth') {
    return 'online-care';
  }
  if (
    trimmed === CARE_CONFIG.modalities.clinic ||
    trimmed === 'clinic' ||
    trimmed === 'in-clinic' ||
    trimmed === 'inpatient'
  ) {
    return 'physical-clinic';
  }
  return 'unassigned';
}

export interface ResolveAppointmentModalityDeps {
  fetchAppointmentModality?: (
    appointmentId: string
  ) => Promise<z.infer<typeof RawModalityAppointmentSchema> | null>;
}

/**
 * Resolves the authoritative care modality from ERPNext Patient Appointment,
 * falling back to an explicit hint only when no appointment record is available.
 */
export async function resolveAppointmentModality(
  appointmentId?: string | null,
  fallbackHint?: string | null,
  deps: ResolveAppointmentModalityDeps = {}
): Promise<AssessmentModality> {
  if (appointmentId?.trim()) {
    try {
      const appt = deps.fetchAppointmentModality
        ? await deps.fetchAppointmentModality(appointmentId.trim())
        : await fetchAppointmentModalityRecord(appointmentId.trim());
      if (appt) {
        return isOnlineAppointmentRecord(appt) ? 'online-care' : 'physical-clinic';
      }
    } catch (err) {
      console.warn(
        `[resolveAppointmentModality] Failed reading appointment "${appointmentId}":`,
        err
      );
    }
  }
  return normalizeModalityHint(fallbackHint);
}

async function fetchAppointmentModalityRecord(
  appointmentId: string
): Promise<z.infer<typeof RawModalityAppointmentSchema> | null> {
  const endpoint = buildErpNextListQuery('Patient Appointment', {
    fields: ERPNEXT_VERIFIED_FIELDS.patientAppointmentModality,
    filters: [['name', '=', appointmentId]],
    limit: 1,
  });
  const rows = await erpnext.get<Array<z.infer<typeof RawModalityAppointmentSchema>>>(
    endpoint,
    z.array(RawModalityAppointmentSchema),
    { revalidate: 0 }
  );
  return rows[0] ?? null;
}
