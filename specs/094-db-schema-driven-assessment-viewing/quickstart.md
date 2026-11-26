# Quickstart & Validation Guide: Feature 094

**Feature**: `094-db-schema-driven-assessment-viewing`  
**Date**: 2026-11-25

---

## 1. Prerequisites

- MariaDB configured in `.env.local` and migration `047-sync-assessment-form-schemas.sql` applied.
- Next.js dev server running (`pnpm dev` on port `3001`) with authenticated staff session.

---

## 2. Validation Scenarios

### Scenario 1: Primary Intake Assessment (`cf5f2f08-fac2-4978-a616-0f592da3bcb7`)
1. Open `/admin/online-care/assessments/cf5f2f08-fac2-4978-a616-0f592da3bcb7`.
2. **Verify Personal & Vitals**:
   - Full name shows `ندى العيانة` (not `2`).
   - Phone shows `+201068181426` (not `2`).
   - Current weight shows `59`, height shows `164` (resolved from `vitals_json`, not `2`).
3. **Verify All DB Schema Sections**:
   - All 8 sections defined in `assessment_forms.form_schema_json` for `evu5SnvQzaus` render with their recorded answers (`eatingBehavior`, `foodPreferences`, `weightHistory`, `lifestyleActivity`, `medicalHistory`, `familyHistory`, etc.).
   - Long Arabic answers wrap cleanly without truncation.
4. **Verify Unmapped Questions Isolation**:
   - `"كم مرة أسبوعيًا؟"`, `"هل حالتك النفسية بتاثر على الاكل ؟"`, and `"طبيعة الامراض"` render only inside `AssessmentUnmappedAnswersCard` and never leak into schema fields.

### Scenario 2: Missing DB Schema Fail-Loud & Dynamic Fallback
1. View an assessment whose `formId` has no `sections` in `assessment_forms` (or no matching catalog row).
2. **Verify**:
   - An explicit notice warns that no schema is configured in `assessment_forms` for that `formId`.
   - Zero hardcoded 6-card intake placeholders (`PersonalHistoryCard`, etc.) render.
   - Any populated `sections_json` keys still render dynamically.

### Scenario 3: Patient Dossier Catalog Resolution
1. Open `/admin/patients/[id]?section=assessments` for a patient with assessments whose titles were customized in `assessment_forms`.
2. **Verify** card/ledger titles and expanded answers reflect the DB `assessment_forms` catalog rather than static `seed-catalog.ts` values.

---

## 3. Automated Verification Gate

Run from repository root:

```bash
pnpm lint && pnpm type-check && pnpm test && pnpm build
```

All four commands must succeed with zero errors or warnings.
