import type { InvestigationOrderStatus, OrderUrgency } from '../investigation.enums';
import type {
  CreateInvestigationOrderInput,
  InvestigationOrder,
  InvestigationOrderItem,
} from '../order.types';

export interface IInvestigationOrderRepository {
  createOrder(params: {
    tenantId: string;
    input: CreateInvestigationOrderInput;
    resolvedItems: readonly Omit<InvestigationOrderItem, 'id' | 'orderId' | 'status'>[];
    prepSummaries: { en: string | null; ar: string | null };
    actorId: string;
  }): Promise<InvestigationOrder>;
  findById(tenantId: string, orderId: string): Promise<InvestigationOrder | null>;
  listByPatient(tenantId: string, patientId: string): Promise<readonly InvestigationOrder[]>;
  listQueue(
    tenantId: string,
    filter: {
      statuses?: readonly InvestigationOrderStatus[];
      urgency?: OrderUrgency;
      limit?: number;
    }
  ): Promise<readonly InvestigationOrder[]>;
  transitionStatusWithOptimisticLock(params: {
    tenantId: string;
    orderId: string;
    expectedVersion: number;
    nextStatus: InvestigationOrderStatus;
    itemStatusUpdates?: readonly { itemId: string; status: InvestigationOrderItem['status'] }[];
  }): Promise<InvestigationOrder>;
}
