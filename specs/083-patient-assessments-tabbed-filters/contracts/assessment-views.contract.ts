/**
 * Contract: Patient Assessments View Modes & Filters
 * Feature: 083-patient-assessments-tabbed-filters
 */

import { z } from 'zod';
import type { AdminUiLocale } from '@/config/locale';
import type {
  AppointmentAssessmentDispatch,
  PatientAssessmentLedgerEntry,
} from '@/modules/assessments/domain/assessment.types';

export const AssessmentViewModeSchema = z.enum(['cards', 'ledger', 'timeline']);
export type AssessmentViewMode = z.infer<typeof AssessmentViewModeSchema>;

export const AssessmentDateRangeFilterSchema = z.enum([
  'all',
  'last_30_days',
  'last_90_days',
  'this_year',
]);
export type AssessmentDateRangeFilter = z.infer<typeof AssessmentDateRangeFilterSchema>;

export const AssessmentFiltersStateSchema = z.object({
  searchQuery: z.string().default(''),
  assessmentType: z.enum(['all', 'intake', 'weekly_checkin', 'monthly_reassessment']).default('all'),
  status: z.enum(['all', 'Submitted', 'In_Review', 'Approved', 'Archived', 'Conflict']).default('all'),
  dateRange: AssessmentDateRangeFilterSchema.default('all'),
  onlyWithAlerts: z.boolean().default(false),
});
export type AssessmentFiltersState = z.infer<typeof AssessmentFiltersStateSchema>;

export interface BmiCategory {
  readonly key: 'underweight' | 'normal' | 'overweight' | 'obese_1' | 'obese_2' | 'obese_3';
  readonly label: string;
  readonly badgeClass: string;
}

export interface AssessmentTrajectory {
  readonly deltaPreviousKg: number | null;
  readonly deltaBaselineKg: number | null;
  readonly bmiCategory: BmiCategory | null;
  readonly targetWeightKg: number | null;
  readonly remainingToTargetKg: number | null;
}

export interface FormDisplayMetadata {
  readonly title: string;
  readonly typeBadge: string;
  readonly platformBadge: string;
  readonly isExternal: boolean;
}

export interface EnrichedPatientAssessment extends PatientAssessmentLedgerEntry {
  readonly displayMeta: FormDisplayMetadata;
  readonly trajectory: AssessmentTrajectory;
  readonly alertTags: readonly string[];
}

export interface PatientAssessmentsToolbarProps {
  readonly activeViewMode: AssessmentViewMode;
  readonly onViewModeChange: (mode: AssessmentViewMode) => void;
  readonly filters: AssessmentFiltersState;
  readonly onFiltersChange: (filters: AssessmentFiltersState) => void;
  readonly onResetFilters: () => void;
  readonly totalCount: number;
  readonly filteredCount: number;
  readonly locale: AdminUiLocale;
}

export interface PatientAssessmentsViewProps {
  readonly assessments: readonly EnrichedPatientAssessment[];
  readonly patientId: string;
  readonly locale: AdminUiLocale;
  readonly onOpenPeek?: (assessment: EnrichedPatientAssessment) => void;
}

export interface PatientAssessmentsPanelProps {
  readonly patientId: string;
  readonly patientName?: string | null;
  readonly patientPhone?: string | null;
  readonly assessments: readonly PatientAssessmentLedgerEntry[];
  readonly dispatches: readonly AppointmentAssessmentDispatch[];
  readonly locale?: AdminUiLocale;
}
