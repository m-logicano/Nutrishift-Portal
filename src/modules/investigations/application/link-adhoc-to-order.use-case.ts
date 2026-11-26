import { logAudit, type AuditEntry } from '@/lib/audit/logger';
import type { IInvestigationOrderRepository } from '../domain/ports/order.repo.port';
import type { IInvestigationResultRepository } from '../domain/ports/result.repo.port';
import {
  LinkAdHocResultToOrderInputSchema,
  type InvestigationOrder,
  type LinkAdHocResultToOrderInput,
} from '../domain/order.types';
import type { InvestigationResultRecord } from '../domain/result.types';
import { investigationOrderRepository } from '../infrastructure/repositories/investigation-order.repo';
import { investigationResultRepository } from '../infrastructure/repositories/investigation-result.repo';

export interface LinkAdHocActor {
  readonly userId: string;
  readonly email: string;
  readonly role: string;
}

export interface LinkAdHocDeps {
  readonly resultRepo?: IInvestigationResultRepository;
  readonly orderRepo?: IInvestigationOrderRepository;
  readonly audit?: (entry: AuditEntry) => Promise<void>;
}

/**
 * Retroactively attaches an ad-hoc external investigation result (`orderId = null`)
 * onto an open clinic order while preserving optimistic locks across both aggregates.
 */
export async function linkAdHocResultToOrder(
  tenantId: string,
  rawInput: LinkAdHocResultToOrderInput,
  actor: LinkAdHocActor,
  deps: LinkAdHocDeps = {}
): Promise<{
  readonly result: InvestigationResultRecord;
  readonly order: InvestigationOrder;
}> {
  const parsed = LinkAdHocResultToOrderInputSchema.parse(rawInput);
  const resultRepo = deps.resultRepo ?? investigationResultRepository;
  const orderRepo = deps.orderRepo ?? investigationOrderRepository;
  const audit = deps.audit ?? logAudit;

  const [result, order] = await Promise.all([
    resultRepo.findById(tenantId, parsed.resultId),
    orderRepo.findById(tenantId, parsed.orderId),
  ]);

  if (!result) {
    throw new Error(`Investigation result "${parsed.resultId}" not found.`);
  }
  if (!order) {
    throw new Error(`Investigation order "${parsed.orderId}" not found.`);
  }
  if (result.orderId && result.orderId !== order.id) {
    throw new Error(`Investigation result "${result.id}" is already linked to order "${result.orderId}".`);
  }
  if (result.patientId !== order.patientId) {
    throw new Error('Cannot link result and order belonging to different patients.');
  }
  if (order.status === 'cancelled') {
    throw new Error('Cannot link results to a cancelled investigation order.');
  }

  const orderItemIds = new Set(order.items.map((item) => item.id));
  for (const itemId of parsed.matchedOrderItemIds) {
    if (!orderItemIds.has(itemId)) {
      throw new Error(`Order item "${itemId}" does not belong to order "${order.orderNumber}".`);
    }
  }

  const updatedResult = await resultRepo.linkToOrderWithOptimisticLock({
    tenantId,
    resultId: result.id,
    expectedVersion: parsed.expectedResultVersion,
    orderId: order.id,
  });

  const isResultVerified = result.status === 'final' || result.status === 'amended';
  const matchedSet = new Set(parsed.matchedOrderItemIds);
  const updatedItemStatuses = order.items.map((item) => {
    if (!matchedSet.has(item.id)) return item.status;
    return isResultVerified ? ('verified' as const) : ('uploaded' as const);
  });
  const allVerified = updatedItemStatuses.every((st) => st === 'verified');
  const nextOrderStatus = allVerified
    ? 'completed'
    : result.status === 'preliminary'
      ? 'in_review'
      : 'document_uploaded';

  const updatedOrder = await orderRepo.transitionStatusWithOptimisticLock({
    tenantId,
    orderId: order.id,
    expectedVersion: order.version,
    nextStatus: nextOrderStatus,
    itemStatusUpdates: parsed.matchedOrderItemIds.map((itemId) => ({
      itemId,
      status: isResultVerified ? 'verified' : 'uploaded',
    })),
  });

  await audit({
    actor: actor.email,
    actorRole: actor.role,
    action: 'investigations.result.link_order',
    targetType: 'InvestigationResult',
    targetId: updatedResult.id,
    metadata: {
      orderId: updatedOrder.id,
      orderNumber: updatedOrder.orderNumber,
      matchedOrderItemCount: parsed.matchedOrderItemIds.length,
    },
  });

  return { result: updatedResult, order: updatedOrder };
}
