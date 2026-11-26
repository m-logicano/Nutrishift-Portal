import { z } from 'zod';
import {
  AnalyteScalarKindSchema,
  CatalogResultStructureSchema,
  DemographicSexScopeSchema,
  InvestigationDomainSchema,
  PanelScopeSchema,
} from './investigation.enums';

export const UnitConversionRuleSchema = z.object({
  fromUnit: z.string().trim().min(1),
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
  unit: z.string().trim().min(1),
  notes: z.string().max(500).nullable(),
});
export type InvestigationReferenceRange = z.infer<typeof InvestigationReferenceRangeSchema>;

export const InvestigationAnalyteDefinitionSchema = z.object({
  id: z.string().min(1),
  tenantId: z.string().min(1),
  catalogItemId: z.string().min(1),
  analyteCode: z.string().trim().min(1).max(64),
  nameEn: z.string().trim().min(1).max(160),
  nameAr: z.string().trim().min(1).max(160),
  scalarKind: AnalyteScalarKindSchema,
  canonicalUnit: z.string().trim().max(32).nullable(),
  allowedConversions: z.array(UnitConversionRuleSchema),
  qualitativeNormalValues: z.array(z.string()),
  referenceRanges: z.array(InvestigationReferenceRangeSchema),
  sortOrder: z.number().int().nonnegative(),
  isActive: z.boolean(),
});
export type InvestigationAnalyteDefinition = z.infer<typeof InvestigationAnalyteDefinitionSchema>;

export const InvestigationCategorySchema = z.object({
  id: z.string().min(1),
  tenantId: z.string().min(1),
  code: z.string().trim().min(1).max(64),
  domain: InvestigationDomainSchema,
  nameEn: z.string().trim().min(1).max(160),
  nameAr: z.string().trim().min(1).max(160),
  erpnextGroupName: z.string().max(140).nullable(),
  sortOrder: z.number().int().nonnegative(),
  isActive: z.boolean(),
});
export type InvestigationCategory = z.infer<typeof InvestigationCategorySchema>;

export const InvestigationCatalogItemSchema = z.object({
  id: z.string().min(1),
  tenantId: z.string().min(1),
  categoryId: z.string().min(1),
  code: z.string().trim().min(1).max(64),
  domain: InvestigationDomainSchema,
  resultStructure: CatalogResultStructureSchema,
  nameEn: z.string().trim().min(1).max(160),
  nameAr: z.string().trim().min(1).max(160),
  shortCode: z.string().trim().max(32).nullable(),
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
  aliasText: z.string().trim().min(1).max(160),
  normalizedKey: z.string().min(1).max(160),
  locale: z.enum(['en', 'ar', 'mixed']),
  matchPriority: z.number().int().min(1).max(100),
  createdBy: z.string().min(1),
});
export type InvestigationAlias = z.infer<typeof InvestigationAliasSchema>;

export const InvestigationPanelTemplateSchema = z.object({
  id: z.string().min(1),
  tenantId: z.string().min(1),
  code: z.string().trim().min(1).max(64),
  scope: PanelScopeSchema,
  ownerPractitionerId: z.string().nullable(),
  nameEn: z.string().trim().min(1).max(160),
  nameAr: z.string().trim().min(1).max(160),
  descriptionEn: z.string().max(500).nullable(),
  descriptionAr: z.string().max(500).nullable(),
  specialty: z.string().max(64).nullable(),
  catalogItemIds: z.array(z.string().min(1)).min(1),
  isActive: z.boolean(),
});
export type InvestigationPanelTemplate = z.infer<typeof InvestigationPanelTemplateSchema>;

export const UpsertCatalogItemInputSchema = z.object({
  id: z.string().min(1).optional(),
  categoryId: z.string().min(1),
  code: z.string().trim().min(1).max(64),
  domain: InvestigationDomainSchema,
  resultStructure: CatalogResultStructureSchema.default('single'),
  nameEn: z.string().trim().min(1).max(160),
  nameAr: z.string().trim().min(1).max(160),
  shortCode: z.string().trim().max(32).nullable().optional(),
  erpnextTemplateDoctype: z
    .enum(['Lab Test Template', 'Clinical Procedure Template'])
    .nullable()
    .optional(),
  erpnextTemplateName: z.string().max(140).nullable().optional(),
  prepInstructionsEn: z.string().max(1000).nullable().optional(),
  prepInstructionsAr: z.string().max(1000).nullable().optional(),
  isActive: z.boolean().default(true),
  analytes: z
    .array(
      z.object({
        id: z.string().min(1).optional(),
        analyteCode: z.string().trim().min(1).max(64),
        nameEn: z.string().trim().min(1).max(160),
        nameAr: z.string().trim().min(1).max(160),
        scalarKind: AnalyteScalarKindSchema.default('decimal'),
        canonicalUnit: z.string().trim().max(32).nullable().optional(),
        allowedConversions: z.array(UnitConversionRuleSchema).default([]),
        qualitativeNormalValues: z.array(z.string()).default([]),
        sortOrder: z.number().int().nonnegative().default(0),
        isActive: z.boolean().default(true),
        referenceRanges: z
          .array(
            z.object({
              id: z.string().min(1).optional(),
              sex: DemographicSexScopeSchema.default('any'),
              ageMinYears: z.number().min(0).max(130).nullable().optional(),
              ageMaxYears: z.number().min(0).max(130).nullable().optional(),
              conditionTag: z.string().max(64).nullable().optional(),
              normalLow: z.number().finite().nullable().optional(),
              normalHigh: z.number().finite().nullable().optional(),
              criticalLow: z.number().finite().nullable().optional(),
              criticalHigh: z.number().finite().nullable().optional(),
              unit: z.string().trim().min(1),
              notes: z.string().max(500).nullable().optional(),
            })
          )
          .default([]),
      })
    )
    .default([]),
});
export type UpsertCatalogItemInput = z.infer<typeof UpsertCatalogItemInputSchema>;

export const UpsertPanelTemplateInputSchema = z.object({
  id: z.string().min(1).optional(),
  code: z.string().trim().min(1).max(64),
  scope: PanelScopeSchema.default('clinic_global'),
  ownerPractitionerId: z.string().nullable().optional(),
  nameEn: z.string().trim().min(1).max(160),
  nameAr: z.string().trim().min(1).max(160),
  descriptionEn: z.string().max(500).nullable().optional(),
  descriptionAr: z.string().max(500).nullable().optional(),
  specialty: z.string().max(64).nullable().optional(),
  catalogItemIds: z.array(z.string().min(1)).min(1),
  isActive: z.boolean().default(true),
});
export type UpsertPanelTemplateInput = z.infer<typeof UpsertPanelTemplateInputSchema>;

export const PromoteAliasInputSchema = z.object({
  targetKind: z.enum(['catalog_item', 'analyte']),
  targetId: z.string().min(1),
  aliasText: z.string().trim().min(1).max(160),
  locale: z.enum(['en', 'ar', 'mixed']).default('mixed'),
  matchPriority: z.number().int().min(1).max(100).default(80),
});
export type PromoteAliasInput = z.infer<typeof PromoteAliasInputSchema>;
