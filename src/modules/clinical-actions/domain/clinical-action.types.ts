import { z } from 'zod';
import {
  CLINICAL_ACTION_CATEGORIES,
  CLINICAL_ACTION_TYPES,
  CONDITION_OPERATORS,
} from '@/config/clinical-actions';

export const MEDICAL_DOSSIER_SECTIONS = [
  'clinical',
  'eatingBehavior',
  'dietaryPreferences',
  'weightHistory',
  'lifestyleActivity',
  'familyHistory',
] as const;
export type MedicalDossierSectionKey = (typeof MEDICAL_DOSSIER_SECTIONS)[number];
export const MedicalDossierSectionKeySchema = z.enum(MEDICAL_DOSSIER_SECTIONS);

export const ClinicalActionCategorySchema = z.enum(CLINICAL_ACTION_CATEGORIES);
export type ClinicalActionCategory = z.infer<typeof ClinicalActionCategorySchema>;

export const ClinicalActionTypeSchema = z.enum(CLINICAL_ACTION_TYPES);
export type ClinicalActionType = z.infer<typeof ClinicalActionTypeSchema>;

export const ConditionOperatorSchema = z.enum(CONDITION_OPERATORS);
export type ConditionOperator = z.infer<typeof ConditionOperatorSchema>;

export const ConditionRuleLogicSchema = z.object({
  field: z.string().min(1),
  operator: ConditionOperatorSchema,
  value: z.union([z.string(), z.number(), z.boolean(), z.array(z.string())]).optional(),
});
export type ConditionRuleLogic = z.infer<typeof ConditionRuleLogicSchema>;

export const ClinicalActionRuleSchema = z.object({
  id: z.string().min(1),
  ruleName: z.string().min(1),
  category: ClinicalActionCategorySchema,
  targetConditionCode: z.string().min(1),
  conditionLogic: z.array(ConditionRuleLogicSchema).min(1),
  actionType: ClinicalActionTypeSchema,
  actionTitleAr: z.string().min(1),
  actionTitleEn: z.string().min(1),
  actionDescriptionAr: z.string().min(1),
  actionDescriptionEn: z.string().min(1),
  dietaryTags: z.array(z.string()).default([]),
  severity: z.enum(['advisory', 'important', 'critical']).default('advisory'),
  priority: z.number().int().default(100),
  isActive: z.boolean().default(true),
  updatedBy: z.string().nullable().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type ClinicalActionRule = z.infer<typeof ClinicalActionRuleSchema>;

export const UpsertClinicalActionRuleInputSchema = z.object({
  id: z.string().trim().min(1).optional(),
  ruleName: z.string().trim().min(2).max(160),
  category: ClinicalActionCategorySchema,
  targetConditionCode: z.string().trim().min(1).max(64),
  conditionLogic: z.array(ConditionRuleLogicSchema).min(1),
  actionType: ClinicalActionTypeSchema,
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
  category: ClinicalActionCategorySchema,
  actionType: ClinicalActionTypeSchema,
  titleAr: z.string(),
  titleEn: z.string(),
  descriptionAr: z.string(),
  descriptionEn: z.string(),
  dietaryTags: z.array(z.string()),
  severity: z.enum(['advisory', 'important', 'critical']),
  matchedCondition: z.string(),
  targetSection: MedicalDossierSectionKeySchema.optional(),
});
export type ProposedClinicalAction = z.infer<typeof ProposedClinicalActionSchema>;
