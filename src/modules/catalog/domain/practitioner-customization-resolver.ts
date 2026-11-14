import type { CatalogItem } from '@/modules/catalog/types';
import type { DoctorCustomization } from './catalog.types';
import type { EffectiveCatalogItem } from './contracts/booking-customization.contract';

export interface PractitionerIdentity {
  id: string;
  name?: string;
}

/**
 * Normalizes a practitioner ID, slug, or name by stripping common doctor prefixes,
 * spaces, punctuation, and transforming to lowercase for resilient comparison.
 * Preserves all Unicode letters (including Arabic) and digits.
 */
export function normalizePractitionerKey(id: string): string {
  if (!id) return '';
  return id
    .toLowerCase()
    .trim()
    .replace(/^(doctor|doc|dr|دكتور|طبيب|د\.)[\s._-]*/iu, '')
    .replace(/[^\p{L}\p{N}]/gu, '');
}

/**
 * Resolves a doctor's customization configuration from a record of customizations.
 * Tries direct exact key lookup first, then practitioner identity lookup,
 * falling back to normalized key matching.
 */
export function resolveDoctorCustomization(
  customizations: Record<string, DoctorCustomization> | undefined,
  practitionerId: string,
  knownPractitioners?: PractitionerIdentity[]
): DoctorCustomization | undefined {
  if (!customizations || !practitionerId) return undefined;

  // 1. Direct exact key lookup
  if (customizations[practitionerId]) {
    return customizations[practitionerId];
  }

  // 2. Lookup by known practitioner name / ID mapping
  if (knownPractitioners && knownPractitioners.length > 0) {
    const targetNorm = normalizePractitionerKey(practitionerId);
    const matchedPractitioner = knownPractitioners.find((p) => {
      return (
        p.id === practitionerId ||
        p.name === practitionerId ||
        normalizePractitionerKey(p.id) === targetNorm ||
        (p.name ? normalizePractitionerKey(p.name) === targetNorm : false)
      );
    });

    if (matchedPractitioner && customizations[matchedPractitioner.id]) {
      return customizations[matchedPractitioner.id];
    }
  }

  // 3. Normalized alphanumeric key comparison
  const targetNorm = normalizePractitionerKey(practitionerId);
  if (!targetNorm) return undefined;

  for (const [key, val] of Object.entries(customizations)) {
    if (normalizePractitionerKey(key) === targetNorm) {
      return val;
    }
    if (val.practitioner_id && normalizePractitionerKey(val.practitioner_id) === targetNorm) {
      return val;
    }
  }

  return undefined;
}

/**
 * Projects catalog items into EffectiveCatalogItem entities for a specific doctor,
 * applying allowed_service_ids filtering, custom price/duration overrides,
 * and availability flags.
 */
export function resolveEffectiveCatalogItems(
  items: CatalogItem[],
  customization?: DoctorCustomization
): EffectiveCatalogItem[] {
  const allowedIds = customization?.allowed_service_ids ?? [];
  const hasAllowedFilter = allowedIds.length > 0;
  const overrides = customization?.service_overrides ?? {};

  return items.map((item) => {
    // Override can be keyed by item.id or item.item_code
    const override = overrides[item.id] || (item.item_code ? overrides[item.item_code] : undefined);

    const hasRateOverride = override?.custom_rate_egp !== undefined;
    const hasDurationOverride = override?.custom_duration_minutes !== undefined;

    const effectiveRateEgp = hasRateOverride
      ? (override!.custom_rate_egp as number)
      : item.standard_rate_egp;

    const effectiveRateUsd =
      override?.custom_rate_usd !== undefined
        ? override.custom_rate_usd
        : item.standard_rate_usd ?? 0;

    const effectiveDurationMinutes = hasDurationOverride
      ? (override!.custom_duration_minutes as number)
      : item.duration_minutes;

    // Check doctor-specific availability:
    // 1. If explicit is_available === false, doctor does not offer it
    // 2. If doctor has a restricted allowed_service_ids list, must be included in it
    let isAvailable = item.is_active;
    if (override?.is_available === false) {
      isAvailable = false;
    } else if (hasAllowedFilter) {
      const inAllowed =
        allowedIds.includes(item.id) || (item.item_code && allowedIds.includes(item.item_code));
      if (!inAllowed) {
        isAvailable = false;
      }
    }

    return {
      id: item.id,
      item_code: item.item_code,
      item_name: item.item_name,
      item_group: item.item_group,
      description: item.description,
      service_type: item.service_type,
      base_rate_egp: item.standard_rate_egp,
      base_duration_minutes: item.duration_minutes,
      effective_rate_egp: effectiveRateEgp,
      effective_rate_usd: effectiveRateUsd,
      effective_duration_minutes: effectiveDurationMinutes,
      is_active: item.is_active,
      is_available_for_doctor: isAvailable,
      has_rate_override: hasRateOverride,
      has_duration_override: hasDurationOverride,
    };
  });
}
