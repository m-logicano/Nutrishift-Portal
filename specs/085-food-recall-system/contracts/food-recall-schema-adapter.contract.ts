/**
 * Schema Adapter Contract: Food Recall DB-Driven Mapping
 * Feature: 085-food-recall-system
 */

import { z } from 'zod';
import type { IFormSchemaAdapter, SchemaAdapterContext, SchemaAdapterResult } from '@/config/forms/registry';
export type { FoodRecallScope, UnifiedFoodRecallAnalysis } from '@/modules/assessments/domain/food-recall.types';

/**
 * DB Definition stored inside `assessment_forms.form_schema_json`
 */
export const FoodRecallFormSchemaMappingSchema = z.object({
  schemaVersion: z.literal('food_recall_v1'),
  recallScope: z.enum(['24-h', '72-h', '1-week', 'custom']),
  totalExpectedDays: z.number().int().min(1).max(31),
  dayMappings: z.array(
    z.object({
      dayIndex: z.number().int().positive(),
      dateQuestionId: z.string().optional(),
      mealMappings: z.record(
        z.string(), // e.g. 'breakfast'
        z.object({
          timeQuestionId: z.string().optional(),
          itemsQuestionId: z.string(), // raw text or structured items
          waterQuestionId: z.string().optional(),
        })
      ),
    })
  ),
  overallAveragesQuestionId: z.string().optional(),
  clinicalSummaryQuestionId: z.string().optional(),
});

export type FoodRecallFormSchemaMapping = z.infer<typeof FoodRecallFormSchemaMappingSchema>;

export interface IFoodRecallSchemaAdapter extends IFormSchemaAdapter {
  readonly adapterKey: 'food_recall_v1';
  adapt(context: SchemaAdapterContext): Promise<SchemaAdapterResult>;
}

export interface ISanitizeRecallJsonService {
  sanitize(rawPayload: string | unknown): {
    repairedJson: string;
    wasRepaired: boolean;
    repairsApplied: string[];
  };
}
