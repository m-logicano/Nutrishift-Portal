'use server';

import { revalidatePath } from 'next/cache';
import { ZodError } from 'zod';
import { getRequiredDefaultTenantId } from '@/config/communications';
import { RESOURCE_CONFIG } from '@/config/resources';
import { requireStaff } from '@/lib/auth/guards';
import { formatZodError } from '@/lib/validation/zod-error';
import { requirePermission } from '@/modules/auth/application/permission-engine';
import { resourceAdminService } from '@/modules/resources/application/resource-admin.service';
import {
  ResourceConflictError,
  ResourceInUseError,
} from '@/modules/resources/domain/resource.errors';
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
