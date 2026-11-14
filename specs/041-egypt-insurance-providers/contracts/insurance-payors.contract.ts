/**
 * Interface Contract: Comprehensive Egyptian Insurance Payors & Plans
 * Feature: 041-egypt-insurance-providers
 */

import { z } from 'zod';

export const InsurancePlanCategorySchema = z.enum([
  'VIP',
  'Gold',
  'Silver',
  'Standard',
  'Syndicate',
]);
export type InsurancePlanCategory = z.infer<typeof InsurancePlanCategorySchema>;

export const InsurancePayorTypeSchema = z.enum([
  'Insurance',
  'TPA',
  'Syndicate',
  'Corporate',
  'Government',
]);
export type InsurancePayorType = z.infer<typeof InsurancePayorTypeSchema>;

export const InsurancePlanDefinitionSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  category: InsurancePlanCategorySchema.optional(),
});
export type InsurancePlanDefinition = z.infer<typeof InsurancePlanDefinitionSchema>;

export const InsurancePayorDefinitionSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  type: InsurancePayorTypeSchema,
  plans: z.array(InsurancePlanDefinitionSchema),
  hotline: z.string().optional(),
  code: z.string().optional(),
  notes: z.string().optional(),
});
export type InsurancePayorDefinition = z.infer<typeof InsurancePayorDefinitionSchema>;

/**
 * Server Action Contract: getInsurancePayorsAction
 */
export const GetInsurancePayorsResponseSchema = z.object({
  success: z.boolean(),
  payors: z.array(InsurancePayorDefinitionSchema),
});
export type GetInsurancePayorsResponse = z.infer<typeof GetInsurancePayorsResponseSchema>;

/**
 * Public functions exported by system-insurances
 */
export interface SystemInsuranceFunctionsContract {
  getInsurancePayorNames: () => string[];
  getPlansForPayor: (payorName: string) => InsurancePlanDefinition[];
}
