import { z } from 'zod';

/**
 * Dynamic Clinical Investigations Catalog, Analyte Definitions, Reference Ranges,
 * Unit Conversions, Multilingual Aliases, and Multi-Scope Panels Contracts.
 */

export const InvestigationDomainSchema = z.enum(['laboratory', 'imaging', 'other']);
export type InvestigationDomain = z.infer<typeof InvestigationDomainSchema>;

export const CatalogResultStructureSchema = z.enum(['single', 'compound', 'descriptive']);
export type CatalogResultStructure = z.infer<typeof CatalogResultStructureSchema>;

export const AnalyteScalarKindSchema = z.enum([
  'integer',
  'decimal',
  'percentage',
  'ratio',
  'qualitative_enum',
  'text',
]);
export type AnalyteScalarKind = z.infer<typeof AnalyteScalarKindSchema>;

export const DemographicSexScopeSchema = z.enum(['any', 'male', 'female']);
export type DemographicSexScope = z.infer<typeof DemographicSexScopeSchema>;

export const UnitConversionRuleSchema = z.object({
  fromUnit: z.string().min(1),
  toCanonicalMultiplier: z.number().positive(),
  offset: z.number().default(0),
});
export type UnitConversionRule = z.infer<typeof UnitConversionRuleSchema>;

export const InvestigationReferenceRangeSchema = z.object({
  id: z.string().min(1),
  analyteDefId: z.string().min(1),
  sex: DemographicSexScopeSchema,
  ageMinYears: z.number().min(0).max(130).nullable(),
  ageMaxYears: z.number().min(0).max(130).nullable(),
  conditionTag: z.string().max(64).nullable(),
  normalLow: z.number().finite().nullable(),
  normalHigh: z.number().finite().nullable(),
  criticalLow: z.number().finite().nullable(),
  criticalHigh: z.number().finite().nullable(),
  unit: z.string().min(1),
  notes: z.string().max(500).nullable(),
});
export type InvestigationReferenceRange = z.infer<typeof InvestigationReferenceRangeSchema>;

export const InvestigationAnalyteDefinitionSchema = z.object({
  id: z.string().min(1),
  tenantId: z.string().min(1),
  catalogItemId: z.string().min(1),
  analyteCode: z.string().min(1).max(64),
  nameEn: z.string().min(1).max(160),
  nameAr: z.string().min(1).max(160),
  scalarKind: AnalyteScalarKindSchema,
  canonicalUnit: z.string().max(32).nullable(),
  allowedConversions: z.array(UnitConversionRuleSchema),
  qualitativeNormalValues: z.array(z.string()),
  referenceRanges: z.array(InvestigationReferenceRangeSchema),
  sortOrder: z.number().int().nonnegative(),
  isActive: z.boolean(),
});
export type InvestigationAnalyteDefinition = z.infer<typeof InvestigationAnalyteDefinitionSchema>;

export const InvestigationCatalogItemSchema = z.object({
  id: z.string().min(1),
  tenantId: z.string().min(1),
  categoryId: z.string().min(1),
  code: z.string().min(1).max(64),
  domain: InvestigationDomainSchema,
  resultStructure: CatalogResultStructureSchema,
  nameEn: z.string().min(1).max(160),
  nameAr: z.string().min(1).max(160),
  shortCode: z.string().max(32).nullable(),
  erpnextTemplateDoctype: z
    .enum(['Lab Test Template', 'Clinical Procedure Template'])
    .nullable(),
  erpnextTemplateName: z.string().max(140).nullable(),
  prepInstructionsEn: z.string().max(1000).nullable(),
  prepInstructionsAr: z.string().max(1000).nullable(),
  popularityScore: z.number().int().nonnegative(),
  analytes: z.array(InvestigationAnalyteDefinitionSchema),
  isActive: z.boolean(),
});
export type InvestigationCatalogItem = z.infer<typeof InvestigationCatalogItemSchema>;

export const InvestigationAliasSchema = z.object({
  id: z.string().min(1),
  tenantId: z.string().min(1),
  targetKind: z.enum(['catalog_item', 'analyte']),
  targetId: z.string().min(1),
  aliasText: z.string().min(1).max(160),
  normalizedKey: z.string().min(1).max(160),
  locale: z.enum(['en', 'ar', 'mixed']),
  matchPriority: z.number().int().min(1).max(100),
});
export type InvestigationAlias = z.infer<typeof InvestigationAliasSchema>;

export const PanelScopeSchema = z.enum(['clinic_global', 'practitioner_personal']);
export type PanelScope = z.infer<typeof PanelScopeSchema>;

export const InvestigationPanelTemplateSchema = z.object({
  id: z.string().min(1),
  tenantId: z.string().min(1),
  code: z.string().min(1).max(64),
  scope: PanelScopeSchema,
  ownerPractitionerId: z.string().nullable(),
  nameEn: z.string().min(1).max(160),
  nameAr: z.string().min(1).max(160),
  descriptionEn: z.string().max(500).nullable(),
  descriptionAr: z.string().max(500).nullable(),
  specialty: z.string().max(64).nullable(),
  catalogItemIds: z.array(z.string().min(1)).min(1),
  isActive: z.boolean(),
});
export type InvestigationPanelTemplate = z.infer<typeof InvestigationPanelTemplateSchema>;

export interface IInvestigationCatalogRepository {
  listCatalogItems(
    tenantId: string,
    filter?: { domain?: InvestigationDomain; activeOnly?: boolean; search?: string }
  ): Promise<readonly InvestigationCatalogItem[]>;
  findCatalogItemsByIds(
    tenantId: string,
    ids: readonly string[]
  ): Promise<readonly InvestigationCatalogItem[]>;
  listAliases(tenantId: string): Promise<readonly InvestigationAlias[]>;
  promoteAlias(input: Omit<InvestigationAlias, 'id' | 'normalizedKey'>, actorId: string): Promise<InvestigationAlias>;
  listPanels(
    tenantId: string,
    filter?: { practitionerId?: string; activeOnly?: boolean }
  ): Promise<readonly InvestigationPanelTemplate[]>;
  upsertCatalogItem(item: unknown, actorId: string): Promise<InvestigationCatalogItem>;
  upsertPanelTemplate(panel: unknown, actorId: string): Promise<InvestigationPanelTemplate>;
}
