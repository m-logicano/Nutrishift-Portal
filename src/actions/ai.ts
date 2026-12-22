'use server';

import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import { AI_CONFIG } from '@/config/ai';
import { logAudit } from '@/lib/audit/logger';
import { formatZodError } from '@/lib/validation/zod-error';
import {
  hasPermission,
  requirePermission,
  UnauthorizedError,
} from '@/modules/auth/application/permission-engine';
import type { EffectivePermissionContext } from '@/modules/auth/domain/permissions.types';
import { resolveAuthorizedTenantId } from '@/modules/tenants/application/resolve-authorized-tenant';
import { aiProviderAdminService } from '@/modules/ai/application/ai-provider-admin.service';
import type {
  AIAccountAssignmentDTO,
  AIAccountDTO,
  AIUserAccountAccessDTO,
  SaveAIAccountInput,
  UpdateAIAccountInput,
  UpsertTenantAssignmentInput,
  UpsertUserAccountAccessInput,
} from '@/modules/ai/domain/ai-account.types';
import type { AIHealthCheckResult } from '@/modules/ai/domain/ai-execution.types';
import type {
  AIRoutingProfileDTO,
  UpsertAIRoutingProfileInput,
} from '@/modules/ai/domain/ai-profile.types';
import type {
  AIModelCatalogEntry,
  AIProviderBlueprint,
  UpsertAIProviderInput,
} from '@/modules/ai/domain/ai-provider.types';

export interface AIActionResult<T = void> {
  readonly success: boolean;
  readonly data?: T;
  readonly error?: string;
}

function rethrowNextControlFlow(error: unknown): void {
  if (
    typeof error === 'object' &&
    error !== null &&
    'digest' in error &&
    typeof (error as { digest?: unknown }).digest === 'string' &&
    ((error as { digest: string }).digest.startsWith('NEXT_REDIRECT') ||
      (error as { digest: string }).digest.startsWith('NEXT_NOT_FOUND'))
  ) {
    throw error;
  }
}

function revalidateAiRoutes(): void {
  revalidatePath(AI_CONFIG.routes.root);
  revalidatePath(AI_CONFIG.routes.providers);
  revalidatePath(AI_CONFIG.routes.accounts);
  revalidatePath(AI_CONFIG.routes.profiles);
  revalidatePath(AI_CONFIG.routes.usage);
}

function failAction<T>(error: unknown, fallback: string): AIActionResult<T> {
  rethrowNextControlFlow(error);
  return { success: false, error: formatZodError(error, fallback) };
}

function assertAccountWriteAccess(
  ctx: EffectivePermissionContext,
  account: AIAccountDTO,
  authorizedTenantId: string
): void {
  const canManageShared = hasPermission(ctx, 'admin:ai:manage_shared_vault');
  if (
    account.ownershipScope === 'shared_assigned' ||
    account.ownershipScope === 'platform_global'
  ) {
    if (!canManageShared) {
      throw new UnauthorizedError('admin:ai:manage_shared_vault');
    }
    return;
  }
  if (!canManageShared && account.ownerTenantId !== authorizedTenantId) {
    throw new UnauthorizedError('admin:ai:manage_accounts', 'Cannot modify another tenant AI account.');
  }
}

function normalizeCreateAccountScope(
  ctx: EffectivePermissionContext,
  input: SaveAIAccountInput,
  authorizedTenantId: string
): SaveAIAccountInput {
  const canManageShared = hasPermission(ctx, 'admin:ai:manage_shared_vault');
  if (input.ownershipScope === 'shared_assigned' || input.ownershipScope === 'platform_global') {
    if (!canManageShared) throw new UnauthorizedError('admin:ai:manage_shared_vault');
    return { ...input, ownerTenantId: null, branchId: null, ownerUserId: null };
  }
  const targetTenant = canManageShared
    ? (input.ownerTenantId?.trim() || authorizedTenantId)
    : authorizedTenantId;
  if (!canManageShared && input.ownerTenantId && input.ownerTenantId !== authorizedTenantId) {
    throw new UnauthorizedError('admin:ai:manage_shared_vault', 'Cannot create account for another tenant.');
  }
  return { ...input, ownerTenantId: targetTenant };
}

export async function saveAIProviderBlueprintAction(
  input: UpsertAIProviderInput
): Promise<AIActionResult<AIProviderBlueprint>> {
  try {
    const ctx = await requirePermission('admin:ai:manage_providers');
    const saved = await aiProviderAdminService.saveProviderBlueprint(input);
    await logAudit({
      actor: ctx.userId,
      actorRole: ctx.roleId,
      action: 'ai.provider.save',
      targetType: 'AIProvider',
      targetId: saved.id,
      metadata: { providerKey: saved.providerKey, protocolFamily: saved.protocolFamily },
    });
    revalidateAiRoutes();
    return { success: true, data: saved };
  } catch (error) {
    return failAction(error, 'Failed to save AI provider blueprint.');
  }
}

export async function toggleAIProviderStatusAction(
  providerId: string,
  isActive: boolean
): Promise<AIActionResult> {
  try {
    const ctx = await requirePermission('admin:ai:manage_providers');
    await aiProviderAdminService.toggleProviderStatus(providerId, isActive);
    await logAudit({
      actor: ctx.userId,
      actorRole: ctx.roleId,
      action: 'ai.provider.toggle',
      targetType: 'AIProvider',
      targetId: providerId,
      metadata: { isActive },
    });
    revalidateAiRoutes();
    return { success: true };
  } catch (error) {
    return failAction(error, 'Failed to update AI provider status.');
  }
}

export async function deleteCustomAIProviderAction(
  providerId: string
): Promise<AIActionResult> {
  try {
    const ctx = await requirePermission('admin:ai:manage_providers');
    await aiProviderAdminService.deleteCustomProvider(providerId);
    await logAudit({
      actor: ctx.userId,
      actorRole: ctx.roleId,
      action: 'ai.provider.delete',
      targetType: 'AIProvider',
      targetId: providerId,
    });
    revalidateAiRoutes();
    return { success: true };
  } catch (error) {
    return failAction(error, 'Failed to delete custom AI provider.');
  }
}

export async function testAIProviderMappingAction(params: {
  readonly blueprint: UpsertAIProviderInput;
  readonly testCredentials: Readonly<Record<string, unknown>>;
}): Promise<AIActionResult<AIHealthCheckResult>> {
  try {
    await requirePermission('admin:ai:manage_providers');
    const result = await aiProviderAdminService.testProviderMapping(params);
    return { success: true, data: result };
  } catch (error) {
    return failAction(error, 'Failed to test provider mapping.');
  }
}

export async function syncAIProviderModelsAction(
  accountId: string
): Promise<AIActionResult<readonly AIModelCatalogEntry[]>> {
  try {
    const ctx = await requirePermission('admin:ai:manage_providers');
    const models = await aiProviderAdminService.syncProviderModels(accountId);
    await logAudit({
      actor: ctx.userId,
      actorRole: ctx.roleId,
      action: 'ai.provider.sync_models',
      targetType: 'AIAccount',
      targetId: accountId,
      metadata: { discoveredCount: models.length },
    });
    revalidateAiRoutes();
    return { success: true, data: models };
  } catch (error) {
    return failAction(error, 'Failed to sync provider models.');
  }
}

export async function saveAIAccountAction(
  input: SaveAIAccountInput
): Promise<AIActionResult<AIAccountDTO>> {
  try {
    const ctx = await requirePermission('admin:ai:manage_accounts');
    const { tenantId } = await resolveAuthorizedTenantId(await headers());
    const scoped = normalizeCreateAccountScope(ctx, input, tenantId);
    const created = await aiProviderAdminService.createAccount(scoped, ctx.userId);
    await logAudit({
      actor: ctx.userId,
      actorRole: ctx.roleId,
      action: 'ai.account.create',
      targetType: 'AIAccount',
      targetId: created.id,
      metadata: {
        providerId: created.providerId,
        ownershipScope: created.ownershipScope,
        ownerTenantId: created.ownerTenantId,
      },
    });
    revalidateAiRoutes();
    return { success: true, data: created };
  } catch (error) {
    return failAction(error, 'Failed to save AI provider account.');
  }
}

export async function updateAIAccountAction(
  input: UpdateAIAccountInput
): Promise<AIActionResult<AIAccountDTO>> {
  try {
    const ctx = await requirePermission('admin:ai:manage_accounts');
    const { tenantId } = await resolveAuthorizedTenantId(await headers());
    const existing = await aiProviderAdminService.getAccountOrThrow(input.accountId);
    assertAccountWriteAccess(ctx, existing, tenantId);

    const updated = await aiProviderAdminService.updateAccount(input);
    await logAudit({
      actor: ctx.userId,
      actorRole: ctx.roleId,
      action: 'ai.account.update',
      targetType: 'AIAccount',
      targetId: updated.id,
      metadata: {
        accountName: updated.accountName,
        rotatedKeys: Object.keys(input.credentialsPatch ?? {}).length,
      },
    });
    revalidateAiRoutes();
    return { success: true, data: updated };
  } catch (error) {
    return failAction(error, 'Failed to update AI provider account.');
  }
}

export async function deleteAIAccountAction(accountId: string): Promise<AIActionResult> {
  try {
    const ctx = await requirePermission('admin:ai:manage_accounts');
    const { tenantId } = await resolveAuthorizedTenantId(await headers());
    const existing = await aiProviderAdminService.getAccountOrThrow(accountId);
    assertAccountWriteAccess(ctx, existing, tenantId);

    await aiProviderAdminService.deleteAccount(accountId);
    await logAudit({
      actor: ctx.userId,
      actorRole: ctx.roleId,
      action: 'ai.account.delete',
      targetType: 'AIAccount',
      targetId: accountId,
    });
    revalidateAiRoutes();
    return { success: true };
  } catch (error) {
    return failAction(error, 'Failed to delete AI provider account.');
  }
}

export async function testAIAccountHealthAction(
  accountId: string
): Promise<AIActionResult<AIHealthCheckResult>> {
  try {
    const ctx = await requirePermission('admin:ai:manage_accounts');
    const { tenantId } = await resolveAuthorizedTenantId(await headers());
    const existing = await aiProviderAdminService.getAccountOrThrow(accountId);
    assertAccountWriteAccess(ctx, existing, tenantId);

    const result = await aiProviderAdminService.testAccountConnection(accountId, tenantId);
    revalidateAiRoutes();
    return { success: true, data: result };
  } catch (error) {
    return failAction(error, 'Failed to test AI account connection.');
  }
}

export async function upsertAIAccountTenantAssignmentAction(
  input: UpsertTenantAssignmentInput
): Promise<AIActionResult<AIAccountAssignmentDTO>> {
  try {
    const ctx = await requirePermission('admin:ai:manage_shared_vault');
    const saved = await aiProviderAdminService.assignAccountToTenant(input, ctx.userId);
    await logAudit({
      actor: ctx.userId,
      actorRole: ctx.roleId,
      action: 'ai.account.assign_tenant',
      targetType: 'AIAccount',
      targetId: saved.accountId,
      metadata: { tenantId: saved.tenantId, priority: saved.priority, isEnabled: saved.isEnabled },
    });
    revalidateAiRoutes();
    return { success: true, data: saved };
  } catch (error) {
    return failAction(error, 'Failed to assign AI account to tenant.');
  }
}

export async function deleteAIAccountTenantAssignmentAction(
  accountId: string,
  tenantId: string
): Promise<AIActionResult> {
  try {
    const ctx = await requirePermission('admin:ai:manage_shared_vault');
    await aiProviderAdminService.revokeTenantAssignment(accountId, tenantId);
    await logAudit({
      actor: ctx.userId,
      actorRole: ctx.roleId,
      action: 'ai.account.revoke_tenant',
      targetType: 'AIAccount',
      targetId: accountId,
      metadata: { tenantId },
    });
    revalidateAiRoutes();
    return { success: true };
  } catch (error) {
    return failAction(error, 'Failed to revoke tenant assignment.');
  }
}

export async function grantAIUserAccountAccessAction(
  input: UpsertUserAccountAccessInput
): Promise<AIActionResult<AIUserAccountAccessDTO>> {
  try {
    const ctx = await requirePermission('admin:ai:manage_accounts');
    const { tenantId: authorizedTenantId } = await resolveAuthorizedTenantId(await headers());
    const canManageShared = hasPermission(ctx, 'admin:ai:manage_shared_vault');
    const targetTenantId = canManageShared ? input.tenantId : authorizedTenantId;

    const existing = await aiProviderAdminService.getAccountOrThrow(input.accountId);
    assertAccountWriteAccess(ctx, existing, authorizedTenantId);

    const saved = await aiProviderAdminService.grantUserAccountAccess(
      { ...input, tenantId: targetTenantId },
      ctx.userId
    );
    await logAudit({
      actor: ctx.userId,
      actorRole: ctx.roleId,
      action: 'ai.account.grant_user',
      targetType: 'AIAccount',
      targetId: saved.accountId,
      metadata: { tenantId: saved.tenantId, userId: saved.userId },
    });
    revalidateAiRoutes();
    return { success: true, data: saved };
  } catch (error) {
    return failAction(error, 'Failed to save user AI account access.');
  }
}

export async function revokeAIUserAccountAccessAction(
  accountId: string,
  tenantId: string,
  userId: string
): Promise<AIActionResult> {
  try {
    const ctx = await requirePermission('admin:ai:manage_accounts');
    const { tenantId: authorizedTenantId } = await resolveAuthorizedTenantId(await headers());
    const canManageShared = hasPermission(ctx, 'admin:ai:manage_shared_vault');
    const targetTenantId = canManageShared ? tenantId : authorizedTenantId;

    const existing = await aiProviderAdminService.getAccountOrThrow(accountId);
    assertAccountWriteAccess(ctx, existing, authorizedTenantId);

    await aiProviderAdminService.revokeUserAccountAccess(accountId, targetTenantId, userId);
    await logAudit({
      actor: ctx.userId,
      actorRole: ctx.roleId,
      action: 'ai.account.revoke_user',
      targetType: 'AIAccount',
      targetId: accountId,
      metadata: { tenantId: targetTenantId, userId },
    });
    revalidateAiRoutes();
    return { success: true };
  } catch (error) {
    return failAction(error, 'Failed to revoke user AI account access.');
  }
}

export async function saveAIRoutingProfileAction(
  input: UpsertAIRoutingProfileInput
): Promise<AIActionResult<AIRoutingProfileDTO>> {
  try {
    const ctx = await requirePermission('admin:ai:manage_profiles');
    const { tenantId: authorizedTenantId } = await resolveAuthorizedTenantId(await headers());
    const canManageShared = hasPermission(ctx, 'admin:ai:manage_shared_vault');

    let targetTenantId: string | null = input.tenantId ?? null;
    if (targetTenantId === null) {
      if (!canManageShared) {
        throw new UnauthorizedError(
          'admin:ai:manage_shared_vault',
          'Platform default routing profiles require Super Admin privileges.'
        );
      }
    } else if (!canManageShared && targetTenantId !== authorizedTenantId) {
      targetTenantId = authorizedTenantId;
    }

    const saved = await aiProviderAdminService.saveRoutingProfile({
      ...input,
      tenantId: targetTenantId,
    });
    await logAudit({
      actor: ctx.userId,
      actorRole: ctx.roleId,
      action: 'ai.profile.save',
      targetType: 'AIRoutingProfile',
      targetId: saved.id,
      metadata: { profileKey: saved.profileKey, tenantId: saved.tenantId, routesCount: saved.routes.length },
    });
    revalidateAiRoutes();
    return { success: true, data: saved };
  } catch (error) {
    return failAction(error, 'Failed to save AI routing profile.');
  }
}

export async function deleteAIRoutingProfileAction(profileId: string): Promise<AIActionResult> {
  try {
    const ctx = await requirePermission('admin:ai:manage_profiles');
    const { tenantId: authorizedTenantId } = await resolveAuthorizedTenantId(await headers());
    const canManageShared = hasPermission(ctx, 'admin:ai:manage_shared_vault');

    const existing = await aiProviderAdminService.findRoutingProfileById(profileId);
    if (!existing) {
      return { success: false, error: 'AI routing profile not found.' };
    }
    if (existing.tenantId === null && !canManageShared) {
      throw new UnauthorizedError('admin:ai:manage_shared_vault');
    }
    if (existing.tenantId !== null && !canManageShared && existing.tenantId !== authorizedTenantId) {
      throw new UnauthorizedError('admin:ai:manage_profiles', 'Cannot delete another tenant routing profile.');
    }

    await aiProviderAdminService.deleteRoutingProfile(profileId);
    await logAudit({
      actor: ctx.userId,
      actorRole: ctx.roleId,
      action: 'ai.profile.delete',
      targetType: 'AIRoutingProfile',
      targetId: profileId,
      metadata: { profileKey: existing.profileKey },
    });
    revalidateAiRoutes();
    return { success: true };
  } catch (error) {
    return failAction(error, 'Failed to delete AI routing profile.');
  }
}
