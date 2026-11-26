# Phase 1: Data Model & Schema Specification

**Feature**: `085-food-recall-system`  
**Date**: 2026-11-20  
**Status**: Completed  

---

## 1. Domain Entities & Zod Schema Architecture

The data architecture is structured as a **Two-Tier Model**:
- **Tier 1 (`UnifiedFoodRecallAnalysis`)**: Comprehensive, longitudinal multi-day analysis stored in MariaDB `patient_assessments.sections_json` (~15–35 KB).
- **Tier 2 (`PinnedFoodRecallSnapshot`)**: Compact, human-verified clinical summary stored in ERPNext `PatientDoc.custom_pinned_food_recall_json` (<1 KB).

```
┌────────────────────────────────────────────────────────────────────────┐
│ TIER 1: UnifiedFoodRecallAnalysis (MariaDB: patient_assessments)        │
│                                                                        │
│ ┌──────────────┐   ┌─────────────────┐   ┌───────────────────────────┐ │
│ │  recallMeta  │   │  overallAverages│   │    clinicalAssessment     │ │
│ │ • scope      │   │ • avgCalories   │   │ • nutritionalDefects[]    │ │
│ │ • dates      │   │ • macroSplitPct │   │ • proposedSwaps[]         │ │
│ │ • coverage   │   │ • avgFiber/Water│   │ • clinicalTargets         │ │
│ └──────────────┘   └─────────────────┘   └───────────────────────────┘ │
│                                                                        │
│ ┌────────────────────────────────────────────────────────────────────┐ │
│ │ recallDays[] (1..N days)                                           │ │
│ │  ├── date, dayType (weekday | weekend), isRecorded                 │ │
│ │  ├── dailyTotals (calories, protein, carbs, netCarbs, fat, fiber)  │ │
│ │  ├── chronoMetrics (eatingWindowHours, overnightFastHours)         │ │
│ │  └── meals[] (breakfast, snack_1, lunch, snack_2, dinner, snack_3) │ │
│ │       └── items[] (grams, preparationMethod, macros, exchanges)   │ │
│ └────────────────────────────────────────────────────────────────────┘ │
└────────────────────────────────────┬───────────────────────────────────┘
                                     │
                     Dietitian Reviews & Approves
                     Clicks "Pin to Medical Dossier"
                                     │
                                     ▼
┌────────────────────────────────────────────────────────────────────────┐
│ TIER 2: PinnedFoodRecallSnapshot (ERPNext: PatientDoc)                 │
│                                                                        │
│ • assessmentId (UUID link)        • recordedDays                       │
│ • recallScope (24-h/72-h/1-wk)    • avgCaloriesKcal                    │
│ • dateRange ("15-17 Nov 2026")    • macroSplitPct (P% / C% / F%)       │
│ • topDefects (max 3 strings)      • pinnedBy, pinnedAt                 │
└────────────────────────────────────────────────────────────────────────┘
```

---

## 2. Detailed Zod Schemas

### 2.1 Scope & Scalar Enums

```typescript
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
```

### 2.2 Nutritional Calculations & Items

```typescript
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
  eatingWindowHours: z.number().nonnegative().max(24).optional(),
  overnightFastHours: z.number().nonnegative().max(24).optional(),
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
```

### 2.3 Assessment & Clinical Evaluation

```typescript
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
```

### 2.4 Tier 1: Unified Food Recall Analysis (Full Document)

```typescript
export const RecallMetaSchema = z.object({
  recallId: z.string().uuid(),
  recallScope: FoodRecallScopeSchema,
  totalDays: z.number().int().min(1).max(31),
  recordedDays: z.number().int().nonnegative(),
  coveragePct: z.number().min(0).max(100),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  collectedVia: z.enum(['fillout', 'tally', 'internal', 'manual_entry']).default('fillout'),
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
```

### 2.5 Tier 2: Pinned Food Recall Snapshot (Dossier Card)

```typescript
export const PinnedFoodRecallSnapshotSchema = z.object({
  assessmentId: z.string().uuid(),
  recallScope: FoodRecallScopeSchema,
  dateRange: z.string().min(1), // e.g. "15-17 Nov 2026"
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
  pinnedAt: z.string().min(1), // ISO 8601
});
export type PinnedFoodRecallSnapshot = z.infer<typeof PinnedFoodRecallSnapshotSchema>;
```

---

## 3. Database Schema Extensions

### 3.1 MariaDB Migration (`036-food-recall-extensions.sql`)

```sql
-- Migration 036: Multi-Scope Food Recall Extensions
-- Extends patient_assessments to index recall_scope for ultra-fast filtering

ALTER TABLE patient_assessments
  ADD COLUMN recall_scope VARCHAR(16) DEFAULT NULL
  COMMENT 'Food recall scope: 24-h, 72-h, 1-week, custom. NULL for non-recall assessments.';

-- Index for scoped filtering on patient profile
CREATE INDEX idx_patient_assessments_recall_scope
  ON patient_assessments (patient_id, assessment_type, recall_scope, submitted_at);
```

### 3.2 ERPNext Schema Provisioning

| DocType | Field Name | Type | Label (AR) | Label (EN) | Storage Limit |
|---|---|---|---|---|---|
| `Patient` | `custom_pinned_food_recall_json` | Small Text | ملخص استدعاء الوجبات المثبت | Pinned Food Recall Summary | 65,535 chars (actual payload < 1,000 chars) |

---

## 4. State Transitions & Governance Lifecycle

```
[External Webhook / Staff Entry]
           │
           ▼
     [Submitted] ───────────────┐
           │                     │
      Staff Reviews              │ Parsing / Schema Error
           │                     ▼
           ▼                [Conflict]
      [In_Review]
           │
      Staff Approves
           │
           ▼
      [Approved] ◄─── ONLY Status Eligible for Pinning
           │
     ┌─────┴───────────────────────┐
     │                             │
     ▼                             ▼
[Pinned to Dossier]          [Archived]
(Writes Tier 2 to ERPNext)
```

- **Optimistic Concurrency**: Any review status transition or pinning action passes `expectedVersion: number`. If `version` does not match, MariaDB update fails and action throws `AssessmentConflictError`.
- **Pinning Precondition**: `status === 'Approved'`. Attempting to pin an assessment in `Submitted`, `In_Review`, or `Conflict` throws an immediate `Error("Only approved food recalls can be pinned to the medical dossier")`.
