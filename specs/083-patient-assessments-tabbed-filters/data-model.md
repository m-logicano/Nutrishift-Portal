# Phase 1 Data Model: 083-patient-assessments-tabbed-filters

**Feature**: Patient Clinical Assessments 3 Tabbed View Modes & Filters Toolbar  
**Date**: 2026-11-19  
**Status**: Completed  

---

## 1. Domain Entities & View State Schemas

### 1.1 Assessment View Mode
```typescript
export const AssessmentViewModeSchema = z.enum(['cards', 'ledger', 'timeline']);
export type AssessmentViewMode = z.infer<typeof AssessmentViewModeSchema>;
```

### 1.2 Assessment Filters State
```typescript
export const AssessmentFiltersStateSchema = z.object({
  searchQuery: z.string().default(''),
  assessmentType: z.enum(['all', 'intake', 'weekly_checkin', 'monthly_reassessment']).default('all'),
  status: z.enum(['all', 'Submitted', 'In_Review', 'Approved', 'Archived', 'Conflict']).default('all'),
  dateRange: z.enum(['all', 'last_30_days', 'last_90_days', 'this_year']).default('all'),
  onlyWithAlerts: z.boolean().default(false),
});

export type AssessmentFiltersState = z.infer<typeof AssessmentFiltersStateSchema>;
```

### 1.3 Computed Vitals & Trajectory Model
```typescript
export interface AssessmentVitalsTrajectory {
  readonly currentWeightKg: number | null;
  readonly previousWeightKg: number | null;
  readonly baselineWeightKg: number | null;
  readonly deltaPreviousKg: number | null; // e.g. -2.3
  readonly deltaBaselineKg: number | null; // e.g. -5.7
  readonly currentBmi: number | null;
  readonly bmiClassification: {
    readonly key: 'underweight' | 'normal' | 'overweight' | 'obese_1' | 'obese_2' | 'obese_3';
    readonly labelAr: string;
    readonly labelEn: string;
    readonly badgeColorClass: string;
  } | null;
  readonly targetWeightKg: number | null;
  readonly remainingToTargetKg: number | null;
}

export interface EnrichedAssessmentEntry extends PatientAssessmentLedgerEntry {
  readonly displayMeta: {
    readonly titleAr: string;
    readonly titleEn: string;
    readonly typeBadgeAr: string;
    readonly typeBadgeEn: string;
    readonly platformBadgeAr: string;
    readonly platformBadgeEn: string;
    readonly isExternal: boolean;
  };
  readonly trajectory: AssessmentVitalsTrajectory;
  readonly hasCriticalFlags: boolean;
  readonly flagSummary: readonly string[];
}
```

---

## 2. Validation & Filtering Rules

1. **Search Query Filtering**:
   - Case-insensitive substring match against:
     - `entry.id`
     - `entry.externalSubmissionId`
     - `entry.displayMeta.titleAr` / `titleEn`
     - `entry.staffNotes`
     - `entry.appointmentId`
2. **Date Range Filtering**:
   - `last_30_days`: `submittedAt >= now - 30 days`
   - `last_90_days`: `submittedAt >= now - 90 days`
   - `this_year`: `submittedAt.getFullYear() === currentYear`
3. **Alerts Filtering**:
   - Matches records where `hasChronicDiseases === true`, `hasMedications === true`, `hasAllergies === true`, or `warnings.length > 0`.
4. **Trajectory Derivation**:
   - Records sorted in ascending order by `submittedAt`.
   - Entry 0 is baseline.
   - For index $i > 0$: $\Delta \text{previous} = \text{weight}_i - \text{weight}_{i-1}$.
   - $\Delta \text{baseline} = \text{weight}_i - \text{weight}_0$.
