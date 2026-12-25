import { APPOINTMENTS_CONFIG } from '@/config/appointments';
import { APPOINTMENTS_COPY } from '@/copy/appointments';
import type { DispatchStatus } from '@/modules/assessments/domain/assessment.types';
import { ServiceConfigurationError } from '@/lib/errors';
import {
  MultiServicePriceSnapshotSchema,
  type MultiServicePriceSnapshot,
} from '@/modules/catalog/domain/catalog.types';

export type PersistedAppointmentDurationSource =
  | 'custom_duration_field'
  | 'price_snapshot'
  | 'native_duration'
  | 'configured_default_fallback';

export interface AppointmentDurationSourceRecord {
  duration?: number | null;
  custom_duration_minutes?: number | null;
  custom_catalog_item_id?: string | null;
  custom_price_snapshot?: string | null;
  billing_item?: string | null;
  appointment_type?: string | null;
}

export interface PersistedDurationResolution {
  durationMinutes: number;
  source: PersistedAppointmentDurationSource;
  parsedSnapshot: MultiServicePriceSnapshot | null;
  hasLegacyDurationFallback: boolean;
}

function isPositiveInt(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0;
}

function parsePriceSnapshot(
  rawSnapshot: string | null | undefined,
  appointmentId?: string
): MultiServicePriceSnapshot | null {
  if (!rawSnapshot || !rawSnapshot.trim()) {
    return null;
  }
  try {
    const parsed = MultiServicePriceSnapshotSchema.safeParse(JSON.parse(rawSnapshot));
    if (!parsed.success) {
      console.warn(
        `[appointment-duration-snapshot] Invalid custom_price_snapshot schema on ${appointmentId ?? 'appointment'}`
      );
      return null;
    }
    return parsed.data;
  } catch (err) {
    console.warn(
      `[appointment-duration-snapshot] Failed to parse custom_price_snapshot JSON on ${appointmentId ?? 'appointment'}:`,
      err instanceof Error ? err.message : String(err)
    );
    return null;
  }
}

function sumSnapshotDuration(snapshot: MultiServicePriceSnapshot): number | null {
  if (isPositiveInt(snapshot.total_duration_minutes)) {
    return snapshot.total_duration_minutes;
  }
  const summed = snapshot.lines.reduce((acc, line) => acc + line.total_duration_minutes, 0);
  return isPositiveInt(summed) ? summed : null;
}

function resolveSnapshotLineLabel(
  serviceId: string,
  serviceName: string,
  catalogNameByCode?: ReadonlyMap<string, string>
): string {
  const trimmedName = serviceName.trim();
  const trimmedId = serviceId.trim();
  if (!trimmedName || trimmedName === trimmedId) {
    return catalogNameByCode?.get(trimmedId)?.trim() || trimmedName || trimmedId;
  }
  return trimmedName;
}

/**
 * Resolves authoritative persisted appointment duration cleanly without ever falling
 * back to mutable current doctor overrides. Fails loudly unless explicit legacy opt-in is passed.
 */
export function resolvePersistedAppointmentDuration(
  record: AppointmentDurationSourceRecord,
  options?: {
    fallbackDurationMinutes?: number;
    appointmentId?: string;
    allowLegacyNullFallback?: boolean;
  }
): PersistedDurationResolution {
  const parsedSnapshot = parsePriceSnapshot(record.custom_price_snapshot, options?.appointmentId);

  if (isPositiveInt(record.custom_duration_minutes)) {
    return {
      durationMinutes: record.custom_duration_minutes,
      source: 'custom_duration_field',
      parsedSnapshot,
      hasLegacyDurationFallback: false,
    };
  }

  const snapshotDuration = parsedSnapshot ? sumSnapshotDuration(parsedSnapshot) : null;
  if (snapshotDuration !== null) {
    return {
      durationMinutes: snapshotDuration,
      source: 'price_snapshot',
      parsedSnapshot,
      hasLegacyDurationFallback: false,
    };
  }

  if (isPositiveInt(record.duration)) {
    return {
      durationMinutes: record.duration,
      source: 'native_duration',
      parsedSnapshot,
      hasLegacyDurationFallback: false,
    };
  }

  if (options?.allowLegacyNullFallback) {
    const fallbackMinutes = options.fallbackDurationMinutes ?? APPOINTMENTS_CONFIG.defaults.durationMinutes;
    console.warn(
      `[appointment-duration-snapshot] Legacy fallback duration (${fallbackMinutes}m) used for ${options.appointmentId ?? 'appointment'}`
    );
    return {
      durationMinutes: fallbackMinutes,
      source: 'configured_default_fallback',
      parsedSnapshot,
      hasLegacyDurationFallback: true,
    };
  }

  const targetId =
    options?.appointmentId ?? record.custom_catalog_item_id ?? record.billing_item ?? 'Patient Appointment';
  throw new ServiceConfigurationError(
    targetId,
    'Persisted duration missing or non-positive across custom_duration_minutes, custom_price_snapshot, and native duration'
  );
}

/**
 * Resolves a localized, human-readable service label (supporting single & multi-service snapshots,
 * catalog code-to-name lookup, and retired catalog preservation) without showing raw codes when avoidable.
 */
export function resolveAppointmentServiceLabel(
  record: AppointmentDurationSourceRecord,
  options?: {
    parsedSnapshot?: MultiServicePriceSnapshot | null;
    catalogNameByCode?: ReadonlyMap<string, string>;
    fallbackLabel?: string;
  }
): string {
  const snapshot =
    options?.parsedSnapshot !== undefined
      ? options.parsedSnapshot
      : parsePriceSnapshot(record.custom_price_snapshot);

  if (snapshot && snapshot.lines.length > 0) {
    const labels = snapshot.lines
      .map((line) => resolveSnapshotLineLabel(line.service_id, line.service_name, options?.catalogNameByCode))
      .filter((label) => label.length > 0);
    const uniqueLabels = [...new Set(labels)];
    if (uniqueLabels.length > 0) {
      return uniqueLabels.join(' + ');
    }
  }

  const lookupCode = record.custom_catalog_item_id?.trim() || record.billing_item?.trim() || '';
  if (lookupCode) {
    const catalogMatch = options?.catalogNameByCode?.get(lookupCode)?.trim();
    if (catalogMatch) {
      return catalogMatch;
    }
    return lookupCode;
  }

  return (
    record.appointment_type?.trim() ||
    options?.fallbackLabel ||
    APPOINTMENTS_COPY.ar.fallbacks.defaultServiceLabel
  );
}

export interface PortalAppointmentDocInput extends AppointmentDurationSourceRecord {
  name: string;
  patient: string;
  patient_name?: string;
  practitioner?: string | null;
  practitioner_name?: string | null;
  appointment_date?: string;
  appointment_time?: string;
  status: string;
  notes?: string | null;
  google_meet_link?: string | null;
}

export interface MappedPortalAppointment {
  id: string;
  patientId: string;
  patientName: string;
  practitionerId: string;
  practitionerName: string;
  itemId: string;
  serviceName: string;
  appointmentDate: string;
  appointmentTime: string;
  durationMinutes: number;
  status: 'Scheduled' | 'Checked In' | 'Closed' | 'Cancelled';
  notes?: string;
  googleMeetLink?: string;
  assessmentUrl?: string;
  assessmentDispatchStatus?: DispatchStatus;
}

function mapPortalStatus(rawStatus: string): MappedPortalAppointment['status'] {
  if (rawStatus === 'Checked In' || rawStatus === 'Closed' || rawStatus === 'Cancelled') {
    return rawStatus;
  }
  return 'Scheduled';
}

/**
 * Pure mapper converting a patient portal ERPNext AppointmentDoc into the UI Appointment DTO
 * with authoritative persisted duration, practitionerId, itemId, and localized serviceName.
 */
export function mapPortalAppointmentDoc(
  item: PortalAppointmentDocInput,
  options?: {
    catalogNameByCode?: ReadonlyMap<string, string>;
    assessmentUrl?: string;
    assessmentDispatchStatus?: MappedPortalAppointment['assessmentDispatchStatus'];
  }
): MappedPortalAppointment {
  const durationResolution = resolvePersistedAppointmentDuration(item, {
    appointmentId: item.name,
    allowLegacyNullFallback: true,
  });
  const serviceName = resolveAppointmentServiceLabel(item, {
    parsedSnapshot: durationResolution.parsedSnapshot,
    catalogNameByCode: options?.catalogNameByCode,
  });
  const itemId =
    item.custom_catalog_item_id?.trim() ||
    item.billing_item?.trim() ||
    durationResolution.parsedSnapshot?.lines[0]?.service_id ||
    '';

  return {
    id: item.name,
    patientId: item.patient,
    patientName: item.patient_name || '',
    practitionerId: item.practitioner?.trim() || '',
    practitionerName: item.practitioner_name || 'فريق التغذية العلاجية',
    itemId,
    serviceName,
    appointmentDate: item.appointment_date || '',
    appointmentTime: item.appointment_time || '',
    durationMinutes: durationResolution.durationMinutes,
    status: mapPortalStatus(item.status),
    notes: item.notes || undefined,
    googleMeetLink: item.google_meet_link || undefined,
    assessmentUrl: options?.assessmentUrl,
    assessmentDispatchStatus: options?.assessmentDispatchStatus,
  };
}
