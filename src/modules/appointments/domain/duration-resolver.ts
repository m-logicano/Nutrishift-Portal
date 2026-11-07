import type { CatalogItem, PractitionerOverride } from '@/modules/catalog/types';
import type {
  CatalogService,
  DoctorCustomization,
  AppointmentServiceLine,
} from '@/modules/catalog/domain/catalog.types';
import type { BookingServiceLine } from './appointment.types';
import { calculateMultiServiceDuration } from '@/modules/catalog/domain/multi-service-calculator';
import { ServiceConfigurationError } from '@/lib/errors';

export interface EffectiveDuration {
  durationMinutes: number;
  source: 'practitioner_override' | 'catalog_item' | 'appointment_type';
  hasOverride: boolean;
}

/**
 * Resolves total consultation duration for a multi-service booking.
 *
 * Uses calculateMultiServiceDuration where 0-minute auxiliary lines contribute 0 minutes
 * and doctor overrides supersede catalog default durations.
 */
export function resolveMultiServiceDuration(
  services: CatalogService[],
  lines: BookingServiceLine[],
  doctorOverrides?: DoctorCustomization['service_overrides']
): number {
  const appointmentLines: AppointmentServiceLine[] = lines.map((line) => {
    const service = services.find((s) => s.id === line.service_id || s.item_code === line.service_id);
    if (!service) {
      throw new ServiceConfigurationError(line.service_id, `Service '${line.service_id}' not found in catalog`);
    }

    const override =
      doctorOverrides?.[line.service_id] ||
      doctorOverrides?.[service.id] ||
      (service.item_code ? doctorOverrides?.[service.item_code] : undefined);
    const unitDuration =
      override?.custom_duration_minutes !== undefined
        ? override.custom_duration_minutes
        : service.duration_minutes;

    return {
      service_id: service.id,
      service_name: service.item_name,
      quantity: line.quantity,
      unit_rate_egp: service.standard_rate_egp,
      unit_duration_minutes: unitDuration,
      total_duration_minutes: unitDuration * line.quantity,
      is_primary: Boolean(line.is_primary),
    };
  });

  return calculateMultiServiceDuration(appointmentLines);
}

/**
 * Resolves the effective consultation duration for a booking.
 *
 * Priority (highest → lowest):
 *   1. Practitioner override for this specific item (custom_duration_minutes)
 *   2. Catalog item default (duration_minutes from ERPNext Item custom field)
 *   3. Appointment type default (appointmentTypeDuration param, fetched from ERPNext)
 *
 * Throws ServiceConfigurationError if all three sources are absent or zero.
 * Never silently returns a global default — that hides misconfiguration.
 */
export function resolveEffectiveDuration(
  item: CatalogItem,
  override: PractitionerOverride | undefined,
  appointmentTypeDuration: number | undefined
): EffectiveDuration {
  // 1. Practitioner override
  if (override?.custom_duration_minutes && override.custom_duration_minutes > 0) {
    return {
      durationMinutes: override.custom_duration_minutes,
      source: 'practitioner_override',
      hasOverride: true,
    };
  }

  // 2. Catalog item default
  if (item.duration_minutes && item.duration_minutes > 0) {
    return {
      durationMinutes: item.duration_minutes,
      source: 'catalog_item',
      hasOverride: false,
    };
  }

  // 3. Appointment type default
  if (appointmentTypeDuration && appointmentTypeDuration > 0) {
    return {
      durationMinutes: appointmentTypeDuration,
      source: 'appointment_type',
      hasOverride: false,
    };
  }

  // All sources exhausted — fail loud
  throw new ServiceConfigurationError(
    item.id,
    `No duration configured. Set 'custom_duration_minutes' on the ERPNext Item '${item.id}', ` +
      `or configure a default duration on the Appointment Type in ERPNext → Healthcare → Appointment Type.`
  );
}
