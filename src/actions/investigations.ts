'use server';

import { revalidatePath, revalidateTag } from 'next/cache';
import { auth } from '@/auth';
import { getRequiredDefaultTenantId } from '@/config/communications';
import { INVESTIGATIONS_CONFIG } from '@/config/investigations';
import type { PermissionKey } from '@/config/permissions';
import { getPatientProfile } from '@/lib/erpnext/services';
import { formatZodError } from '@/lib/validation/zod-error';
import { hasPermission, requirePermission } from '@/modules/auth/application/permission-engine';
import { catalogAdminService } from '@/modules/investigations/application/catalog-admin.service';
import { createInvestigationOrder } from '@/modules/investigations/application/create-order.use-case';
import { extractInvestigationResult } from '@/modules/investigations/application/extract-investigation.use-case';
import { ingestInvestigationDocuments } from '@/modules/investigations/application/ingest-documents.use-case';
import { linkAdHocResultToOrder } from '@/modules/investigations/application/link-adhoc-to-order.use-case';
import {
  retryInvestigationEhrSync,
  verifyOrAmendInvestigationResult,
} from '@/modules/investigations/application/verify-result.use-case';
import type {
  InvestigationAlias,
  InvestigationCatalogItem,
  InvestigationPanelTemplate,
  PromoteAliasInput,
  UpsertCatalogItemInput,
  UpsertPanelTemplateInput,
} from '@/modules/investigations/domain/catalog.types';
import { InvestigationDomainSchema } from '@/modules/investigations/domain/investigation.enums';
import type {
  CreateInvestigationOrderInput,
  InvestigationOrder,
  LinkAdHocResultToOrderInput,
} from '@/modules/investigations/domain/order.types';
import type { VerifyInvestigationResultInput } from '@/modules/investigations/domain/result.types';
import { investigationOrderRepository } from '@/modules/investigations/infrastructure/repositories/investigation-order.repo';
import {
  seedInvestigationsFromHms,
  type SeederSummary,
} from '@/modules/investigations/infrastructure/seeders/seed-investigations-from-hms';
import { scopedUploadTokenService } from '@/modules/upload-tokens/application/scoped-upload-token.service';

export interface InvestigationActionResponse<T> {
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

async function resolveActor(permission: PermissionKey): Promise<{
  userId: string;
  email: string;
  role: string;
  canManageGlobalPanels: boolean;
}> {
  const ctx = await requirePermission(permission);
  const session = await auth();
  const email = session?.user?.email || ctx.userId;
  return {
    userId: ctx.userId,
    email,
    role: ctx.roleId,
    canManageGlobalPanels: hasPermission(ctx, 'clinical:investigations:catalog_manage'),
  };
}

function revalidateCatalogPaths(): void {
  revalidateTag(INVESTIGATIONS_CONFIG.cacheTags.catalog, 'max');
  revalidatePath(INVESTIGATIONS_CONFIG.routes.catalog);
  revalidatePath(INVESTIGATIONS_CONFIG.routes.queue);
}

/** Creates or updates a catalog investigation test, analytes, unit conversions, and demographic ranges. */
export async function upsertCatalogItemAction(
  input: UpsertCatalogItemInput
): Promise<InvestigationActionResponse<InvestigationCatalogItem>> {
  try {
    const actor = await resolveActor('clinical:investigations:catalog_manage');
    const saved = await catalogAdminService.upsertCatalogItem(getRequiredDefaultTenantId(), input, actor);
    revalidateCatalogPaths();
    return { success: true, data: saved };
  } catch (error) {
    rethrowNextControlFlow(error);
    return { success: false, error: formatZodError(error) };
  }
}

/** Creates or updates a clinic-global or practitioner-personal investigation order panel. */
export async function upsertPanelTemplateAction(
  input: UpsertPanelTemplateInput
): Promise<InvestigationActionResponse<InvestigationPanelTemplate>> {
  try {
    const requiredPerm: PermissionKey =
      input.scope === 'practitioner_personal'
        ? 'clinical:investigations:order'
        : 'clinical:investigations:catalog_manage';
    const actor = await resolveActor(requiredPerm);
    const saved = await catalogAdminService.upsertPanelTemplate(
      getRequiredDefaultTenantId(),
      input,
      actor
    );
    revalidateCatalogPaths();
    return { success: true, data: saved };
  } catch (error) {
    rethrowNextControlFlow(error);
    return { success: false, error: formatZodError(error) };
  }
}

/** Promotes a multilingual lab/analyte phrase into a permanent DB alias in one click. */
export async function promoteAliasAction(
  input: PromoteAliasInput
): Promise<InvestigationActionResponse<InvestigationAlias>> {
  try {
    const actor = await resolveActor('clinical:investigations:verify');
    const saved = await catalogAdminService.promoteAlias(getRequiredDefaultTenantId(), input, actor);
    revalidateCatalogPaths();
    return { success: true, data: saved };
  } catch (error) {
    rethrowNextControlFlow(error);
    return { success: false, error: formatZodError(error) };
  }
}

/** Triggers idempotent synchronization of Marely HMS diagnostic templates and curated clinical metadata. */
export async function syncCatalogFromHmsAction(): Promise<InvestigationActionResponse<SeederSummary>> {
  try {
    await resolveActor('clinical:investigations:catalog_manage');
    const summary = await seedInvestigationsFromHms(getRequiredDefaultTenantId());
    revalidateCatalogPaths();
    return { success: true, data: summary };
  } catch (error) {
    rethrowNextControlFlow(error);
    return { success: false, error: formatZodError(error) };
  }
}

/** Creates a multi-domain external investigation order and optional zero-PII upload link. */
export async function createInvestigationOrderAction(
  input: CreateInvestigationOrderInput
): Promise<
  InvestigationActionResponse<{
    readonly order: InvestigationOrder;
    readonly uploadPortalUrl: string | null;
    readonly expiresAtIso: string | null;
  }>
> {
  try {
    const actor = await resolveActor('clinical:investigations:order');
    const tenantId = getRequiredDefaultTenantId();
    const created = await createInvestigationOrder(tenantId, input, actor);
    revalidateTag(INVESTIGATIONS_CONFIG.cacheTags.orders, 'max');
    revalidatePath(INVESTIGATIONS_CONFIG.routes.queue);
    revalidatePath(INVESTIGATIONS_CONFIG.routes.patientInvestigationsSection(created.order.patientId));
    return { success: true, data: created };
  } catch (error) {
    rethrowNextControlFlow(error);
    return { success: false, error: formatZodError(error) };
  }
}

/** Cancels an external investigation order using optimistic locking. */
export async function cancelInvestigationOrderAction(params: {
  orderId: string;
  expectedVersion: number;
}): Promise<InvestigationActionResponse<InvestigationOrder>> {
  try {
    await resolveActor('clinical:investigations:order');
    const updated = await investigationOrderRepository.transitionStatusWithOptimisticLock({
      tenantId: getRequiredDefaultTenantId(),
      orderId: params.orderId,
      expectedVersion: params.expectedVersion,
      nextStatus: 'cancelled',
    });
    revalidateTag(INVESTIGATIONS_CONFIG.cacheTags.orders, 'max');
    revalidatePath(INVESTIGATIONS_CONFIG.routes.orderDetail(updated.id));
    revalidatePath(INVESTIGATIONS_CONFIG.routes.queue);
    return { success: true, data: updated };
  } catch (error) {
    rethrowNextControlFlow(error);
    return { success: false, error: formatZodError(error) };
  }
}

/** Mints a fresh 72h zero-PII patient upload link for an existing order. */
export async function dispatchOrderUploadLinkAction(orderId: string): Promise<
  InvestigationActionResponse<{ uploadUrl: string; expiresAtIso: string }>
> {
  try {
    const actor = await resolveActor('clinical:investigations:order');
    const tenantId = getRequiredDefaultTenantId();
    const order = await investigationOrderRepository.findById(tenantId, orderId);
    if (!order) {
      return { success: false, error: 'Investigation order not found.' };
    }
    const patient = await getPatientProfile(order.patientId);
    const issued = await scopedUploadTokenService.issueToken({
      tenantId,
      patientId: order.patientId,
      patientFullName: patient?.patient_name ?? null,
      target: { targetType: 'investigation_order', targetId: order.id, orderNumber: order.orderNumber },
      requestedItemsSummary: order.items.map((i) => i.testNameEn),
      prepInstructionsSummary: order.prepSummaryAr
        ? order.prepSummaryAr.split(' | ')
        : order.prepSummaryEn?.split(' | ') ?? [],
      createdBy: actor.userId,
    });
    revalidatePath(INVESTIGATIONS_CONFIG.routes.orderDetail(order.id));
    return {
      success: true,
      data: { uploadUrl: issued.uploadUrl, expiresAtIso: issued.expiresAtIso },
    };
  } catch (error) {
    rethrowNextControlFlow(error);
    return { success: false, error: formatZodError(error) };
  }
}

/** Links an ad-hoc external result retroactively onto an open clinic order. */
export async function linkAdHocResultToOrderAction(input: LinkAdHocResultToOrderInput) {
  try {
    const actor = await resolveActor('clinical:investigations:verify');
    const linked = await linkAdHocResultToOrder(getRequiredDefaultTenantId(), input, actor);
    revalidateTag(INVESTIGATIONS_CONFIG.cacheTags.orders, 'max');
    revalidateTag(INVESTIGATIONS_CONFIG.cacheTags.results, 'max');
    revalidatePath(INVESTIGATIONS_CONFIG.routes.orderDetail(linked.order.id));
    revalidatePath(INVESTIGATIONS_CONFIG.routes.resultReview(linked.result.id));
    revalidatePath(INVESTIGATIONS_CONFIG.routes.queue);
    return { success: true, data: linked };
  } catch (error) {
    rethrowNextControlFlow(error);
    return { success: false, error: formatZodError(error) };
  }
}

/** Staff ingestion of ordered or ad-hoc external diagnostic files followed immediately by Gemini extraction. */
export async function ingestInvestigationDocumentsAction(formData: FormData) {
  try {
    const actor = await resolveActor('clinical:investigations:ingest');
    const tenantId = getRequiredDefaultTenantId();
    const patientId = String(formData.get('patientId') ?? '').trim();
    const domain = InvestigationDomainSchema.parse(String(formData.get('domain') ?? 'laboratory'));
    const orderIdRaw = formData.get('orderId');
    const orderId = typeof orderIdRaw === 'string' && orderIdRaw.trim() ? orderIdRaw.trim() : null;
    const performingCenter =
      typeof formData.get('performingCenter') === 'string'
        ? (formData.get('performingCenter') as string).trim() || null
        : null;
    const rawFiles = formData.getAll('files').filter((f): f is File => f instanceof File && f.size > 0);
    if (!patientId || rawFiles.length === 0) {
      return { success: false, error: 'Patient ID and at least one diagnostic file are required.' };
    }

    const files = await Promise.all(
      rawFiles.map(async (f) => ({
        fileBuffer: Buffer.from(await f.arrayBuffer()),
        fileName: f.name,
        mimeType: f.type || undefined,
      }))
    );

    const ingested = await ingestInvestigationDocuments({
      tenantId,
      patientId,
      orderId,
      domain,
      entryOrigin: orderId ? 'clinic_order' : 'ad_hoc_external',
      files,
      performingCenter,
      actor: {
        userId: actor.userId,
        email: actor.email,
        role: actor.role === 'dietitian' || actor.role === 'receptionist' ? actor.role : 'admin',
      },
    });

    const extracted = await extractInvestigationResult({
      tenantId,
      resultId: ingested.id,
      actorId: actor.userId,
    });

    revalidateTag(INVESTIGATIONS_CONFIG.cacheTags.results, 'max');
    revalidatePath(INVESTIGATIONS_CONFIG.routes.queue);
    revalidatePath(INVESTIGATIONS_CONFIG.routes.patientInvestigationsSection(patientId));
    return { success: true, data: extracted };
  } catch (error) {
    rethrowNextControlFlow(error);
    return { success: false, error: formatZodError(error) };
  }
}

/** Re-runs Google Gemini extraction on an existing result using its preserved original files. */
export async function reExtractInvestigationResultAction(resultId: string) {
  try {
    const actor = await resolveActor('clinical:investigations:ingest');
    const extracted = await extractInvestigationResult({
      tenantId: getRequiredDefaultTenantId(),
      resultId,
      actorId: actor.userId,
    });
    revalidateTag(INVESTIGATIONS_CONFIG.cacheTags.results, 'max');
    revalidatePath(INVESTIGATIONS_CONFIG.routes.resultReview(extracted.id));
    revalidatePath(INVESTIGATIONS_CONFIG.routes.queue);
    return { success: true, data: extracted };
  } catch (error) {
    rethrowNextControlFlow(error);
    return { success: false, error: formatZodError(error) };
  }
}

/** Verifies and signs off a preliminary/failed investigation result as `final`. */
export async function verifyInvestigationResultAction(input: VerifyInvestigationResultInput) {
  try {
    const actor = await resolveActor('clinical:investigations:verify');
    const tenantId = getRequiredDefaultTenantId();
    const outcome = await verifyOrAmendInvestigationResult({
      tenantId,
      input,
      actor,
      mode: 'verify',
    });
    revalidateTag(INVESTIGATIONS_CONFIG.cacheTags.results, 'max');
    revalidateTag(INVESTIGATIONS_CONFIG.cacheTags.observations, 'max');
    revalidateTag(INVESTIGATIONS_CONFIG.cacheTags.orders, 'max');
    revalidatePath(INVESTIGATIONS_CONFIG.routes.resultReview(outcome.result.id));
    revalidatePath(INVESTIGATIONS_CONFIG.routes.queue);
    revalidatePath(INVESTIGATIONS_CONFIG.routes.patientInvestigationsSection(outcome.result.patientId));
    return { success: true, data: outcome };
  } catch (error) {
    rethrowNextControlFlow(error);
    return { success: false, error: formatZodError(error) };
  }
}

/** Amends a previously verified result with mandatory reason and immutable diff audit. */
export async function amendInvestigationResultAction(input: VerifyInvestigationResultInput) {
  try {
    const actor = await resolveActor('clinical:investigations:amend');
    const tenantId = getRequiredDefaultTenantId();
    const outcome = await verifyOrAmendInvestigationResult({
      tenantId,
      input,
      actor,
      mode: 'amend',
    });
    revalidateTag(INVESTIGATIONS_CONFIG.cacheTags.results, 'max');
    revalidateTag(INVESTIGATIONS_CONFIG.cacheTags.observations, 'max');
    revalidatePath(INVESTIGATIONS_CONFIG.routes.resultReview(outcome.result.id));
    revalidatePath(INVESTIGATIONS_CONFIG.routes.queue);
    revalidatePath(INVESTIGATIONS_CONFIG.routes.patientInvestigationsSection(outcome.result.patientId));
    return { success: true, data: outcome };
  } catch (error) {
    rethrowNextControlFlow(error);
    return { success: false, error: formatZodError(error) };
  }
}

/** Retries idempotent Marely HMS EHR push (`Lab Test` or `Clinical Procedure`) for a verified result. */
export async function retryEhrSyncAction(resultId: string) {
  try {
    const actor = await resolveActor('clinical:investigations:verify');
    const updated = await retryInvestigationEhrSync({
      tenantId: getRequiredDefaultTenantId(),
      resultId,
      actor,
    });
    revalidateTag(INVESTIGATIONS_CONFIG.cacheTags.results, 'max');
    revalidatePath(INVESTIGATIONS_CONFIG.routes.resultReview(updated.id));
    return { success: true, data: updated };
  } catch (error) {
    rethrowNextControlFlow(error);
    return { success: false, error: formatZodError(error) };
  }
}
