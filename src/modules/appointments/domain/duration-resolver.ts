import type { CatalogItem, PractitionerOverride } from '@/modules/catalog/types';
import { ServiceConfigurationError } from '@/lib/errors';

export interface EffectiveDuration {
  durationMinutes: number;
  source: 'practitioner_override' | 'catalog_item' | 'appointment_type';
  hasOverride: boolean;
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
