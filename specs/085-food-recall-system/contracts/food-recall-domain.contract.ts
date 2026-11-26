/**
 * Domain Contract: Food Recall Types & Schemas
 * Feature: 085-food-recall-system
 */

export {
  FoodRecallScopeSchema,
  UnifiedFoodRecallAnalysisSchema,
  PinnedFoodRecallSnapshotSchema,
  type FoodRecallScope,
  type UnifiedFoodRecallAnalysis,
  type PinnedFoodRecallSnapshot,
  type DayRecall,
  type Meal,
  type FoodItem,
  type MacroTotals,
  type ChronoMetrics,
  type NutritionalDefect,
  type ProposedNutritionalFix,
} from '@/modules/assessments/domain/food-recall.types';

export interface IFoodRecallSummaryRow {
  readonly id: string; // assessment UUID
  readonly submittedAt: string;
  readonly scope: FoodRecallScope;
  readonly dateRange: string;
  readonly status: 'Submitted' | 'In_Review' | 'Approved' | 'Archived' | 'Conflict';
  readonly avgCaloriesKcal: number;
  readonly proteinPct: number;
  readonly carbsPct: number;
  readonly fatPct: number;
  readonly isPinned: boolean;
  readonly version: number;
}

export interface IFoodRecallFilters {
  readonly scope: FoodRecallScope | 'all';
  readonly status: 'all' | 'Submitted' | 'In_Review' | 'Approved' | 'Archived';
  readonly dateFrom?: string;
  readonly dateTo?: string;
  readonly searchQuery?: string;
}

export interface IFoodRecallDocumentPayload {
  readonly assessmentId: string;
  readonly patientId: string;
  readonly patientName: string;
  readonly analysis: UnifiedFoodRecallAnalysis;
  readonly isPinned: boolean;
  readonly status: string;
  readonly version: number;
}
