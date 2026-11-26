import { logAudit, type AuditEntry } from '@/lib/audit/logger';
import { getPatientProfile } from '@/lib/erpnext/services';
import {
  scopedUploadTokenService,
  type ScopedUploadTokenService,
} from '@/modules/upload-tokens/application/scoped-upload-token.service';
import { publishDomainEvent } from '@/modules/workflows/infrastructure/event-bus.listener';
import type { InvestigationCatalogItem } from '../domain/catalog.types';
import {
  CreateInvestigationOrderInputSchema,
  type CreateInvestigationOrderInput,
  type InvestigationOrder,
  type PrintableOrderRequisitionDto,
} from '../domain/order.types';
import type { IInvestigationCatalogRepository } from '../domain/ports/catalog.repo.port';
import type { IInvestigationOrderRepository } from '../domain/ports/order.repo.port';
import { investigationCatalogRepository } from '../infrastructure/repositories/investigation-catalog.repo';
import { investigationOrderRepository } from '../infrastructure/repositories/investigation-order.repo';

export interface CreateOrderActor {
  readonly userId: string;
  readonly email: string;
  readonly role: string;
}

export interface CreateOrderDeps {
  readonly catalogRepo?: IInvestigationCatalogRepository;
  readonly orderRepo?: IInvestigationOrderRepository;
  readonly tokenService?: ScopedUploadTokenService;
  readonly publishEvent?: typeof publishDomainEvent;
  readonly fetchPatientName?: (patientId: string) => Promise<string | null>;
  readonly audit?: (entry: AuditEntry) => Promise<void>;
}

function aggregatePrepInstructions(items: readonly InvestigationCatalogItem[]): {
  enList: string[];
  arList: string[];
  enSummary: string | null;
  arSummary: string | null;
} {
  const enSet = new Set<string>();
  const arSet = new Set<string>();
  for (const item of items) {
    if (item.prepInstructionsEn?.trim()) enSet.add(item.prepInstructionsEn.trim());
    if (item.prepInstructionsAr?.trim()) arSet.add(item.prepInstructionsAr.trim());
  }
  const enList = Array.from(enSet);
  const arList = Array.from(arSet);
  return {
    enList,
    arList,
    enSummary: enList.length > 0 ? enList.join(' | ') : null,
    arSummary: arList.length > 0 ? arList.join(' | ') : null,
  };
}

/**
 * Builds the pure printable DTO grouping requested tests by domain and attaching preparation notes + QR link.
 */
export function buildPrintableOrderRequisition(params: {
  readonly order: InvestigationOrder;
  readonly patientName: string;
  readonly practitionerName: string;
  readonly uploadQrUrl: string | null;
}): PrintableOrderRequisitionDto {
  const grouped = {
    laboratory: params.order.items.filter((i) => i.domain === 'laboratory'),
    imaging: params.order.items.filter((i) => i.domain === 'imaging'),
    other: params.order.items.filter((i) => i.domain === 'other'),
  };
  return {
    orderId: params.order.id,
    orderNumber: params.order.orderNumber,
    patientName: params.patientName,
    patientId: params.order.patientId,
    practitionerName: params.practitionerName,
    issuedAt: params.order.createdAt,
    urgency: params.order.urgency,
    clinicalNotes: params.order.clinicalNotes,
    groupedItems: grouped,
    preparationInstructionsEn: params.order.prepSummaryEn
      ? params.order.prepSummaryEn.split(' | ').filter(Boolean)
      : [],
    preparationInstructionsAr: params.order.prepSummaryAr
      ? params.order.prepSummaryAr.split(' | ').filter(Boolean)
      : [],
    uploadQrUrl: params.uploadQrUrl,
  };
}

async function resolveExpandedCatalogItems(
  tenantId: string,
  catalogRepo: IInvestigationCatalogRepository,
  parsed: CreateInvestigationOrderInput
): Promise<readonly InvestigationCatalogItem[]> {
  const itemIds = new Set<string>(parsed.catalogItemIds);
  if (parsed.panelId) {
    const panel = await catalogRepo.findPanelById(tenantId, parsed.panelId);
    if (!panel) {
      throw new Error(`Investigation panel "${parsed.panelId}" not found.`);
    }
    for (const id of panel.catalogItemIds) itemIds.add(id);
  }
  const ids = Array.from(itemIds);
  const resolved = await catalogRepo.findCatalogItemsByIds(tenantId, ids);
  if (resolved.length !== ids.length) {
    throw new Error('One or more requested investigation catalog items do not exist.');
  }
  const inactive = resolved.find((item) => !item.isActive);
  if (inactive) {
    throw new Error(`Investigation "${inactive.nameEn}" is currently inactive in catalog.`);
  }
  return resolved;
}

/**
 * Creates a multi-domain external investigation order, optionally mints a zero-PII upload link,
 * and emits `investigations.order_created` for asynchronous workflow execution.
 */
export async function createInvestigationOrder(
  tenantId: string,
  rawInput: CreateInvestigationOrderInput,
  actor: CreateOrderActor,
  deps: CreateOrderDeps = {}
): Promise<{
  readonly order: InvestigationOrder;
  readonly uploadPortalUrl: string | null;
  readonly expiresAtIso: string | null;
}> {
  const parsed = CreateInvestigationOrderInputSchema.parse(rawInput);
  const catalogRepo = deps.catalogRepo ?? investigationCatalogRepository;
  const orderRepo = deps.orderRepo ?? investigationOrderRepository;
  const tokenSvc = deps.tokenService ?? scopedUploadTokenService;
  const emit = deps.publishEvent ?? publishDomainEvent;
  const audit = deps.audit ?? logAudit;
  const getPatientName =
    deps.fetchPatientName ??
    (async (patientId: string) => {
      const profile = await getPatientProfile(patientId);
      return profile?.patient_name ?? null;
    });

  const catalogItems = await resolveExpandedCatalogItems(tenantId, catalogRepo, parsed);
  const prep = aggregatePrepInstructions(catalogItems);

  const order = await orderRepo.createOrder({
    tenantId,
    input: parsed,
    resolvedItems: catalogItems.map((item) => ({
      catalogItemId: item.id,
      catalogCode: item.code,
      testNameEn: item.nameEn,
      testNameAr: item.nameAr,
      domain: item.domain,
    })),
    prepSummaries: { en: prep.enSummary, ar: prep.arSummary },
    actorId: actor.userId,
  });

  await catalogRepo.incrementPopularity(
    tenantId,
    catalogItems.map((i) => i.id)
  );

  let uploadPortalUrl: string | null = null;
  let expiresAtIso: string | null = null;
  if (parsed.dispatchPatientUploadLink) {
    const patientFullName = await getPatientName(parsed.patientId);
    const issued = await tokenSvc.issueToken({
      tenantId,
      patientId: parsed.patientId,
      patientFullName,
      target: {
        targetType: 'investigation_order',
        targetId: order.id,
        orderNumber: order.orderNumber,
      },
      requestedItemsSummary: catalogItems.map((i) => i.nameEn),
      prepInstructionsSummary: prep.arList.length > 0 ? prep.arList : prep.enList,
      createdBy: actor.userId,
    });
    uploadPortalUrl = issued.uploadUrl;
    expiresAtIso = issued.expiresAtIso;
  }

  await emit(
    'investigations.order_created',
    {
      orderId: order.id,
      orderNumber: order.orderNumber,
      patientId: order.patientId,
      practitionerId: order.practitionerId,
      urgency: order.urgency,
      dispatchPatientUploadLink: parsed.dispatchPatientUploadLink,
      uploadPortalUrl,
    },
    tenantId
  );

  await audit({
    actor: actor.email,
    actorRole: actor.role,
    action: 'investigations.order.create',
    targetType: 'InvestigationOrder',
    targetId: order.id,
    metadata: {
      orderNumber: order.orderNumber,
      patientId: order.patientId,
      itemCount: order.items.length,
      uploadLinkIssued: Boolean(uploadPortalUrl),
    },
  });

  return { order, uploadPortalUrl, expiresAtIso };
}
