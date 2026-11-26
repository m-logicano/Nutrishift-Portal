import { z } from 'zod';
import { InvestigationDomainSchema } from './investigation-catalog.contract';

/**
 * External Clinical Investigation Order, Items, Printable Requisition & Linkage Contracts.
 * External commercial laboratory workflow only (zero on-site phlebotomy/Sample Collection).
 */

export const OrderUrgencySchema = z.enum(['routine', 'urgent', 'stat']);
export type OrderUrgency = z.infer<typeof OrderUrgencySchema>;

export const InvestigationOrderStatusSchema = z.enum([
  'ordered',
  'awaiting_document',
  'document_uploaded',
  'in_review',
  'completed',
  'cancelled',
]);
export type InvestigationOrderStatus = z.infer<typeof InvestigationOrderStatusSchema>;

export const OrderItemFulfillmentStatusSchema = z.enum([
  'pending',
  'uploaded',
  'verified',
  'cancelled',
]);
export type OrderItemFulfillmentStatus = z.infer<typeof OrderItemFulfillmentStatusSchema>;

export const InvestigationOrderItemSchema = z.object({
  id: z.string().uuid(),
  orderId: z.string().uuid(),
  catalogItemId: z.string().min(1),
  catalogCode: z.string().min(1),
  testNameEn: z.string().min(1),
  testNameAr: z.string().min(1),
  domain: InvestigationDomainSchema,
  status: OrderItemFulfillmentStatusSchema,
});
export type InvestigationOrderItem = z.infer<typeof InvestigationOrderItemSchema>;

export const InvestigationOrderSchema = z.object({
  id: z.string().uuid(),
  tenantId: z.string().min(1),
  orderNumber: z.string().min(1),
  patientId: z.string().min(1),
  practitionerId: z.string().min(1),
  appointmentId: z.string().nullable(),
  panelId: z.string().nullable(),
  urgency: OrderUrgencySchema,
  clinicalNotes: z.string().max(1000).nullable(),
  prepSummaryEn: z.string().nullable(),
  prepSummaryAr: z.string().nullable(),
  status: InvestigationOrderStatusSchema,
  version: z.number().int().positive(),
  items: z.array(InvestigationOrderItemSchema).min(1),
  createdBy: z.string().min(1),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type InvestigationOrder = z.infer<typeof InvestigationOrderSchema>;

export const CreateInvestigationOrderInputSchema = z.object({
  patientId: z.string().trim().min(1),
  practitionerId: z.string().trim().min(1),
  appointmentId: z.string().trim().optional().nullable(),
  panelId: z.string().trim().optional().nullable(),
  catalogItemIds: z.array(z.string().min(1)).min(1),
  urgency: OrderUrgencySchema.default('routine'),
  clinicalNotes: z.string().max(1000).optional().nullable(),
  dispatchPatientUploadLink: z.boolean().default(false),
});
export type CreateInvestigationOrderInput = z.infer<typeof CreateInvestigationOrderInputSchema>;

export const LinkAdHocResultToOrderInputSchema = z.object({
  resultId: z.string().uuid(),
  expectedResultVersion: z.number().int().positive(),
  orderId: z.string().uuid(),
  matchedOrderItemIds: z.array(z.string().uuid()).min(1),
});
export type LinkAdHocResultToOrderInput = z.infer<typeof LinkAdHocResultToOrderInputSchema>;

export interface PrintableOrderRequisitionDto {
  readonly orderId: string;
  readonly orderNumber: string;
  readonly patientName: string;
  readonly patientId: string;
  readonly practitionerName: string;
  readonly issuedAt: string;
  readonly urgency: OrderUrgency;
  readonly clinicalNotes: string | null;
  readonly groupedItems: Readonly<Record<'laboratory' | 'imaging' | 'other', readonly InvestigationOrderItem[]>>;
  readonly preparationInstructionsEn: readonly string[];
  readonly preparationInstructionsAr: readonly string[];
  readonly uploadQrUrl: string | null;
}

export interface IInvestigationOrderRepository {
  createOrder(
    tenantId: string,
    input: CreateInvestigationOrderInput,
    resolvedItems: readonly Omit<InvestigationOrderItem, 'id' | 'orderId' | 'status'>[],
    prepSummaries: { en: string | null; ar: string | null },
    actorId: string
  ): Promise<InvestigationOrder>;
  findById(tenantId: string, orderId: string): Promise<InvestigationOrder | null>;
  listByPatient(tenantId: string, patientId: string): Promise<readonly InvestigationOrder[]>;
  listQueue(
    tenantId: string,
    filter: { statuses?: readonly InvestigationOrderStatus[]; urgency?: OrderUrgency; limit?: number }
  ): Promise<readonly InvestigationOrder[]>;
  transitionStatusWithOptimisticLock(params: {
    tenantId: string;
    orderId: string;
    expectedVersion: number;
    nextStatus: InvestigationOrderStatus;
  }): Promise<InvestigationOrder>;
}
