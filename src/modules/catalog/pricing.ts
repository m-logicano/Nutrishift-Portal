import type { CatalogItem, PractitionerOverride, PriceSnapshot } from './types';

/**
 * Computes effective price and duration considering any active practitioner override
 */
export function computeEffectivePrice(
  item: CatalogItem,
  override?: PractitionerOverride,
  currency: 'EGP' | 'USD' = 'EGP'
): {
  effectiveRate: number;
  durationMinutes: number;
  hasOverride: boolean;
} {
  const isEgp = currency === 'EGP';

  if (override) {
    const customRate = isEgp ? override.custom_rate_egp : override.custom_rate_usd;
    const hasRateOverride = customRate !== undefined && customRate !== null;
    const hasDurationOverride = override.custom_duration_minutes !== undefined && override.custom_duration_minutes !== null;

    if (hasRateOverride || hasDurationOverride) {
      return {
        effectiveRate: hasRateOverride ? customRate! : (isEgp ? item.standard_rate_egp : item.standard_rate_usd),
        durationMinutes: hasDurationOverride ? override.custom_duration_minutes! : item.duration_minutes,
        hasOverride: true,
      };
    }
  }

  return {
    effectiveRate: isEgp ? item.standard_rate_egp : item.standard_rate_usd,
    durationMinutes: item.duration_minutes,
    hasOverride: false,
  };
}

/**
 * Captures an immutable snapshot of pricing for booking or invoicing
 */
export function captureSnapshot(
  item: CatalogItem,
  practitionerId?: string,
  override?: PractitionerOverride,
  currency: 'EGP' | 'USD' = 'EGP'
): PriceSnapshot {
  const computed = computeEffectivePrice(item, override, currency);

  return {
    item_id: item.id,
    practitioner_id: practitionerId,
    applied_rate_egp: override?.custom_rate_egp ?? item.standard_rate_egp,
    applied_rate_usd: override?.custom_rate_usd ?? item.standard_rate_usd,
    currency,
    applied_amount: computed.effectiveRate,
    snapshot_at: new Date().toISOString(),
    has_override: computed.hasOverride,
  };
}
