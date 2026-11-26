import { FOOD_RECALL_COPY_AR, type FoodRecallCopy } from './food-recall.ar';

export const FOOD_RECALL_COPY_EN: FoodRecallCopy = {
  scopes: {
    '24-h': '24-Hour Recall (1 Day)',
    '72-h': '72-Hour Recall (3 Days)',
    '1-week': '1-Week Recall (7 Days)',
    custom: 'Custom Scope Recall',
  },

  scopesShort: {
    '24-h': '24-h',
    '72-h': '72-h',
    '1-week': '1-wk',
    custom: 'Custom',
  },

  mealSlots: {
    breakfast: 'Breakfast',
    snack_1: 'Morning Snack',
    lunch: 'Lunch',
    snack_2: 'Afternoon Snack',
    dinner: 'Dinner',
    snack_3: 'Late Night Snack',
    other: 'Other Meal',
  },

  preparationMethods: {
    raw: 'Fresh / Raw',
    boiled: 'Boiled',
    grilled: 'Grilled',
    baked: 'Baked / Roasted',
    cooked_in_oil_or_ghee: 'Cooked in Oil/Ghee',
    fried: 'Pan Fried',
    deep_fried: 'Deep Fried',
    ready_made: 'Ready-made / Packaged',
    unspecified: 'Unspecified',
  },

  defectCategories: {
    macronutrient_imbalance: 'Macronutrient Imbalance',
    excess_added_sugars: 'Excess Added Sugars',
    unhealthy_fats_and_frying: 'Unhealthy Fats & Frying',
    micronutrient_and_fiber_deficit: 'Fiber & Micronutrient Deficit',
    meal_timing_and_structure: 'Meal Timing & Structure',
    hydration_and_beverages: 'Hydration & Beverages',
  },

  severities: {
    high: 'High Impact',
    moderate: 'Moderate Impact',
    low: 'Low Impact',
  },

  table: {
    title: 'Dietary Food Recalls Ledger',
    description: 'Longitudinal ledger of patient dietary recalls collected across clinical forms',
    dateRange: 'Date Range',
    scope: 'Scope',
    status: 'Status',
    avgCalories: 'Avg Calories',
    macroSplit: 'Macro Split (P/C/F)',
    actions: 'Actions',
    emptyTitle: 'No Food Recalls Found',
    emptyDescription: 'No food recall records have been submitted for this patient yet.',
    viewDocument: 'View Clinical Report',
    reviewStatus: 'Review Status',
    pinAction: 'Pin to Medical Dossier',
    unpinAction: 'Unpin from Dossier',
    pinnedBadge: 'Pinned',
  },

  filters: {
    allScopes: 'All Scopes',
    allStatuses: 'All Statuses',
    searchPlaceholder: 'Search recalls...',
    scopeLabel: 'Recall Scope',
    statusLabel: 'Clinical Status',
    dateFrom: 'Date From',
    dateTo: 'Date To',
    reset: 'Reset Filters',
  },

  modal: {
    title: 'Food Recall Clinical Report',
    printButton: 'Print Report',
    closeButton: 'Close',
    patientCode: 'Patient Code',
    coverage: 'Coverage',
    recordedDays: 'Recorded Days',
    dayPrefix: 'Day',
    weekday: 'Weekday',
    weekend: 'Weekend',
    dailyTotals: 'Daily Totals',
    calories: 'kcal',
    protein: 'Protein',
    carbs: 'Carbs',
    fat: 'Fat',
    fiber: 'Fiber',
    water: 'Water',
    eatingWindow: 'Eating Window',
    overnightFast: 'Overnight Fast',
    nocturnalCalories: 'Nocturnal Calories',
    overallAveragesTitle: 'Longitudinal Averages',
    defectsTitle: 'Identified Nutritional Defects',
    swapsTitle: 'Proposed Nutritional Swaps & Fixes',
    qualityFlagsTitle: 'Data Quality Observations',
    summaryTitle: 'Clinical Analysis Summary',
    itemsList: 'Consumed Items',
    quantity: 'Quantity',
    estimatedGrams: 'Est. Grams',
    preparation: 'Preparation',
  },

  pinnedCard: {
    cardTitle: 'Pinned Dietary Food Recall',
    cardSubtitle: 'Summary of the representative dietary pattern pinned to the medical chart by the clinical dietitian',
    pinnedBy: 'Pinned by',
    pinnedAt: 'Pinned on',
    unpinButton: 'Unpin Recall',
    unpinConfirmTitle: 'Unpin this food recall from the medical dossier?',
    unpinConfirmDesc: 'This will remove the summary from the medical chart view. The full record remains safely archived in the assessments ledger.',
    cancel: 'Cancel',
    confirm: 'Confirm Unpin',
    noPinnedTitle: 'No Pinned Food Recall',
    noPinnedDesc: 'You can pin any approved food recall from the assessments ledger to display its representative summary here during consultations.',
    goToRecalls: 'Go to Assessments Ledger',
    avgDailyTitle: 'Typical Daily Averages',
    topDefectsTitle: 'Key Approved Nutritional Insights',
  },

  units: {
    kcal: 'kcal',
    grams: 'g',
    liters: 'L',
    pct: '%',
  },

  macroDistribution: {
    title: 'Macronutrient Split (P / C / F)',
    formula: 'of total daily energy intake',
  },

  messages: {
    pinSuccess: 'Food recall successfully pinned to medical dossier',
    unpinSuccess: 'Food recall unpinned from medical dossier',
    pinError: 'Failed to pin food recall to dossier',
    unpinError: 'Failed to unpin food recall',
    approvedOnlyError: 'Only approved food recalls can be pinned to the medical dossier',
  },
};

export function getFoodRecallCopy(locale: 'ar' | 'en' = 'ar'): FoodRecallCopy {
  return locale === 'en' ? FOOD_RECALL_COPY_EN : FOOD_RECALL_COPY_AR;
}
