import 'server-only';
import { isRedisAvailable, tripRedisCircuitOnError } from '@/lib/redis/circuit';
import { redis } from '@/lib/redis/client';
import { getClinicDefaults } from '@/modules/admin/clinic-settings';
import { getCatalogItems } from '@/modules/catalog/service';
import type {
  CatalogService,
  CompositePackage,
  DoctorCustomization,
} from '../domain/catalog.types';
import {
  CatalogServiceSchema,
  CompositePackageSchema,
  DoctorCustomizationSchema,
} from '../domain/catalog.types';
import {
  REMOTE_CARE_SERVICES,
  OFFICIAL_ONLINE_PACKAGES,
} from '../domain/online-packages.data';
import { z } from 'zod';
import { CATALOG_CONFIG } from '@/config/catalog';
import { ServiceDiscountRuleSchema, type ServiceDiscountRule } from '../domain/discount.types';
import { erpnextPricingRuleGateway } from './erpnext-pricing-rule.gateway';

const REDIS_KEY_SERVICES = CATALOG_CONFIG.redisKeys.services;
const REDIS_KEY_PACKAGES = CATALOG_CONFIG.redisKeys.packages;
const REDIS_KEY_OVERRIDES = CATALOG_CONFIG.redisKeys.overrides;
const REDIS_KEY_DISCOUNTS = CATALOG_CONFIG.redisKeys.discounts;

const TTL_SERVICES_SECONDS = CATALOG_CONFIG.cacheTtlSeconds.services;
const TTL_PACKAGES_SECONDS = CATALOG_CONFIG.cacheTtlSeconds.packages;
const TTL_OVERRIDES_SECONDS = CATALOG_CONFIG.cacheTtlSeconds.overrides;
const TTL_DISCOUNTS_SECONDS = CATALOG_CONFIG.cacheTtlSeconds.discounts;

/**
 * Retrieves catalog services from Redis with automatic fallback to ERPNext catalog query.
 */
export async function getCatalogServicesFromCache(): Promise<CatalogService[]> {
  if (isRedisAvailable()) {
    try {
      const cached = await redis.get(REDIS_KEY_SERVICES);
      if (cached) {
        return z.array(CatalogServiceSchema).parse(JSON.parse(cached));
      }
    } catch (err) {
      tripRedisCircuitOnError(err);
      console.warn('[Catalog Repo] Redis read notice (services):', err);
    }
  }

  // Fallback: fetch from ERPNext via catalog service
  const items = await getCatalogItems();
  const services: CatalogService[] = items.map((item) =>
    CatalogServiceSchema.parse({
      id: item.id,
      item_code: item.item_code,
      item_name: item.item_name,
      item_group: item.item_group,
      description: item.description,
      service_type: item.service_type,
      standard_rate_egp: item.standard_rate_egp,
      standard_rate_usd: item.standard_rate_usd,
      duration_minutes: item.duration_minutes,
      is_active: item.is_active,
      requires_practitioner: item.service_type === 'consultation' || item.service_type === 'follow_up',
      is_billable: true,
    })
  );

  // Merge remote care services if not already present in ERPNext
  for (const remoteSrv of REMOTE_CARE_SERVICES) {
    if (!services.some((s) => s.id === remoteSrv.id || s.item_code === remoteSrv.item_code)) {
      services.push(remoteSrv);
    }
  }

  if (isRedisAvailable()) {
    try {
      await redis.set(REDIS_KEY_SERVICES, JSON.stringify(services), 'EX', TTL_SERVICES_SECONDS);
    } catch (err) {
      tripRedisCircuitOnError(err);
      console.warn('[Catalog Repo] Redis write notice (services):', err);
    }
  }

  return services;
}

/**
 * Retrieves composite packages from Redis with automatic fallback to ClinicDefaults.
 */
export async function getCompositePackagesFromCache(): Promise<Record<string, CompositePackage>> {
  if (isRedisAvailable()) {
    try {
      const cached = await redis.get(REDIS_KEY_PACKAGES);
      if (cached) {
        return z.record(z.string(), CompositePackageSchema).parse(JSON.parse(cached));
      }
    } catch (err) {
      tripRedisCircuitOnError(err);
      console.warn('[Catalog Repo] Redis read notice (packages):', err);
    }
  }

  const defaults = await getClinicDefaults();
  const packages: Record<string, CompositePackage> = { ...(defaults.compositePackages || {}) };

  // Merge official online packages if not already present
  for (const onlinePkg of OFFICIAL_ONLINE_PACKAGES) {
    if (!packages[onlinePkg.id]) {
      packages[onlinePkg.id] = onlinePkg;
    }
  }

  if (isRedisAvailable()) {
    try {
      await redis.set(REDIS_KEY_PACKAGES, JSON.stringify(packages), 'EX', TTL_PACKAGES_SECONDS);
    } catch (err) {
      tripRedisCircuitOnError(err);
      console.warn('[Catalog Repo] Redis write notice (packages):', err);
    }
  }

  return packages;
}

/**
 * Retrieves practitioner customizations from Redis with automatic fallback to ClinicDefaults.
 */
export async function getDoctorCustomizationsFromCache(): Promise<Record<string, DoctorCustomization>> {
  if (isRedisAvailable()) {
    try {
      const cached = await redis.get(REDIS_KEY_OVERRIDES);
      if (cached) {
        return z.record(z.string(), DoctorCustomizationSchema).parse(JSON.parse(cached));
      }
    } catch (err) {
      tripRedisCircuitOnError(err);
      console.warn('[Catalog Repo] Redis read notice (overrides):', err);
    }
  }

  const defaults = await getClinicDefaults();
  const customizations = defaults.practitionerCustomizations || {};

  if (isRedisAvailable()) {
    try {
      await redis.set(REDIS_KEY_OVERRIDES, JSON.stringify(customizations), 'EX', TTL_OVERRIDES_SECONDS);
    } catch (err) {
      tripRedisCircuitOnError(err);
      console.warn('[Catalog Repo] Redis write notice (overrides):', err);
    }
  }

  return customizations;
}

/**
 * Retrieves raw temporary service discount rules from Redis with fallback to ERPNext Pricing Rule.
 * Caches raw rules (not date-filtered) so Africa/Cairo midnight rollovers require zero invalidation.
 * Fails loudly if ERPNext lookup fails.
 */
export async function getServiceDiscountRulesFromCache(): Promise<ServiceDiscountRule[]> {
  if (isRedisAvailable()) {
    try {
      const cached = await redis.get(REDIS_KEY_DISCOUNTS);
      if (cached) {
        return z.array(ServiceDiscountRuleSchema).parse(JSON.parse(cached));
      }
    } catch (err) {
      tripRedisCircuitOnError(err);
      console.warn('[Catalog Repo] Redis read notice (discounts):', err);
    }
  }

  const rules = await erpnextPricingRuleGateway.listRules();

  if (isRedisAvailable()) {
    try {
      await redis.set(REDIS_KEY_DISCOUNTS, JSON.stringify(rules), 'EX', TTL_DISCOUNTS_SECONDS);
    } catch (err) {
      tripRedisCircuitOnError(err);
      console.warn('[Catalog Repo] Redis write notice (discounts):', err);
    }
  }

  return rules;
}
