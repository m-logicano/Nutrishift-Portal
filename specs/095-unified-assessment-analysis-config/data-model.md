# Data Model: Feature 095 (`analysisConfig` & Multi-Form Canonical Schemas)

**Feature**: `095-unified-assessment-analysis-config`  
**Date**: 2026-11-26

---

## 1. Schema Extensions on `assessment_forms.form_schema_json`

### 1.1 Form-Level `analysisConfig`

| Field | Type | Default | Description |
|---|---|---|---|
| `schemaVersion` | `string` | `'clinical_analysis_v2'` | Canonical analysis contract version |
| `webhookPath` | `string` | required if no `webhookUrl` | Relative n8n webhook slug appended to `N8N_WEBHOOK_BASE_URL` |
| `webhookUrl` | `string (url)?` | `undefined` | Optional explicit full webhook override (takes precedence if present) |
| `telemetryBanner` | `'none' \| 'food_recall_macros'` | `'none'` | UI telemetry header requirement |
| `strictValidation` | `boolean` | `true` | Strip invalid `fieldIds` and record `validationDefects` on mismatch |
| `outputStructure` | `readonly ('pros' \| 'cons' \| 'suggestedActions')[]` | `['pros', 'cons', 'suggestedActions']` | Shared point buckets for AI & clinician analysis |

### 1.2 Section-Level Guidance (`InternalFormSection`)

| Field | Type | Description |
|---|---|---|
| `analysisGuidanceAr` | `string?` | Shared Arabic clinical instruction guiding both AI prompt & doctor review for this section |
| `analysisGuidanceEn` | `string?` | Shared English clinical instruction for this section |

---

## 2. Inbound Validation Defect & Concurrency Contracts (`patient_assessments.sections_json`)

### 2.1 `aiAnalysisMeta.validationDefects`

| Field | Type | Allowed Values |
|---|---|---|
| `code` | `enum` | `'MISSING_SECTION' \| 'UNKNOWN_SECTION' \| 'INVALID_FIELD_REF'` |
| `sectionId` | `string` | Section ID flagged during validation |
| `fieldId` | `string?` | Referenced field ID missing from `form_schema_json.sections[].fields[]` |
| `message` | `string` | Human-readable diagnostic summary |

### 2.2 CAS Merge State Invariants (`mergeSectionAiAnalysis`)

1. Read fresh `patient_assessments` row (`existingSections`, `version`).
2. Skip no-op if `executionId` already equals `existingSections.aiAnalysisMeta.executionId` (idempotent webhook delivery).
3. Merge `sectionAiAnalysis` **excluding** keys where existing entry has `model?.startsWith('edited-by:')` so manual clinician overrides are preserved.
4. Preserve `existingSections.doctorSectionNotes` untouched.
5. Persist with `UPDATE patient_assessments SET sections_json = ?, version = version + 1, updated_at = ? WHERE id = ? AND version = ?`. Retry up to 3 times on `affectedRows === 0`, then throw `AssessmentConflictError`.

---

## 3. Canonical Section Schemas for Food Recall & 3-Symptoms

### 3.1 `nutrishift-food-recall-72h` (4 Sections, 9 Clinical Fields + Identity)
- `day_1_recall`, `day_2_recall`, `day_3_recall`: `breakfast`, `lunch`, `dinner`, `snacks` (with verbatim Google Form `originalQuestionAr`).
- `daily_indicators_notes` (**New 4th Section**):
  - `waterIntake` (`متوسط شرب المية على مدار اليوم تقريباً`)
  - `matchesNormalPattern` (`هل الأيام دي بتعكس نمط أكلك الطبيعي المعتاد؟`)
  - `digestiveSymptoms` (`هل بتعاني من أي أعراض هضمية متكررة أو حساسية من أكلات معينة؟`)
  - `dislikedFoods` (`أكلات أو مشروبات مش بتحبها وعاوز تستبعدها تماماً من خطتك الجاية`)
  - `additionalNotes` (`أي ملاحظة أو استفسار إضافي حابب توصله لأخصائي التغذية بتاعك؟`)

### 3.2 `aevNFNY2Gcus` (5 Live Steps, 14 Verified Fields)
1. `personal_and_complaint`: `code` (`الكود`), `fullName` (`الاسم`), `email` (`البريد الإلكتروني`), `phone` (`رقم الهاتف`), `mainComplaint` (`ما هي الشكوى الرئيسية؟`).
2. `anemia_symptoms`: `anemiaSymptoms` (`هل بتحس بأي عرض من أعراض الأنيميا دي؟`).
3. `musculoskeletal_symptoms`: `muscleBonePain` (`هل بتحس بأي وجع أو شد في عضلاتك أو عظامك؟`).
4. `gi_colon_health`: `hasGiProblems` (`هل بتشتكي من أي مشاكل أو تعب في جهازك الهضمي؟`), `giSymptomsChecklist` (`علم على كل الأعراض اللي بتحس بيها:`), `postMealCramps` (`هل بيجيلك مغص أو تقلصات بعد الأكل؟`), `urgentBowelDesire` (`هل بتحس برغبة ملحة ومفاجئة لدخول الحمام؟`).
5. `kidney_urinary_health`: `hasUrinaryProblems` (`هل بتشتكي من أي مشاكل أو أعراض في البول؟`), `usualUrineColor` (`لون البول المعتاد عندك أغلب الوقت:`), `dysuriaPain` (`هل بتحس بحرقان أو ألم أثناء التبول؟`).
