import { z } from 'zod';
import {
  ABNORMAL_FLAGS,
  ANALYTE_SCALAR_KINDS,
  INVESTIGATION_DOMAINS,
  INVESTIGATION_RESULT_STRUCTURES,
  ORDER_STATUSES,
  ORDER_URGENCIES,
  RESULT_STATUSES,
} from '@/config/investigations';

/**
 * Core Domain Enums & Boundary Schemas for Clinical Labs & Investigations.
 * All unions derive directly from canonical config tuples (Principle §2).
 */
export const InvestigationDomainSchema = z.enum(INVESTIGATION_DOMAINS);
export type InvestigationDomain = z.infer<typeof InvestigationDomainSchema>;

export const CatalogResultStructureSchema = z.enum(INVESTIGATION_RESULT_STRUCTURES);
export type CatalogResultStructure = z.infer<typeof CatalogResultStructureSchema>;

export const AnalyteScalarKindSchema = z.enum(ANALYTE_SCALAR_KINDS);
export type AnalyteScalarKind = z.infer<typeof AnalyteScalarKindSchema>;

export const AbnormalFlagSchema = z.enum(ABNORMAL_FLAGS);
export type AbnormalFlag = z.infer<typeof AbnormalFlagSchema>;

export const OrderUrgencySchema = z.enum(ORDER_URGENCIES);
export type OrderUrgency = z.infer<typeof OrderUrgencySchema>;

export const InvestigationOrderStatusSchema = z.enum(ORDER_STATUSES);
export type InvestigationOrderStatus = z.infer<typeof InvestigationOrderStatusSchema>;

export const OrderItemFulfillmentStatusSchema = z.enum([
  'pending',
  'uploaded',
  'verified',
  'cancelled',
]);
export type OrderItemFulfillmentStatus = z.infer<typeof OrderItemFulfillmentStatusSchema>;

export const InvestigationResultStatusSchema = z.enum(RESULT_STATUSES);
export type InvestigationResultStatus = z.infer<typeof InvestigationResultStatusSchema>;

export const EntryOriginSchema = z.enum(['clinic_order', 'ad_hoc_external']);
export type EntryOrigin = z.infer<typeof EntryOriginSchema>;

export const MappingConfidenceStatusSchema = z.enum([
  'mapped_auto',
  'mapped_verified',
  'ambiguous',
  'unmapped',
]);
export type MappingConfidenceStatus = z.infer<typeof MappingConfidenceStatusSchema>;

export const EhrSyncStateSchema = z.enum([
  'not_applicable',
  'pending',
  'synced',
  'failed',
]);
export type EhrSyncState = z.infer<typeof EhrSyncStateSchema>;

export const DemographicSexScopeSchema = z.enum(['any', 'male', 'female']);
export type DemographicSexScope = z.infer<typeof DemographicSexScopeSchema>;

export const PanelScopeSchema = z.enum(['clinic_global', 'practitioner_personal']);
export type PanelScope = z.infer<typeof PanelScopeSchema>;

export const ImagingModalitySchema = z.enum([
  'Ultrasound',
  'X-Ray',
  'CT',
  'MRI',
  'DEXA',
  'Mammography',
  'Other',
]);
export type ImagingModality = z.infer<typeof ImagingModalitySchema>;
