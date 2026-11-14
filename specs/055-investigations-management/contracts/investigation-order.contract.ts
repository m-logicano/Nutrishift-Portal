import { z } from 'zod';

/**
 * Investigation Domain, Order & Panel Contracts
 * Location: src/modules/investigations/domain/
 */

export const InvestigationDomainSchema = z.enum(['laboratory', 'imaging', 'other']);
export type InvestigationDomain = z.infer<typeof InvestigationDomainSchema>;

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

export interface InvestigationCatalogItem {
  readonly code: string;
  readonly domain: InvestigationDomain;
  readonly nameEn: string;
  readonly nameAr: string;
  readonly defaultModality?: string;
  readonly analyteCodes?: readonly string[];
  readonly patientPrepInstructionsAr?: string;
  readonly patientPrepInstructionsEn?: string;
}

export interface InvestigationPanelTemplate {
  readonly panelId: string;
  readonly nameEn: string;
  readonly nameAr: string;
  readonly descriptionEn: string;
  readonly itemCodes: readonly string[];
}

export const CreateInvestigationOrderInputSchema = z.object({
  patientId: z.string().min(1),
  practitionerId: z.string().min(1),
  appointmentId: z.string().optional(),
  panelId: z.string().optional(),
  itemCodes: z.array(z.string().min(1)).min(1),
  urgency: OrderUrgencySchema.default('routine'),
  clinicalNotes: z.string().max(1000).optional(),
  sendUploadLinkToPatient: z.boolean().default(false),
});
export type CreateInvestigationOrderInput = z.infer<typeof CreateInvestigationOrderInputSchema>;
