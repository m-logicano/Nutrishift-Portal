import { z } from 'zod';

export const UpsertClinicalActionRuleInputSchema = z.object({
  id: z.string().trim().min(1).optional(),
  ruleName: z.string().trim().min(2).max(160),
  category: z.enum(['medical_condition', 'eating_behavior', 'anthropometry', 'lifestyle', 'allergy']),
  targetConditionCode: z.string().trim().min(1).max(64),
  conditionLogic: z
    .array(
      z.object({
        field: z.string().min(1),
        operator: z.enum(['eq', 'neq', 'gt', 'gte', 'lt', 'lte', 'contains', 'in', 'truthy']),
        value: z.union([z.string(), z.number(), z.boolean(), z.array(z.string())]).optional(),
      })
    )
    .min(1),
  actionType: z.enum(['dietary_protocol', 'allergen_exclusion', 'caloric_density', 'lifestyle_modification']),
  actionTitleAr: z.string().trim().min(2).max(255),
  actionTitleEn: z.string().trim().min(2).max(255),
  actionDescriptionAr: z.string().trim().min(5),
  actionDescriptionEn: z.string().trim().min(5),
  dietaryTags: z.array(z.string()).default([]),
  severity: z.enum(['advisory', 'important', 'critical']).default('advisory'),
  priority: z.number().int().min(1).max(1000).default(100),
  isActive: z.boolean().default(true),
});

export type UpsertClinicalActionRuleInput = z.infer<typeof UpsertClinicalActionRuleInputSchema>;

export const ProposedClinicalActionSchema = z.object({
  ruleId: z.string(),
  ruleName: z.string(),
  category: z.string(),
  actionType: z.string(),
  titleAr: z.string(),
  titleEn: z.string(),
  descriptionAr: z.string(),
  descriptionEn: z.string(),
  dietaryTags: z.array(z.string()),
  severity: z.enum(['advisory', 'important', 'critical']),
  matchedCondition: z.string(),
});

export type ProposedClinicalAction = z.infer<typeof ProposedClinicalActionSchema>;
