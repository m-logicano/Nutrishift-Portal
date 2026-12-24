import 'server-only';
import { getCatalogItems } from '@/modules/catalog/service';
import {
  getDoctorCustomizationsFromCache,
  getServiceDiscountRulesFromCache,
} from '@/modules/catalog/infrastructure/redis-catalog.repo';
import {
  resolveDoctorCustomization,
  resolveEffectiveCatalogItems,
} from '@/modules/catalog/domain/practitioner-customization-resolver';
import type { EffectiveCatalogItem } from '@/modules/catalog/domain/contracts/booking-customization.contract';
import { getClinicDefaults } from '@/modules/admin/clinic-settings';
import { getClinicToday } from '@/lib/timezone';

export interface ResolveEffectivePricingParams {
  targetDate?: string; // YYYY-MM-DD anchored to Africa/Cairo
  practitionerId?: string;
  currency?: 'EGP' | 'USD';
  publicOnly?: boolean;
}

export interface EffectiveCatalogPricingResult {
  targetDate: string;
  currency: 'EGP' | 'USD';
  services: EffectiveCatalogItem[];
}

function isPublicCatalogService(item: {
  is_active: boolean;
  service_type: string;
  is_subscription_package?: boolean;
}): boolean {
  return (
    item.is_active &&
    (item.service_type === 'consultation' ||
      item.service_type === 'follow_up' ||
      item.service_type === 'package_session' ||
      item.service_type === 'online_nutrition_program' ||
      item.is_subscription_package === true)
  );
}

/**
 * Pure server read service resolving effective catalog prices with doctor overrides
 * and active time-bound temporary discounts (no 'use server', compliant with Rule 15).
 */
export async function resolveEffectiveCatalogPricing(
  params: ResolveEffectivePricingParams = {}
): Promise<EffectiveCatalogPricingResult> {
  const targetDate = params.targetDate || getClinicToday();
  const currency = params.currency ?? 'EGP';

  const [items, customizationsMap, discountRules, defaults] = await Promise.all([
    getCatalogItems(),
    getDoctorCustomizationsFromCache(),
    getServiceDiscountRulesFromCache(),
    getClinicDefaults(),
  ]);

  const baseItems = params.publicOnly ? items.filter(isPublicCatalogService) : items;
  const docCustomization = params.practitionerId
    ? resolveDoctorCustomization(customizationsMap, params.practitionerId, defaults.activePractitioners)
    : undefined;

  const projected = resolveEffectiveCatalogItems(baseItems, docCustomization, {
    rules: discountRules,
    targetDate,
    currency,
  });

  const services =
    params.publicOnly && params.practitionerId
      ? projected.filter((item) => item.is_available_for_doctor)
      : projected;

  return { targetDate, currency, services };
}
