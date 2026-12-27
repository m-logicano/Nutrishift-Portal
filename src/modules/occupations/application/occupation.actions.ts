'use server';

import { getRequiredDefaultTenantId } from '@/config/communications';
import { OCCUPATION_CONFIG } from '@/config/occupations';
import { getFormFieldsCopy } from '@/copy/forms';
import { logAudit } from '@/lib/audit/logger';
import { extractZodFieldErrors, formatZodError } from '@/lib/validation/zod-error';
import type { OccupationRepositoryPort } from '../domain/occupation.port';
import {
  createOccupationInputSchema,
  deriveBilingualLabels,
  updateOccupationPrefixesInputSchema,
  type CreateOccupationInput,
  type OccupationActionResult,
  type UpdateOccupationPrefixesInput,
} from '../domain/occupation.types';
import { occupationRepository } from '../infrastructure/occupation.repo';
import { resolveOccupationActor, type OccupationActor } from './occupation-auth';

export interface CreateOccupationActionDeps {
  readonly repo?: OccupationRepositoryPort;
  readonly getActor?: () => Promise<OccupationActor | null>;
  readonly getTenantId?: () => string;
  readonly audit?: typeof logAudit;
}

/**
 * Server Action (mutation only): Adds a new occupation to the tenant-scoped catalog.
 * Deduplicates across normalized Arabic & English keys, enforces per-tenant custom cap,
 * and records an audit event on creation.
 */
export async function createOccupationAction(
  rawInput: CreateOccupationInput,
  locale: 'ar' | 'en' = 'ar',
  deps?: CreateOccupationActionDeps
): Promise<OccupationActionResult> {
  const copy = getFormFieldsCopy(locale).occupation;

  try {
    const actor = deps?.getActor
      ? await deps.getActor()
      : await resolveOccupationActor().then((res) => (res.ok ? res.actor : null));

    if (!actor) {
      return {
        success: false,
        code: 'UNAUTHORIZED',
        error: copy.validation.unauthorized,
      };
    }

    const parsed = createOccupationInputSchema(locale).safeParse(rawInput);
    if (!parsed.success) {
      return {
        success: false,
        code: 'VALIDATION',
        error: formatZodError(parsed.error, copy.createError),
        fieldErrors: extractZodFieldErrors(parsed.error),
      };
    }

    const tenantId = deps?.getTenantId ? deps.getTenantId() : getRequiredDefaultTenantId();
    const repo = deps?.repo ?? occupationRepository;
    const labels = deriveBilingualLabels(parsed.data.label);

    const existing = await repo.findByNormalizedKey(tenantId, labels.normalizedKey);
    if (existing) {
      return { success: true, item: existing, created: false };
    }

    const customCount = await repo.countCustom(tenantId);
    if (customCount >= OCCUPATION_CONFIG.limits.maxCustomPerTenant) {
      return {
        success: false,
        code: 'LIMIT_REACHED',
        error: copy.validation.limitReached,
      };
    }

    const created = await repo.create({
      tenantId,
      labelAr: labels.labelAr,
      labelEn: labels.labelEn,
      normalizedKey: labels.normalizedKey,
      normalizedKeyEn: labels.normalizedKeyEn,
      category: parsed.data.category ?? OCCUPATION_CONFIG.defaults.fallbackCategory,
      prefixMaleAr: parsed.data.prefixMaleAr ?? null,
      prefixFemaleAr: parsed.data.prefixFemaleAr ?? null,
      prefixMaleEn: parsed.data.prefixMaleEn ?? null,
      prefixFemaleEn: parsed.data.prefixFemaleEn ?? null,
      createdBy: actor.email || actor.userId || null,
    });

    const writeAudit = deps?.audit ?? logAudit;
    await writeAudit({
      actor: actor.email || actor.userId || 'unknown',
      actorRole: actor.role,
      action: OCCUPATION_CONFIG.audit.createAction,
      targetType: OCCUPATION_CONFIG.audit.targetType,
      targetId: created.id,
      metadata: {
        tenantId,
        labelAr: created.labelAr,
        labelEn: created.labelEn,
        prefixMaleAr: created.prefixMaleAr,
        prefixFemaleAr: created.prefixFemaleAr,
        prefixMaleEn: created.prefixMaleEn,
        prefixFemaleEn: created.prefixFemaleEn,
      },
    });

    return { success: true, item: created, created: true };
  } catch (err: unknown) {
    console.error('[createOccupationAction] Failed to create occupation:', err);
    return {
      success: false,
      code: 'UNEXPECTED',
      error: err instanceof Error ? err.message : copy.createError,
    };
  }
}

/**
 * Server Action (mutation only): Updates canonical honorific prefixes for an occupation.
 * Restricted strictly to authenticated staff actors.
 */
export async function updateOccupationPrefixesAction(
  rawInput: UpdateOccupationPrefixesInput,
  locale: 'ar' | 'en' = 'ar',
  deps?: CreateOccupationActionDeps
): Promise<OccupationActionResult> {
  const copy = getFormFieldsCopy(locale).occupation;

  try {
    const actor = deps?.getActor
      ? await deps.getActor()
      : await resolveOccupationActor().then((res) => (res.ok ? res.actor : null));

    if (!actor || actor.kind !== 'staff') {
      return {
        success: false,
        code: 'UNAUTHORIZED',
        error: copy.validation.unauthorized,
      };
    }

    const parsed = updateOccupationPrefixesInputSchema().safeParse(rawInput);
    if (!parsed.success) {
      return {
        success: false,
        code: 'VALIDATION',
        error: formatZodError(parsed.error, copy.createError),
        fieldErrors: extractZodFieldErrors(parsed.error),
      };
    }

    const tenantId = deps?.getTenantId ? deps.getTenantId() : getRequiredDefaultTenantId();
    const repo = deps?.repo ?? occupationRepository;

    const updated = await repo.updatePrefixes({
      tenantId,
      id: parsed.data.id,
      prefixMaleAr: parsed.data.prefixMaleAr ?? null,
      prefixFemaleAr: parsed.data.prefixFemaleAr ?? null,
      prefixMaleEn: parsed.data.prefixMaleEn ?? null,
      prefixFemaleEn: parsed.data.prefixFemaleEn ?? null,
    });

    if (!updated) {
      return {
        success: false,
        code: 'VALIDATION',
        error: locale === 'en' ? 'Occupation not found.' : 'المهنة غير موجودة.',
      };
    }

    const writeAudit = deps?.audit ?? logAudit;
    await writeAudit({
      actor: actor.email || actor.userId || 'unknown',
      actorRole: actor.role,
      action: OCCUPATION_CONFIG.audit.updatePrefixesAction,
      targetType: OCCUPATION_CONFIG.audit.targetType,
      targetId: updated.id,
      metadata: {
        tenantId,
        prefixMaleAr: updated.prefixMaleAr,
        prefixFemaleAr: updated.prefixFemaleAr,
        prefixMaleEn: updated.prefixMaleEn,
        prefixFemaleEn: updated.prefixFemaleEn,
      },
    });

    return { success: true, item: updated, created: false };
  } catch (err: unknown) {
    console.error('[updateOccupationPrefixesAction] Failed to update prefixes:', err);
    return {
      success: false,
      code: 'UNEXPECTED',
      error: err instanceof Error ? err.message : copy.createError,
    };
  }
}
