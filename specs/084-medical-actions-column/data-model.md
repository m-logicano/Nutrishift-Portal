# Phase 1: Data Model & Schema Specification

**Feature**: `084-medical-actions-column`  
**Date**: 2026-11-19  
**Status**: Completed  

---

## 1. Domain Entities & Type Definitions

### 1.1 Medical Dossier Section Keys
Defines the canonical set of clinical cards within the "البيانات الطبية" child tab:

```typescript
export const MEDICAL_DOSSIER_SECTIONS = [
  'clinical',            // السجل الطبي والإكلينيكي العام
  'eatingBehavior',      // سلوكيات ونمط تناول الطعام
  'dietaryPreferences',  // التفضيلات والرغبات الغذائية
  'weightHistory',       // تاريخ وتجارب الدايت والوزن
  'lifestyleActivity',   // النشاط البدني ونمط الحياة
  'familyHistory',       // التاريخ العائلي والأمراض الوراثية
] as const;

export type MedicalDossierSectionKey = (typeof MEDICAL_DOSSIER_SECTIONS)[number];
```

### 1.2 Proposed Clinical Action Schema (Enriched)
Enriches the existing `ProposedClinicalAction` domain entity with the optional `targetSection` attribute:

```typescript
import { z } from 'zod';
import {
  ClinicalActionCategorySchema,
  ClinicalActionTypeSchema,
} from '@/modules/clinical-actions/domain/clinical-action.types';

export const MedicalDossierSectionKeySchema = z.enum(MEDICAL_DOSSIER_SECTIONS);

export const ProposedClinicalActionSchema = z.object({
  ruleId: z.string().min(1),
  ruleName: z.string().min(1),
  category: ClinicalActionCategorySchema,
  actionType: ClinicalActionTypeSchema,
  titleAr: z.string().min(1),
  titleEn: z.string().min(1),
  descriptionAr: z.string().min(1),
  descriptionEn: z.string().min(1),
  dietaryTags: z.array(z.string()).default([]),
  severity: z.enum(['advisory', 'important', 'critical']),
  matchedCondition: z.string().min(1),
  targetSection: MedicalDossierSectionKeySchema.optional(),
});

export type ProposedClinicalAction = z.infer<typeof ProposedClinicalActionSchema>;
```

---

## 2. Section Resolution & Mapping Matrix

| Section Key | Arabic Section Title | Primary Trigger Condition Fields | Rule Category Mappings | Baseline Seed Rules Mapped |
|---|---|---|---|---|
| `clinical` | السجل الطبي والإكلينيكي العام | `medicalHistory`, `allergies`, `medications`, `surgicalHistory`, `clinicalConditionTags` | `medical_condition`, `allergy` | `rule-ibs-low-fodmap`, `rule-active-allergies-exclusion` |
| `eatingBehavior` | سلوكيات ونمط تناول الطعام | `eatingBehavior.earlyHunger`, `eatingBehavior.emotionalEating`, `eatingBehavior.mealsPerDay`, `eatingBehavior.*` | `eating_behavior` | `rule-early-hunger-volumetric`, `rule-emotional-eating-support` |
| `dietaryPreferences` | التفضيلات والرغبات الغذائية | `dietaryPreferences.breadlessMealsFeasible`, `dietaryPreferences.dislikedFoods`, `dietaryPreferences.*` | `dietary_preference` | Dynamic rules matching dietary preferences |
| `weightHistory` | تاريخ وتجارب الدايت والوزن | `weightHistory.*`, `latestVitals.bmi`, `targetWeightKg` | `anthropometry` | `rule-underweight-caloric-density` |
| `lifestyleActivity` | النشاط البدني ونمط الحياة | `lifestyleActivity.dailyActivityLevel`, `lifestyleActivity.exercisesRegularly`, `lifestyleActivity.*` | `lifestyle` | `rule-sedentary-neat-elevation` |
| `familyHistory` | التاريخ العائلي والأمراض الوراثية | `familyHistory.familyHasChronicDiseases`, `familyHistory.familyDiseaseNature`, `familyHistory.*` | `family_history` | Dynamic rules matching family chronic risks |

---

## 3. UI Presentation Models & Localization Schema

### 3.1 Patient Profile Copy Dictionary (`dossier.sectionActions`)
```typescript
export interface SectionActionsCopy {
  readonly columnTitle: string;
  readonly columnSubtitle: string;
  readonly noActionsTitle: string;
  readonly noActionsDescription: string;
  readonly activeCountBadge: (count: number) => string;
  readonly conditionPrefix: string;
  readonly tagsPrefix: string;
  readonly severities: {
    readonly advisory: string;
    readonly important: string;
    readonly critical: string;
  };
}
```

### 3.2 Component Prop Contracts
```typescript
export interface SectionProposedActionsColumnProps {
  readonly actions: ProposedClinicalAction[];
  readonly locale?: AdminUiLocale;
  readonly copy?: SectionActionsCopy;
}

export interface PatientDossierSectionCardProps {
  readonly title: string;
  readonly subtitle: string;
  readonly icon: React.ReactElement;
  readonly tone: DossierHeaderTone;
  readonly badge?: React.ReactElement;
  readonly defaultOpen?: boolean;
  readonly collapseLabel?: string;
  readonly expandLabel?: string;
  readonly actionsColumn?: React.ReactNode;
  readonly children: React.ReactNode;
}
```
