import type { FoodRecallScope, MealSlot, NutritionalDefectCategory } from '@/modules/assessments/domain/food-recall.types';

export const FOOD_RECALL_CONFIG = {
  scopes: {
    '24-h': {
      id: '24-h' as FoodRecallScope,
      days: 1,
      minRecordedDays: 1,
    },
    '72-h': {
      id: '72-h' as FoodRecallScope,
      days: 3,
      minRecordedDays: 2,
    },
    '1-week': {
      id: '1-week' as FoodRecallScope,
      days: 7,
      minRecordedDays: 5,
    },
    custom: {
      id: 'custom' as FoodRecallScope,
      days: null,
      minRecordedDays: 1,
    },
  } as const,

  mealSlotsOrder: [
    'breakfast',
    'snack_1',
    'lunch',
    'snack_2',
    'dinner',
    'snack_3',
    'other',
  ] as const satisfies readonly MealSlot[],

  chrono: {
    nocturnalHourCutoff: 20, // 8:00 PM local clinic time
    recommendedFastingHours: 12,
    optimalEatingWindowHours: 12,
  } as const,

  macroRangesPct: {
    protein: { min: 15, max: 35, optimal: 25 },
    carbs: { min: 40, max: 60, optimal: 50 },
    fat: { min: 20, max: 35, optimal: 25 },
  } as const,

  defectCategories: [
    'macronutrient_imbalance',
    'excess_added_sugars',
    'unhealthy_fats_and_frying',
    'micronutrient_and_fiber_deficit',
    'meal_timing_and_structure',
    'hydration_and_beverages',
  ] as const satisfies readonly NutritionalDefectCategory[],

  severityStyles: {
    high: 'bg-rose-50 text-rose-700 border-rose-200 ring-rose-500/20',
    moderate: 'bg-amber-50 text-amber-800 border-amber-200 ring-amber-500/20',
    low: 'bg-sky-50 text-sky-800 border-sky-200 ring-sky-500/20',
  } as const,

  scopeStyles: {
    '24-h': 'bg-teal-50 text-teal-800 border-teal-200',
    '72-h': 'bg-emerald-50 text-emerald-800 border-emerald-200',
    '1-week': 'bg-indigo-50 text-indigo-800 border-indigo-200',
    custom: 'bg-slate-100 text-slate-700 border-slate-200',
  } as const,

  gradeStyles: {
    good: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    needs_improvement: 'bg-amber-50 text-amber-800 border-amber-200',
    poor: 'bg-rose-50 text-rose-800 border-rose-200',
  } as const,

  routes: {
    patientProfileSection: (patientId: string, section = 'assessments'): string =>
      `/admin/patients/${encodeURIComponent(patientId)}?section=${section}`,
  },

  api: {
    recalls: (patientId: string): string =>
      `/api/admin/patients/${encodeURIComponent(patientId)}/recalls`,
    recallDocument: (patientId: string, assessmentId: string): string =>
      `/api/admin/patients/${encodeURIComponent(patientId)}/recalls/${encodeURIComponent(assessmentId)}`,
  },
} as const;
