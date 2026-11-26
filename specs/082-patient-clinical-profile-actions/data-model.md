# Data Model: Patient Clinical Profile Marley Mapping & Proposed Actions Engine

**Feature**: `082-patient-clinical-profile-actions`  
**Date**: 2026-11-18  
**Status**: Completed (Phase 1)

---

## 1. Storage Boundaries & Entity Ownership

| System | Role | Entities / Tables |
|---|---|---|
| **ERPNext Marley HMS** (Single Source of Truth) | Authoritative Patient EHR, Clinical History, Grouped Nutrition Sections, InBody/Vitals, Notes | • `Patient`<br>• `Patient Allergy`<br>• `Vital Signs`<br>• `Patient Assessment`<br>• `Patient Assessment Template` |
| **Portal MariaDB** | Assessment Ingestion Staging, Review Audit, Forms Catalog, Assignment Rules, Action Rules | • `patient_assessments`<br>• `assessment_forms`<br>• `assessment_assignment_rules`<br>• `clinical_action_rules` (NEW) |

---

## 2. ERPNext Marley HMS `Patient` Schema Extensions

### 2.1 Standard Native Marley Fields Utilized (Zero New Fields)

```typescript
// Standard ERPNext fields mapped directly during approved assessment sync
export interface StandardPatientEhrFields {
  medical_history?: string | null;     // Chronic diseases summary
  medication?: string | null;          // Active medications and chronic herbs
  allergies?: string | null;           // Known allergies summary
  surgical_history?: string | null;    // Past surgical procedures
  tobacco_current_use?: string | null; // Smoking status (e.g. "مدخن", "غير مدخن")
  occupation?: string | null;          // Occupation and workplace activity
  other_risk_factors?: string | null;  // Sleep issues, severe stress, emotional eating notes
  marital_status?: string | null;      // Marital status
}
```

### 2.2 Curated ERPNext Custom Fields on `Patient`

| Fieldname | Fieldtype | Label | Options / Values | Purpose |
|---|---|---|---|---|
| `custom_clinical_condition_tags` | Small Text | Clinical Condition Tags | Comma-separated | E.g., `IBS, Renal, Anemia, Diabetes, Hypertension` |
| `custom_early_hunger_flag` | Check | Early Postprandial Hunger (<2h) | `0` or `1` | High-priority clinical trigger for volumetric diet |
| `custom_target_weight_kg` | Float | Target Weight (kg) | Precision: 1 | Target weight entered by patient/dietitian |
| `custom_eating_behavior_json` | Long Text | Eating Behavior Profile | JSON | Structured eating habits and meal routines |
| `custom_dietary_preferences_json` | Long Text | Dietary Preferences | JSON | Likes, dislikes, cravings, breadless meals |
| `custom_weight_history_json` | Long Text | Weight & Diet History | JSON | Childhood trends, high/low, previous diet attempts |
| `custom_lifestyle_activity_json` | Long Text | Lifestyle & Physical Activity | JSON | Activity level, exercise frequency, work nature |
| `custom_family_clinical_history_json` | Long Text | Family Clinical History | JSON | Family chronic diseases & weight trends |
| `custom_extra_clinical_fields_json` | Long Text | Extra Clinical Attributes | JSON | Dynamic overflow for future/custom form questions |

---

## 3. Grouped Clinical Section Schemas (Zod Contracts)

### 3.1 Eating Behavior Section (`custom_eating_behavior_json`)

```typescript
export const PatientEatingBehaviorSchema = z.object({
  earlyHunger: z.enum(['yes', 'no', 'unknown']).default('unknown'),
  earlyHungerNotes: z.string().optional(),
  emotionalEating: z.string().optional(), // e.g. "لما بزعل باكل اكتر", "لما بزعل نفسي بتتسد"
  mealsPerDay: z.number().int().min(1).max(12).optional(),
  waterLitersPerDay: z.number().min(0).max(20).optional(),
  fastFoodFrequency: z.string().optional(),
  sodaFrequency: z.string().optional(),
  caffeineCupsPerDay: z.number().min(0).max(30).optional(),
  sweetsOrSavory: z.enum(['sweets', 'savory', 'both', 'none']).optional(),
  appetiteType: z.string().optional(),
});
export type PatientEatingBehavior = z.infer<typeof PatientEatingBehaviorSchema>;
```

### 3.2 Dietary Preferences Section (`custom_dietary_preferences_json`)

```typescript
export const PatientDietaryPreferencesSchema = z.object({
  favoriteVegetables: z.string().optional(),
  favoriteProteins: z.string().optional(),
  favoriteDairy: z.string().optional(),
  favoriteDrinks: z.string().optional(),
  dislikedFoods: z.string().optional(),
  sweetsCravings: z.string().optional(),
  breadlessMealsFeasible: z.array(z.string()).default([]), // from 4oY5 & pV6X
  breadlessMealRoutine: z.string().optional(),
});
export type PatientDietaryPreferences = z.infer<typeof PatientDietaryPreferencesSchema>;
```

### 3.3 Weight & Diet History Section (`custom_weight_history_json`)

```typescript
export const PatientWeightHistorySchema = z.object({
  childhoodWeightTrend: z.string().optional(), // e.g. "نحيف", "متوسط", "سمين"
  lastYearWeightKg: z.number().optional(),
  highestWeightKg: z.number().optional(),
  lowestWeightKg: z.number().optional(),
  weightGainOnset: z.string().optional(),
  previousDietAttemptsCount: z.number().int().min(0).optional(),
  previousDietDuration: z.string().optional(),
  previousDietWeightLostKg: z.number().optional(),
  previousDietMethod: z.string().optional(),
});
export type PatientWeightHistory = z.infer<typeof PatientWeightHistorySchema>;
```

### 3.4 Lifestyle & Activity Section (`custom_lifestyle_activity_json`)

```typescript
export const PatientLifestyleActivitySchema = z.object({
  exercisesRegularly: z.boolean().default(false),
  exerciseFrequencyPerWeek: z.number().min(0).max(14).optional(),
  dailyActivityLevel: z.string().optional(), // e.g. "خامل", "قليل الحركة", "نشط"
  workNature: z.string().optional(),        // e.g. "قاعد على مكتب", "حركة بسيطة"
  sleepQualityIssues: z.string().optional(),
  severeStressOrDepression: z.string().optional(),
});
export type PatientLifestyleActivity = z.infer<typeof PatientLifestyleActivitySchema>;
```

### 3.5 Family Clinical History Section (`custom_family_clinical_history_json`)

```typescript
export const PatientFamilyClinicalHistorySchema = z.object({
  familyHasChronicDiseases: z.boolean().default(false),
  familyDiseaseNature: z.string().optional(),
  familyWeightTrend: z.string().optional(), // e.g. "متوسط", "سمين"
  familyAverageWeightKg: z.number().optional(),
});
export type PatientFamilyClinicalHistory = z.infer<typeof PatientFamilyClinicalHistorySchema>;
```

---

## 4. MariaDB Schema Migration: `clinical_action_rules`

```sql
-- Migration 037: Clinical Action Rules Engine (Feature 082)
CREATE TABLE IF NOT EXISTS clinical_action_rules (
  id VARCHAR(64) PRIMARY KEY,
  rule_name VARCHAR(160) NOT NULL,
  category ENUM('medical_condition', 'eating_behavior', 'anthropometry', 'lifestyle', 'allergy') NOT NULL,
  target_condition_code VARCHAR(64) NOT NULL,
  condition_logic_json JSON NOT NULL,
  action_type ENUM('dietary_protocol', 'allergen_exclusion', 'caloric_density', 'lifestyle_modification') NOT NULL,
  action_title_ar VARCHAR(255) NOT NULL,
  action_title_en VARCHAR(255) NOT NULL,
  action_description_ar TEXT NOT NULL,
  action_description_en TEXT NOT NULL,
  dietary_tags_json JSON NOT NULL,
  severity ENUM('advisory', 'important', 'critical') NOT NULL DEFAULT 'advisory',
  priority INT NOT NULL DEFAULT 100,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  updated_by VARCHAR(140) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_rule_active_prio (is_active, priority),
  INDEX idx_rule_category (category)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

---

## 5. Clinical Action Rule Logic AST

```typescript
export const ConditionRuleLogicSchema = z.object({
  field: z.string().min(1), // e.g. 'eating_behavior.earlyHunger', 'vitals.bmi', 'conditions'
  operator: z.enum(['eq', 'neq', 'gt', 'gte', 'lt', 'lte', 'contains', 'in', 'truthy']),
  value: z.union([z.string(), z.number(), z.boolean(), z.array(z.string())]).optional(),
});

export const ClinicalActionRuleSchema = z.object({
  id: z.string().min(1),
  ruleName: z.string().min(1),
  category: z.enum(['medical_condition', 'eating_behavior', 'anthropometry', 'lifestyle', 'allergy']),
  targetConditionCode: z.string().min(1),
  conditionLogic: z.array(ConditionRuleLogicSchema).min(1),
  actionType: z.enum(['dietary_protocol', 'allergen_exclusion', 'caloric_density', 'lifestyle_modification']),
  actionTitleAr: z.string().min(1),
  actionTitleEn: z.string().min(1),
  actionDescriptionAr: z.string().min(1),
  actionDescriptionEn: z.string().min(1),
  dietaryTags: z.array(z.string()).default([]),
  severity: z.enum(['advisory', 'important', 'critical']).default('advisory'),
  priority: z.number().int().default(100),
  isActive: z.boolean().default(true),
  updatedBy: z.string().nullable().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type ClinicalActionRule = z.infer<typeof ClinicalActionRuleSchema>;
```

---

## 6. Assessment Review & Sync State Machine

```mermaid
stateDiagram-v2
    [*] --> Ingested: Webhook / Submission
    Ingested --> StagedInMariaDB: Saved to patient_assessments
    note right of StagedInMariaDB
      Status = Submitted
      Patient profile in ERPNext is UNTOUCHED
    end note

    StagedInMariaDB --> DietitianReview: Dietitian opens assessment [id]
    DietitianReview --> PreviewDiff: System computes Before/After profile diff
    
    PreviewDiff --> Approved: Dietitian confirms & clicks "Approve"
    Approved --> SyncToERPNext: Atomic sync to PatientDoc
    SyncToERPNext --> ProfileUpdated: Native fields + Section JSONs updated
    ProfileUpdated --> AuditLogged: APPROVE_AND_SYNC_PATIENT_PROFILE logged
    AuditLogged --> [*]
```
