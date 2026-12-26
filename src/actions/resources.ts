'use server';

import { revalidatePath } from 'next/cache';
import { ZodError, z } from 'zod';
import { getRequiredDefaultTenantId } from '@/config/communications';
import { PATIENT_PROFILE_CONFIG } from '@/config/patient-profile';
import { RESOURCE_CONFIG } from '@/config/resources';
import { logAudit } from '@/lib/audit/logger';
import { requireStaff } from '@/lib/auth/guards';
import { ensureResourceProvidersBootstrapped } from '@/lib/bootstrap/register-resource-providers';
import { formatZodError } from '@/lib/validation/zod-error';
import { requirePermission } from '@/modules/auth/application/permission-engine';
import { resourceAdminService } from '@/modules/resources/application/resource-admin.service';
import { resourceCatalogService } from '@/modules/resources/application/resource-catalog.service';
import {
  ResourceConflictError,
  ResourceInUseError,
} from '@/modules/resources/domain/resource.errors';
import { resourceEntitlementRepo } from '@/modules/resources/infrastructure/repos/resource-entitlement.repo';
import type {
  MessageTemplateDTO,
  RegisteredAssetDTO,
  ResourceCategoryDTO,
} from '@/modules/resources/domain/resource.types';

export type ResourceActionResult<T> =
  | { readonly ok: true; readonly data: T }
  | {
      readonly ok: false;
      readonly error: string;
      readonly code?: 'VALIDATION' | 'CONFLICT' | 'IN_USE' | 'ERROR';
      readonly workflowNames?: readonly string[];
    };

function mapResourceActionError(err: unknown): ResourceActionResult<never> {
  if (err instanceof ZodError) {
    return { ok: false, error: formatZodError(err), code: 'VALIDATION' };
  }
  if (err instanceof ResourceConflictError) {
    return { ok: false, error: err.message, code: 'CONFLICT' };
  }
  if (err instanceof ResourceInUseError) {
    return {
      ok: false,
      error: err.message,
      code: 'IN_USE',
      workflowNames: err.workflowNames,
    };
  }
  return {
    ok: false,
    error: err instanceof Error ? err.message : 'Unexpected resource error',
    code: 'ERROR',
  };
}

function revalidateResourcePaths(): void {
  revalidatePath(RESOURCE_CONFIG.routes.library);
  revalidatePath(RESOURCE_CONFIG.routes.categories);
  revalidatePath(RESOURCE_CONFIG.routes.templates);
}

export async function saveResourceCategoryAction(
  rawInput: unknown
): Promise<ResourceActionResult<ResourceCategoryDTO>> {
  try {
    const staff = await requireStaff();
    await requirePermission('catalog:resources:manage');
    const tenantId = getRequiredDefaultTenantId();
    const data = await resourceAdminService.saveCategory(
      tenantId,
      rawInput,
      staff.email || staff.userId
    );
    revalidateResourcePaths();
    return { ok: true, data };
  } catch (err) {
    return mapResourceActionError(err);
  }
}

export async function toggleResourceCategoryAction(
  categoryId: string,
  isActive: boolean
): Promise<ResourceActionResult<ResourceCategoryDTO>> {
  try {
    await requireStaff();
    await requirePermission('catalog:resources:manage');
    const tenantId = getRequiredDefaultTenantId();
    const data = await resourceAdminService.toggleCategory(tenantId, categoryId, isActive);
    revalidateResourcePaths();
    return { ok: true, data };
  } catch (err) {
    return mapResourceActionError(err);
  }
}

export async function saveRegisteredAssetAction(
  rawInput: unknown
): Promise<ResourceActionResult<RegisteredAssetDTO>> {
  try {
    const staff = await requireStaff();
    await requirePermission('catalog:resources:manage');
    const tenantId = getRequiredDefaultTenantId();
    const data = await resourceAdminService.saveAsset(
      tenantId,
      rawInput,
      staff.email || staff.userId
    );
    revalidateResourcePaths();
    return { ok: true, data };
  } catch (err) {
    return mapResourceActionError(err);
  }
}

export async function archiveRegisteredAssetAction(
  assetId: string,
  options?: { readonly force?: boolean }
): Promise<ResourceActionResult<RegisteredAssetDTO>> {
  try {
    const staff = await requireStaff();
    await requirePermission('catalog:resources:manage');
    const tenantId = getRequiredDefaultTenantId();
    const data = await resourceAdminService.archiveAsset(
      tenantId,
      assetId,
      staff.email || staff.userId,
      options
    );
    revalidateResourcePaths();
    return { ok: true, data };
  } catch (err) {
    return mapResourceActionError(err);
  }
}

export async function saveMessageTemplateAction(
  rawInput: unknown
): Promise<ResourceActionResult<MessageTemplateDTO>> {
  try {
    const staff = await requireStaff();
    await requirePermission('catalog:resources:manage');
    const tenantId = getRequiredDefaultTenantId();
    const data = await resourceAdminService.saveTemplate(
      tenantId,
      rawInput,
      staff.email || staff.userId
    );
    revalidateResourcePaths();
    return { ok: true, data };
  } catch (err) {
    return mapResourceActionError(err);
  }
}

export async function archiveMessageTemplateAction(
  templateId: string,
  options?: { readonly force?: boolean }
): Promise<ResourceActionResult<MessageTemplateDTO>> {
  try {
    const staff = await requireStaff();
    await requirePermission('catalog:resources:manage');
    const tenantId = getRequiredDefaultTenantId();
    const data = await resourceAdminService.archiveTemplate(
      tenantId,
      templateId,
      staff.email || staff.userId,
      options
    );
    revalidateResourcePaths();
    return { ok: true, data };
  } catch (err) {
    return mapResourceActionError(err);
  }
}

const GrantPatientResourceInputSchema = z.object({
  patientId: z.string().trim().min(1),
  customerId: z.string().trim().min(1),
  providerKey: z.enum(['registered_asset', 'digital_product']),
  resourceId: z.string().trim().min(1).max(128),
  allowDownload: z.boolean().default(true),
  validUntil: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Valid until must use YYYY-MM-DD')
    .nullable()
    .optional(),
});

const RevokePatientResourceInputSchema = z.object({
  patientId: z.string().trim().min(1),
  customerId: z.string().trim().min(1),
  resourceId: z.string().trim().min(1).max(128),
});

export async function grantPatientResourceEntitlementAction(
  rawInput: unknown
): Promise<
  ResourceActionResult<{
    readonly granted: boolean;
    readonly alreadyGranted: boolean;
    readonly resourceId: string;
  }>
> {
  try {
    const staff = await requireStaff();
    await requirePermission('catalog:resources:manage');
    const input = GrantPatientResourceInputSchema.parse(rawInput);
    const tenantId = getRequiredDefaultTenantId();
    ensureResourceProvidersBootstrapped();

    const data = await resourceCatalogService.grantResourceEntitlement(
      { providerKey: input.providerKey, resourceId: input.resourceId },
      {
        tenantId,
        customerId: input.customerId,
        patientId: input.patientId,
        allowDownload: input.allowDownload,
        validUntil: input.validUntil ?? null,
        grantedBy: staff.email || staff.userId,
        sourceModule: 'manual',
      }
    );

    await logAudit({
      actor: staff.email,
      actorRole: staff.staffRole,
      action: 'resource.entitlement.grant',
      targetType: 'Customer',
      targetId: input.customerId,
      metadata: {
        patientId: input.patientId,
        providerKey: input.providerKey,
        resourceId: data.resourceId,
        allowDownload: input.allowDownload,
        validUntil: input.validUntil ?? null,
        alreadyGranted: data.alreadyGranted,
      },
    });

    revalidatePath(PATIENT_PROFILE_CONFIG.routes.profile(input.patientId));
    return { ok: true, data };
  } catch (err) {
    return mapResourceActionError(err);
  }
}

export async function revokePatientResourceEntitlementAction(
  rawInput: unknown
): Promise<ResourceActionResult<{ readonly revoked: boolean }>> {
  try {
    const staff = await requireStaff();
    await requirePermission('catalog:resources:manage');
    const input = RevokePatientResourceInputSchema.parse(rawInput);
    const tenantId = getRequiredDefaultTenantId();

    const revoked = await resourceEntitlementRepo.revoke(
      tenantId,
      input.customerId,
      input.resourceId,
      staff.email || staff.userId
    );

    await logAudit({
      actor: staff.email,
      actorRole: staff.staffRole,
      action: 'resource.entitlement.revoke',
      targetType: 'Customer',
      targetId: input.customerId,
      metadata: {
        patientId: input.patientId,
        resourceId: input.resourceId,
        revoked,
      },
    });

    revalidatePath(PATIENT_PROFILE_CONFIG.routes.profile(input.patientId));
    return { ok: true, data: { revoked } };
  } catch (err) {
    return mapResourceActionError(err);
  }
}
