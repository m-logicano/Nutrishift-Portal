# Phase 1 Data Model: DB-Schema-Driven Assessment Viewing & Field Resolution Fix

**Feature**: `094-db-schema-driven-assessment-viewing`  
**Date**: 2026-11-25  
**Status**: Completed

---

## 1. Authoritative Data Flow

```mermaid
flowchart LR
    DB_FORMS["MariaDB: assessment_forms.form_schema_json"] --> Page["AssessmentDetailPage (RSC)"]
    DB_LEDGER["MariaDB: patient_assessments"] --> Page
    Page --> View["AssessmentDetailView"]
    View --> Renderer["DynamicFormSchemaRenderer"]
    Renderer --> Resolver["resolveFieldValue(field, sectionId, context)"]
    Resolver --> SecNorm["1. Normalized Section Match (snake_case <-> camelCase)"]
    Resolver --> Wrapper["2. internalAnswers / genericQA / generalQuestions"]
    Resolver --> VitalsId["3. vitals_json & submitted identity (via prefillSource / aliases)"]
    Resolver --> Domain["4. foodRecallAnalysis / chiefComplaints"]
    Resolver --> Unmapped["5. rawUnmappedQuestions (non-empty Unicode match only)"]
```

---

## 2. Entities & Resolution Context

### 2.1 `AssessmentResolutionContext`

Constructed in `AssessmentDetailView` and passed to `DynamicFormSchemaRenderer` / `resolveFieldValue`:

- `sectionsData`: `Record<string, unknown>` (from `patient_assessments.sections_json`, or ERPNext parsed JSON sections)
- `vitals`: `AssessmentVitals` (`weightKg`, `heightCm`, `bmi`, `age`, `gender`, clinical flags)
- `submittedIdentity`:
  - `patientName`: `string | null`
  - `patientPhone`: `string | null`
  - `patientEmail`: `string | null`
- `rawUnmappedQuestions`: `readonly RawUnmappedQuestion[]`

### 2.2 Canonical `evu5SnvQzaus` Schema Alignment (8 Sections)

Aligned with `src/config/forms/evu5SnvQzaus.config.ts`:

| Section ID (`form_schema_json`) | Ledger Key (`sections_json`) | Fields |
|---|---|---|
| `personal_history` | `personalHistory` | `fullName` (`prefillSource: 'patientName'`, `urlParamKey: 'name'`), `phone` (`prefillSource: 'patientPhone'`, `urlParamKey: 'phone'`), `age` (`prefillSource: 'age'`, `urlParamKey: 'age'`), `gender` (`prefillSource: 'gender'`), `code` (`prefillSource: 'patientCode'`) |
| `obesity_activity` | `vitals` / `obesityActivity` | `currentWeightKg` (`prefillSource: 'weightKg'`, `urlParamKey: 'weight'`), `currentHeightCm` (`prefillSource: 'heightCm'`, `urlParamKey: 'height'`) |
| `eating_behavior` | `eatingBehavior` | `earlyHunger`, `emotionalEating`, `mealsPerDay`, `waterLitersPerDay`, `fastFoodFrequency`, `sodaFrequency`, `caffeineCupsPerDay`, `sweetsOrSavory` |
| `food_preferences` | `foodPreferences` | `breadlessMealsFeasible`, `breadlessMealRoutine` |
| `weight_history` | `weightHistory` | `childhoodWeightTrend`, `lastYearWeightKg`, `highestWeightKg`, `lowestWeightKg`, `previousDietEngaged`, `previousDietAttemptsCount`, `previousDietDuration`, `previousDietWeightLostKg`, `previousDietMethod` |
| `lifestyle_activity` | `lifestyleActivity` | `exercisesRegularly`, `exerciseFrequencyPerWeek`, `dailyActivityLevel`, `workNature`, `sleepQualityIssues`, `severeStressOrDepression`, `smokingStatus` |
| `medical_history` | `medicalHistory` | `chronicDiseases`, `otherChronicDiseases`, `takingMedications`, `medicationsList`, `takingHerbs`, `allergiesSummary`, `hasPastSurgeries`, `surgeryDetails` |
| `family_history` | `familyHistory` | `familyHasChronicDiseases`, `familyWeightTrend`, `familyAverageWeightKg` |

Top-level `prefillBindings` preserved on `evu5SnvQzaus`:
- `{ source: 'patientEmail', urlParamKey: 'email' }`
- `{ source: 'gender', urlParamKey: 'gender' }`

### 2.3 Canonical `aevNFNY2Gcus` Schema Alignment

- Section `chief_complaints`: `symptom1`, `severity1`, `duration1`, `symptom2`, `severity2`, `duration2`, `symptom3`, `severity3`, `duration3`, `patientGeneralRemarks`.
- Preserves `{ schemaVersion: 'symptoms_complaint_v1', maxComplaints: 3 }` alongside `sections`.

---

## 3. State Invariants

1. **No Empty-Key Collision**: `normalizeUnicodeKey(str)` preserves Unicode letters (`\p{L}`) and numbers (`\p{N}`), normalizes Arabic forms (`أإآ→ا`, `ة→ه`, `ى→ي`), and never treats `"" === ""` as a match.
2. **DB Schema Primacy**: `AssessmentDetailPage` uses `assessment_forms` from MariaDB as the sole schema authority. Absence of a DB schema produces an explicit warning banner (`hasMissingSchema = true`) plus dynamic rendering of recorded `sections_json` entries.
3. **Zero Silent Data Loss**: Extra populated keys in `sections_json` not declared in `form_schema_json.sections` (excluding internal structured payloads `foodRecallAnalysis`, `chiefComplaints`, `rawSanitizationRepairs`, `vitals`) are rendered in an auxiliary dynamic section card; `rawUnmappedQuestions` remain rendered in `AssessmentUnmappedAnswersCard`.
4. **Non-Destructive Reseed**: `seedIgnore()` updates `form_schema_json` only via `COALESCE(form_schema_json, VALUES(form_schema_json))`.
