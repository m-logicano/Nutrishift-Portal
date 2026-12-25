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
  type CreateOccupationInput,
  type OccupationActionResult,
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
