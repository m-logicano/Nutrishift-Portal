import { z } from 'zod';

/**
 * Contract: Payload to generate a digital invoice from an online Stripe checkout
 */
export const CreateDigitalInvoiceInputSchema = z.object({
  customerId: z.string().min(1),
  patientId: z.string().min(1),
  amount: z.number().positive(),
  currency: z.string().min(3).default('USD'),
  itemCode: z.string().min(1),
  itemName: z.string().min(1),
  category: z.enum(['subscription', 'digital_product', 'telehealth']),
  gatewayTransactionId: z.string().min(1),
  notes: z.string().optional(),
});

export type CreateDigitalInvoiceInput = z.infer<typeof CreateDigitalInvoiceInputSchema>;

/**
 * Contract: Result of digital invoice creation
 */
export const CreateDigitalInvoiceResultSchema = z.object({
  salesInvoiceId: z.string().min(1),
  paymentEntryId: z.string().min(1),
  incomeAccount: z.string().min(1),
  costCenter: z.string().min(1),
  alreadyProcessed: z.boolean().default(false),
});

export type CreateDigitalInvoiceResult = z.infer<typeof CreateDigitalInvoiceResultSchema>;

/**
 * Contract: Service Income & Cost Center Resolver Output
 */
export const ServiceAccountingRoutingSchema = z.object({
  incomeAccount: z.string().min(1),
  costCenter: z.string().min(1),
  requiresStockUpdate: z.boolean().default(false),
});

export type ServiceAccountingRouting = z.infer<typeof ServiceAccountingRoutingSchema>;
