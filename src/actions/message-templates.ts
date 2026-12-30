'use server';

import { revalidatePath } from 'next/cache';
import { ZodError, z } from 'zod';
import { getRequiredDefaultTenantId } from '@/config/communications';
import { MESSAGE_TEMPLATES_CONFIG } from '@/config/message-templates';
import { logAudit } from '@/lib/audit/logger';
import { requireStaff } from '@/lib/auth/guards';
import { ensureTemplateUsageProvidersBootstrapped } from '@/lib/bootstrap/register-template-usage-providers';
import { formatZodError } from '@/lib/validation/zod-error';
import { requirePermission } from '@/modules/auth/application/permission-engine';
import { messageTemplateAdminService } from '@/modules/communications/application/templates/message-template-admin.service';
import {
  SystemTemplateProtectedError,
  TemplateConflictError,
  TemplateInUseError,
  TemplateNotFoundError,
  TemplateValidationError,
  type MessageTemplateDTO,
  type TemplateValidationIssue,
} from '@/modules/communications/domain/templates/message-template.types';

export type TemplateActionResult<T> =
  | { readonly ok: true; readonly data: T }
  | {
      readonly ok: false;
      readonly error: string;
      readonly code?: 'VALIDATION' | 'CONFLICT' | 'PROTECTED' | 'IN_USE' | 'NOT_FOUND' | 'ERROR';
      readonly issues?: readonly TemplateValidationIssue[];
      readonly references?: readonly string[];
    };

function mapError(err: unknown): TemplateActionResult<never> {
  if (err instanceof ZodError) {
    return { ok: false, error: formatZodError(err), code: 'VALIDATION' };
  }
  if (err instanceof TemplateValidationError) {
    return { ok: false, error: err.message, code: 'VALIDATION', issues: err.issues };
  }
  if (err instanceof TemplateConflictError) {
    return { ok: false, error: err.message, code: 'CONFLICT' };
  }
  if (err instanceof SystemTemplateProtectedError) {
    return { ok: false, error: err.message, code: 'PROTECTED' };
  }
  if (err instanceof TemplateInUseError) {
    return { ok: false, error: err.message, code: 'IN_USE', references: err.references };
  }
  if (err instanceof TemplateNotFoundError) {
    return { ok: false, error: err.message, code: 'NOT_FOUND' };
  }
  return {
    ok: false,
    error: err instanceof Error ? err.message : 'Unexpected message template error',
    code: 'ERROR',
  };
}

function revalidateTemplateRoutes(templateId?: string): void {
  revalidatePath(MESSAGE_TEMPLATES_CONFIG.routes.catalog);
  if (templateId) {
    revalidatePath(MESSAGE_TEMPLATES_CONFIG.routes.detail(templateId));
  }
}

export async function saveMessageTemplateAction(
  rawInput: unknown
): Promise<TemplateActionResult<MessageTemplateDTO>> {
  try {
    const staff = await requireStaff();
    await requirePermission('admin:communications:templates_manage');
    const tenantId = getRequiredDefaultTenantId();
    const saved = await messageTemplateAdminService.saveTemplate(tenantId, rawInput, {
      actorId: staff.email || staff.userId,
      actorRole: staff.staffRole,
    });

    await logAudit({
      actor: staff.email,
      actorRole: staff.staffRole,
      action: 'SAVE_MESSAGE_TEMPLATE',
      targetId: saved.id,
      targetType: 'communication_message_templates',
      metadata: {
        slug: saved.slug,
        templateKey: saved.templateKey ?? null,
        version: saved.version,
        isSystem: saved.isSystem,
      },
    });

    revalidateTemplateRoutes(saved.id);
    return { ok: true, data: saved };
  } catch (err) {
    return mapError(err);
  }
}

const RestoreRevisionSchema = z.object({
  templateId: z.string().trim().min(1).max(64),
  targetVersion: z.number().int().min(1),
  changeReason: z.string().trim().max(500).nullable().optional(),
});

export async function restoreMessageTemplateRevisionAction(
  rawInput: unknown
): Promise<TemplateActionResult<MessageTemplateDTO>> {
  try {
    const staff = await requireStaff();
    await requirePermission('admin:communications:templates_manage');
    const input = RestoreRevisionSchema.parse(rawInput);
    const tenantId = getRequiredDefaultTenantId();
    const restored = await messageTemplateAdminService.restoreRevision(
      tenantId,
      input.templateId,
      input.targetVersion,
      { actorId: staff.email || staff.userId, actorRole: staff.staffRole },
      input.changeReason
    );

    await logAudit({
      actor: staff.email,
      actorRole: staff.staffRole,
      action: 'RESTORE_MESSAGE_TEMPLATE_REVISION',
      targetId: restored.id,
      targetType: 'communication_message_templates',
      metadata: { targetVersion: input.targetVersion, newVersion: restored.version },
    });

    revalidateTemplateRoutes(restored.id);
    return { ok: true, data: restored };
  } catch (err) {
    return mapError(err);
  }
}

export async function resetSystemTemplateAction(
  templateId: string
): Promise<TemplateActionResult<MessageTemplateDTO>> {
  try {
    const staff = await requireStaff();
    await requirePermission('admin:communications:templates_manage');
    const tenantId = getRequiredDefaultTenantId();
    const reset = await messageTemplateAdminService.resetSystemTemplateToDefault(
      tenantId,
      templateId,
      { actorId: staff.email || staff.userId, actorRole: staff.staffRole }
    );

    await logAudit({
      actor: staff.email,
      actorRole: staff.staffRole,
      action: 'RESET_SYSTEM_MESSAGE_TEMPLATE',
      targetId: reset.id,
      targetType: 'communication_message_templates',
      metadata: { templateKey: reset.templateKey ?? null, newVersion: reset.version },
    });

    revalidateTemplateRoutes(reset.id);
    return { ok: true, data: reset };
  } catch (err) {
    return mapError(err);
  }
}

export async function archiveMessageTemplateAction(
  templateId: string,
  options?: { readonly force?: boolean }
): Promise<TemplateActionResult<MessageTemplateDTO>> {
  try {
    ensureTemplateUsageProvidersBootstrapped();
    const staff = await requireStaff();
    await requirePermission('admin:communications:templates_manage');
    const tenantId = getRequiredDefaultTenantId();
    const archived = await messageTemplateAdminService.archiveCustomTemplate(
      tenantId,
      templateId,
      { actorId: staff.email || staff.userId, actorRole: staff.staffRole },
      options
    );

    await logAudit({
      actor: staff.email,
      actorRole: staff.staffRole,
      action: 'ARCHIVE_MESSAGE_TEMPLATE',
      targetId: archived.id,
      targetType: 'communication_message_templates',
      metadata: { slug: archived.slug },
    });

    revalidateTemplateRoutes(archived.id);
    return { ok: true, data: archived };
  } catch (err) {
    return mapError(err);
  }
}

const DuplicateTemplateSchema = z.object({
  sourceTemplateId: z.string().trim().min(1).max(64),
  newSlug: z
    .string()
    .trim()
    .min(1)
    .max(96)
    .regex(/^[a-z0-9-]+$/, 'Slug must contain lowercase letters, numbers, or hyphens only'),
});

export async function duplicateMessageTemplateAction(
  rawInput: unknown
): Promise<TemplateActionResult<MessageTemplateDTO>> {
  try {
    const staff = await requireStaff();
    await requirePermission('admin:communications:templates_manage');
    const input = DuplicateTemplateSchema.parse(rawInput);
    const tenantId = getRequiredDefaultTenantId();
    const copy = await messageTemplateAdminService.duplicateTemplate(
      tenantId,
      input.sourceTemplateId,
      input.newSlug,
      { actorId: staff.email || staff.userId, actorRole: staff.staffRole }
    );

    await logAudit({
      actor: staff.email,
      actorRole: staff.staffRole,
      action: 'DUPLICATE_MESSAGE_TEMPLATE',
      targetId: copy.id,
      targetType: 'communication_message_templates',
      metadata: { sourceTemplateId: input.sourceTemplateId, slug: copy.slug },
    });

    revalidateTemplateRoutes(copy.id);
    return { ok: true, data: copy };
  } catch (err) {
    return mapError(err);
  }
}
