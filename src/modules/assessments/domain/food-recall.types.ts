import { z } from 'zod';

export const FoodRecallScopeSchema = z.enum([
  '24-h',
  '72-h',
  '1-week',
  'custom',
]);
export type FoodRecallScope = z.infer<typeof FoodRecallScopeSchema>;

export const DayTypeSchema = z.enum(['weekday', 'weekend']);
export type DayType = z.infer<typeof DayTypeSchema>;

export const MealSlotSchema = z.enum([
  'breakfast',
  'snack_1',
  'lunch',
  'snack_2',
  'dinner',
  'snack_3',
  'other',
]);
export type MealSlot = z.infer<typeof MealSlotSchema>;

export const MealStatusSchema = z.enum(['consumed', 'skipped', 'unrecorded']);
export type MealStatus = z.infer<typeof MealStatusSchema>;

export const PreparationMethodSchema = z.enum([
  'raw',
  'boiled',
  'grilled',
  'baked',
  'cooked_in_oil_or_ghee',
  'fried',
  'deep_fried',
  'ready_made',
  'unspecified',
]);
export type PreparationMethod = z.infer<typeof PreparationMethodSchema>;

export const FoodSourceSchema = z.enum([
  'homemade',
  'restaurant_or_takeout',
  'packaged',
  'unspecified',
]);
export type FoodSource = z.infer<typeof FoodSourceSchema>;

export const MacroTotalsSchema = z.object({
  caloriesKcal: z.number().nonnegative(),
  proteinG: z.number().nonnegative(),
  carbsG: z.number().nonnegative(),
  netCarbsG: z.number().nonnegative().optional(),
  fatG: z.number().nonnegative(),
  fiberG: z.number().nonnegative(),
  waterLiters: z.number().nonnegative().optional(),
});
export type MacroTotals = z.infer<typeof MacroTotalsSchema>;

export const FoodGroupExchangesSchema = z.object({
  starches: z.number().nonnegative().optional(),
  proteins: z.number().nonnegative().optional(),
  vegetables: z.number().nonnegative().optional(),
  fruits: z.number().nonnegative().optional(),
  dairy: z.number().nonnegative().optional(),
  fats: z.number().nonnegative().optional(),
});
export type FoodGroupExchanges = z.infer<typeof FoodGroupExchangesSchema>;

export const FoodItemSchema = z.object({
  rawText: z.string().min(1),
  nameAr: z.string().min(1),
  nameEn: z.string().min(1),
  quantity: z.number().nullable().optional(),
  unit: z.string().min(1),
  estimatedGrams: z.number().nonnegative(),
  isQuantityAssumed: z.boolean().default(false),
  preparationMethod: PreparationMethodSchema.default('unspecified'),
  source: FoodSourceSchema.default('unspecified'),
  estimatedMacros: MacroTotalsSchema,
  foodGroupExchanges: FoodGroupExchangesSchema.optional(),
  additivesOrNotes: z.array(z.string()).default([]),
});
export type FoodItem = z.infer<typeof FoodItemSchema>;

export const MealSchema = z.object({
  mealSlot: MealSlotSchema,
  mealLabelAr: z.string().min(1),
  mealLabelEn: z.string().min(1),
  time: z.string().nullable().optional(), // HH:MM
  status: MealStatusSchema.default('consumed'),
  mealTotals: MacroTotalsSchema,
  items: z.array(FoodItemSchema).default([]),
});
export type Meal = z.infer<typeof MealSchema>;

export const ChronoMetricsSchema = z.object({
  firstMealTime: z.string().optional(),
  lastMealTime: z.string().optional(),
  eatingWindowHours: z.number().nonnegative().max(24).optional(),
  overnightFastHours: z.number().nonnegative().max(24).optional(),
  nocturnalCaloriesKcal: z.number().nonnegative().optional(),
  nocturnalCaloriesPct: z.number().min(0).max(100).optional(),
});
export type ChronoMetrics = z.infer<typeof ChronoMetricsSchema>;

export const DayRecallSchema = z.object({
  dayIndex: z.number().int().positive(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  dayType: DayTypeSchema.default('weekday'),
  isRecorded: z.boolean().default(true),
  dailyTotals: MacroTotalsSchema,
  chronoMetrics: ChronoMetricsSchema.optional(),
  meals: z.array(MealSchema).default([]),
});
export type DayRecall = z.infer<typeof DayRecallSchema>;

export const NutritionalDefectCategorySchema = z.enum([
  'macronutrient_imbalance',
  'excess_added_sugars',
  'unhealthy_fats_and_frying',
  'micronutrient_and_fiber_deficit',
  'meal_timing_and_structure',
  'hydration_and_beverages',
]);
export type NutritionalDefectCategory = z.infer<typeof NutritionalDefectCategorySchema>;

export const NutritionalDefectSchema = z.object({
  category: NutritionalDefectCategorySchema,
  issue: z.string().min(1),
  evidenceFromLog: z.string().min(1),
  severity: z.enum(['high', 'moderate', 'low']),
});
export type NutritionalDefect = z.infer<typeof NutritionalDefectSchema>;

export const ProposedNutritionalFixSchema = z.object({
  targetMealOrHabit: z.string().min(1),
  currentChoice: z.string().min(1),
  recommendedSwap: z.string().min(1),
  clinicalRationale: z.string().min(1),
});
export type ProposedNutritionalFix = z.infer<typeof ProposedNutritionalFixSchema>;

export const ClinicalAssessmentSchema = z.object({
  identifiedNutritionalDefects: z.array(NutritionalDefectSchema).default([]),
  proposedNutritionalFixes: z.array(ProposedNutritionalFixSchema).default([]),
  clinicalTargets: z
    .object({
      dailyCaloriesTarget: z.number().optional(),
      proteinGTarget: z.number().optional(),
      fiberGTarget: z.number().optional(),
      waterLitersTarget: z.number().optional(),
    })
    .optional(),
  summaryOfAnalysis: z.string().min(1),
});
export type ClinicalAssessment = z.infer<typeof ClinicalAssessmentSchema>;

export const ClinicalDataQualitySchema = z.object({
  missingPortionItems: z.array(z.string()).default([]),
  missingTimestampsDays: z.array(z.number().int()).default([]),
  dietitianReviewFlags: z.array(z.string()).default([]),
});
export type ClinicalDataQuality = z.infer<typeof ClinicalDataQualitySchema>;

export const RecallMetaSchema = z.object({
  recallId: z.string().uuid(),
  recallScope: FoodRecallScopeSchema,
  totalDays: z.number().int().min(1).max(31),
  recordedDays: z.number().int().nonnegative(),
  coveragePct: z.number().min(0).max(100),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  collectedVia: z.enum(['fillout', 'tally', 'google_forms', 'internal', 'manual_entry']).default('fillout'),
});
export type RecallMeta = z.infer<typeof RecallMetaSchema>;

export const OverallAveragesSchema = z.object({
  recordedDaysCount: z.number().int().nonnegative(),
  avgDailyCaloriesKcal: z.number().nonnegative(),
  avgDailyProteinG: z.number().nonnegative(),
  avgDailyCarbsG: z.number().nonnegative(),
  avgDailyFatG: z.number().nonnegative(),
  avgDailyFiberG: z.number().nonnegative(),
  avgDailyWaterLiters: z.number().nonnegative().optional(),
  macroCalorieSplitPct: z.object({
    proteinPct: z.number().min(0).max(100),
    carbsPct: z.number().min(0).max(100),
    fatPct: z.number().min(0).max(100),
  }),
});
export type OverallAverages = z.infer<typeof OverallAveragesSchema>;

export const UnifiedFoodRecallAnalysisSchema = z.object({
  recallMeta: RecallMetaSchema,
  recallDays: z.array(DayRecallSchema).min(1),
  overallAverages: OverallAveragesSchema,
  clinicalAssessment: ClinicalAssessmentSchema,
  clinicalDataQuality: ClinicalDataQualitySchema.default({
    missingPortionItems: [],
    missingTimestampsDays: [],
    dietitianReviewFlags: [],
  }),
});
export type UnifiedFoodRecallAnalysis = z.infer<typeof UnifiedFoodRecallAnalysisSchema>;

export const PinnedFoodRecallSnapshotSchema = z.object({
  assessmentId: z.string().uuid(),
  recallScope: FoodRecallScopeSchema,
  dateRange: z.string().min(1),
  recordedDays: z.number().int().positive(),
  avgCaloriesKcal: z.number().nonnegative(),
  avgProteinG: z.number().nonnegative(),
  avgCarbsG: z.number().nonnegative(),
  avgFatG: z.number().nonnegative(),
  avgFiberG: z.number().nonnegative(),
  macroSplitPct: z.object({
    proteinPct: z.number().min(0).max(100),
    carbsPct: z.number().min(0).max(100),
    fatPct: z.number().min(0).max(100),
  }),
  topDefects: z.array(z.string()).max(3),
  overallGrade: z.enum(['good', 'needs_improvement', 'poor']).optional(),
  pinnedBy: z.string().min(1),
  pinnedAt: z.string().min(1),
});
export type PinnedFoodRecallSnapshot = z.infer<typeof PinnedFoodRecallSnapshotSchema>;
