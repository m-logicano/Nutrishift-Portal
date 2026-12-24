'use server';

import { revalidateTag } from 'next/cache';
import { requireStaff } from '@/lib/auth/guards';
import { STAFF_ROLE_GROUPS } from '@/config/permissions';
import { redis } from '@/lib/redis/client';
import { isRedisAvailable } from '@/lib/redis/circuit';
import { getClinicDefaults, updateClinicDefaults } from '@/modules/admin/clinic-settings';
import { getCatalogItems } from '@/modules/catalog/service';
import type { CatalogItem } from '@/modules/catalog/types';
import type {
  CatalogService,
  CompositePackage,
  PatientPackageEntitlement,
} from '@/modules/catalog/domain/catalog.types';
import {
  CatalogServiceSchema,
  CompositePackageSchema,
  DoctorCustomizationSchema,
  PatientPackageEntitlementSchema,
} from '@/modules/catalog/domain/catalog.types';
import {
  syncServiceToERPNextItem,
  syncPackageToERPNextItem,
} from '@/modules/catalog/infrastructure/erpnext-catalog.gateway';
import { getCompositePackagesFromCache } from '@/modules/catalog/infrastructure/redis-catalog.repo';
import {
  SaveServiceDiscountInputSchema,
  type ServiceDiscountRule,
} from '@/modules/catalog/domain/discount.types';
import { erpnextPricingRuleGateway } from '@/modules/catalog/infrastructure/erpnext-pricing-rule.gateway';
import { requirePermission } from '@/modules/auth/application/permission-engine';
import { logAudit } from '@/lib/audit/logger';
import { formatZodError } from '@/lib/validation/zod-error';
import { ConflictError } from '@/lib/errors';
import { CATALOG_CACHE_TAGS } from '@/config/cache-tags';
import { CATALOG_CONFIG } from '@/config/catalog';
import { getCatalogDiscountsCopy } from '@/copy/catalog-discounts';
import { addClinicDays, getClinicToday } from '@/lib/timezone';
import { z } from 'zod';

const REDIS_KEY_SERVICES = CATALOG_CONFIG.redisKeys.services;
const REDIS_KEY_PACKAGES = CATALOG_CONFIG.redisKeys.packages;
const REDIS_KEY_OVERRIDES = CATALOG_CONFIG.redisKeys.overrides;
const REDIS_KEY_DISCOUNTS = CATALOG_CONFIG.redisKeys.discounts;

/**
 * Server Action: Fetch all active catalog items (legacy interface)
 */
export async function getCatalogItemsAction(): Promise<
  { success: true; items: CatalogItem[] } | { success: false; error: string; items: CatalogItem[] }
> {
  try {
    const items = await getCatalogItems();
    return { success: true, items };
  } catch (err: unknown) {
    console.error('[getCatalogItemsAction] Error:', err);
    return {
      success: false,
      items: [],
      error: err instanceof Error ? err.message : 'فشل تحميل قائمة الخدمات.',
    };
  }
}

/**
 * Server Action: Fetch all configured composite packages
 */
export async function getCompositePackagesAction(): Promise<{
  success: boolean;
  packages: Record<string, CompositePackage>;
}> {
  try {
    const packages = await getCompositePackagesFromCache();
    return { success: true, packages };
  } catch (err: unknown) {
    console.error('[getCompositePackagesAction] Error:', err);
    return { success: false, packages: {} };
  }
}

/**
 * Server Action: Save or update a single clinical/auxiliary service.
 */
export async function saveCatalogServiceAction(
  rawInput: unknown
): Promise<{ success: boolean; service?: CatalogService; message: string }> {
  await requireStaff(...STAFF_ROLE_GROUPS.clinicManagement);
  const service = CatalogServiceSchema.parse(rawInput);

  try {
    await syncServiceToERPNextItem(service);

    await redis.del(REDIS_KEY_SERVICES);

    revalidateTag('catalog', { expire: 0 });
    revalidateTag('clinic-defaults', { expire: 0 });

    return {
      success: true,
      service,
      message: `تم حفظ وتحديث الخدمة '${service.item_name}' بنجاح!`,
    };
  } catch (err: unknown) {
    console.error('[saveCatalogServiceAction] Error:', err);
    const msg = err instanceof Error ? err.message : 'فشل حفظ الخدمة';
    return { success: false, message: msg };
  }
}

/**
 * Server Action: Save or update a composite package.
 */
export async function saveCompositePackageAction(
  rawInput: unknown
): Promise<{ success: boolean; package?: CompositePackage; message: string }> {
  const staff = await requireStaff(...STAFF_ROLE_GROUPS.clinicManagement);
  const pkg = CompositePackageSchema.parse(rawInput);

  try {
    await syncPackageToERPNextItem(pkg);

    const defaults = await getClinicDefaults();
    const compositePackages = { ...(defaults.compositePackages || {}) };
    compositePackages[pkg.id] = pkg;

    await updateClinicDefaults(
      { compositePackages },
      { email: staff.email, role: staff.role }
    );

    await redis.del(REDIS_KEY_PACKAGES);

    revalidateTag('catalog-packages', { expire: 0 });
    revalidateTag('clinic-defaults', { expire: 0 });

    return {
      success: true,
      package: pkg,
      message: `تم حفظ وتحديث الباقة '${pkg.package_name}' بنجاح!`,
    };
  } catch (err: unknown) {
    console.error('[saveCompositePackageAction] Error:', err);
    const msg = err instanceof Error ? err.message : 'فشل حفظ الباقة';
    return { success: false, message: msg };
  }
}

/**
 * Server Action: Save doctor service availability & fee/duration customization matrix.
 */
export async function saveDoctorCustomizationAction(
  rawInput: unknown
): Promise<{ success: boolean; practitioner_id?: string; message: string }> {
  const staff = await requireStaff(...STAFF_ROLE_GROUPS.clinicManagement);
  const customization = DoctorCustomizationSchema.parse(rawInput);

  try {
    const defaults = await getClinicDefaults();
    const practitionerCustomizations = { ...(defaults.practitionerCustomizations || {}) };
    practitionerCustomizations[customization.practitioner_id] = customization;

    await updateClinicDefaults(
      { practitionerCustomizations },
      { email: staff.email, role: staff.role }
    );

    await redis.del(REDIS_KEY_OVERRIDES);

    revalidateTag('catalog-overrides', { expire: 0 });
    revalidateTag('clinic-defaults', { expire: 0 });

    return {
      success: true,
      practitioner_id: customization.practitioner_id,
      message: 'تم حفظ وتحديث تفضيلات الطبيب بنجاح!',
    };
  } catch (err: unknown) {
    console.error('[saveDoctorCustomizationAction] Error:', err);
    const msg = err instanceof Error ? err.message : 'فشل حفظ تفضيلات الطبيب';
    return { success: false, message: msg };
  }
}

/**
 * Server Action: Get all active package entitlements for a patient.
 */
export async function getPatientPackageEntitlementsAction(
  patientId: string
): Promise<PatientPackageEntitlement[]> {
  if (!patientId) return [];

  try {
    const redisKey = `clinic:entitlements:${patientId}`;
    const raw = await redis.get(redisKey);
    if (!raw) return [];

    const parsed = JSON.parse(raw);
    return z.array(PatientPackageEntitlementSchema).parse(parsed);
  } catch (err) {
    console.error(`[getPatientPackageEntitlementsAction] Error for patient ${patientId}:`, err);
    return [];
  }
}

/**
 * Server Action: Issue a new package to a patient (instantiating entitlement quotas).
 */
export async function createPatientPackageEntitlementAction(
  patientId: string,
  packageId: string
): Promise<{ success: boolean; entitlement?: PatientPackageEntitlement; message: string }> {
  await requireStaff(...STAFF_ROLE_GROUPS.frontdeskOps);

  try {
    const defaults = await getClinicDefaults();
    const pkg = defaults.compositePackages?.[packageId];
    if (!pkg) {
      return { success: false, message: `الباقة '${packageId}' غير موجودة بالعيادة.` };
    }

    const initialQuotas: Record<string, number> = {};
    for (const item of pkg.items) {
      initialQuotas[item.service_id] = (initialQuotas[item.service_id] || 0) + item.quantity;
    }

    const purchasedAt = getClinicToday();
    const expiresAt = addClinicDays(pkg.validity_days, purchasedAt);

    const entitlementId = `ent-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;

    const newEntitlement = PatientPackageEntitlementSchema.parse({
      id: entitlementId,
      patient_id: patientId,
      package_id: pkg.id,
      package_name: pkg.package_name,
      purchased_at: purchasedAt,
      expires_at: expiresAt,
      initial_quotas: initialQuotas,
      remaining_quotas: initialQuotas,
      status: 'active',
    });

    const redisKey = `clinic:entitlements:${patientId}`;
    const existing = await getPatientPackageEntitlementsAction(patientId);
    const updated = [...existing, newEntitlement];

    await redis.set(redisKey, JSON.stringify(updated));

    return {
      success: true,
      entitlement: newEntitlement,
      message: `تم إصدار وتفعيل باقة '${pkg.package_name}' للمريض بنجاح!`,
    };
  } catch (err: unknown) {
    console.error('[createPatientPackageEntitlementAction] Error:', err);
    const msg = err instanceof Error ? err.message : 'فشل إصدار الباقة للمريض';
    return { success: false, message: msg };
  }
}

async function invalidateDiscountRuleCaches(): Promise<void> {
  if (isRedisAvailable()) {
    try {
      await redis.del(REDIS_KEY_DISCOUNTS);
    } catch (err) {
      console.warn('[Catalog Discounts] Redis cache invalidation notice:', err);
    }
  }
  revalidateTag(CATALOG_CACHE_TAGS.discounts, { expire: 0 });
}

/**
 * Server Action: Create or update a temporary service discount rule in ERPNext Pricing Rule.
 */
export async function saveDiscountRuleAction(rawInput: unknown): Promise<{
  success: boolean;
  rule?: ServiceDiscountRule;
  conflict?: boolean;
  message: string;
}> {
  const ctx = await requirePermission('catalog:discounts:manage');
  const copy = getCatalogDiscountsCopy('ar');

  const parsed = SaveServiceDiscountInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      success: false,
      message: formatZodError(parsed.error, copy.messages.saveFailed),
    };
  }

  const input = parsed.data;
  const isEditing = Boolean(input.id);

  try {
    const previous = input.id ? await erpnextPricingRuleGateway.getRuleById(input.id) : null;
    const saved = await erpnextPricingRuleGateway.saveRule(input);
    await invalidateDiscountRuleCaches();

    await logAudit({
      actor: ctx.userId,
      actorRole: ctx.roleId,
      action: isEditing ? 'catalog.discount.update' : 'catalog.discount.create',
      targetType: 'Pricing Rule',
      targetId: saved.id,
      metadata: {
        before: previous,
        after: saved,
      },
    });

    return {
      success: true,
      rule: saved,
      message: isEditing ? copy.messages.updated(saved.title) : copy.messages.created(saved.title),
    };
  } catch (err: unknown) {
    if (err instanceof ConflictError) {
      return { success: false, conflict: true, message: copy.validation.conflictError };
    }
    console.error('[saveDiscountRuleAction] Error:', err);
    return {
      success: false,
      message: err instanceof Error ? err.message : copy.messages.saveFailed,
    };
  }
}

/**
 * Server Action: Enable or disable a temporary service discount rule.
 */
export async function toggleDiscountRuleAction(
  id: string,
  isActive: boolean,
  expectedModified?: string
): Promise<{
  success: boolean;
  rule?: ServiceDiscountRule;
  conflict?: boolean;
  message: string;
}> {
  const ctx = await requirePermission('catalog:discounts:manage');
  const copy = getCatalogDiscountsCopy('ar');

  if (!id || !id.trim()) {
    return { success: false, message: copy.messages.toggleFailed };
  }

  try {
    const updated = await erpnextPricingRuleGateway.setRuleActive(id, isActive, expectedModified);
    await invalidateDiscountRuleCaches();

    await logAudit({
      actor: ctx.userId,
      actorRole: ctx.roleId,
      action: isActive ? 'catalog.discount.enable' : 'catalog.discount.disable',
      targetType: 'Pricing Rule',
      targetId: updated.id,
      metadata: { is_active: isActive, modified: updated.modified },
    });

    return {
      success: true,
      rule: updated,
      message: isActive ? copy.messages.toggledActive : copy.messages.toggledDisabled,
    };
  } catch (err: unknown) {
    if (err instanceof ConflictError) {
      return { success: false, conflict: true, message: copy.validation.conflictError };
    }
    console.error('[toggleDiscountRuleAction] Error:', err);
    return {
      success: false,
      message: err instanceof Error ? err.message : copy.messages.toggleFailed,
    };
  }
}

/**
 * Server Action: Delete a temporary service discount rule from ERPNext Pricing Rule.
 */
export async function deleteDiscountRuleAction(id: string): Promise<{
  success: boolean;
  message: string;
}> {
  const ctx = await requirePermission('catalog:discounts:manage');
  const copy = getCatalogDiscountsCopy('ar');

  if (!id || !id.trim()) {
    return { success: false, message: copy.messages.deleteFailed };
  }

  try {
    const existing = await erpnextPricingRuleGateway.getRuleById(id);
    await erpnextPricingRuleGateway.deleteRule(id);
    await invalidateDiscountRuleCaches();

    await logAudit({
      actor: ctx.userId,
      actorRole: ctx.roleId,
      action: 'catalog.discount.delete',
      targetType: 'Pricing Rule',
      targetId: id,
      metadata: { deletedRule: existing },
    });

    return {
      success: true,
      message: copy.messages.deleted,
    };
  } catch (err: unknown) {
    console.error('[deleteDiscountRuleAction] Error:', err);
    return {
      success: false,
      message: err instanceof Error ? err.message : copy.messages.deleteFailed,
    };
  }
}
