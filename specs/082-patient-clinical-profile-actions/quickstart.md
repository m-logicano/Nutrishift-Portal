# Quickstart & Verification Guide: Patient Clinical Profile Marley Mapping & Proposed Actions

**Feature**: `082-patient-clinical-profile-actions`  
**Date**: 2026-11-18

---

## Prerequisites

1. Local environment loaded:
   ```bash
   pnpm install
   ```
2. Database connected (`.env.local` pointing to MariaDB and ERPNext admin API keys).

---

## Scenario 1: Provisioning ERPNext Marley Assessment Template & Custom Fields

Run the setup/seed script to provision:
1. `Patient Assessment Template` named `Nutrition Assessment Template` on ERPNext Marley HMS.
2. The 9 custom fields on ERPNext `Patient` (`custom_clinical_condition_tags`, `custom_early_hunger_flag`, `custom_target_weight_kg`, and the 6 grouped JSON fields).

```bash
npx tsx src/server/db/setup-marley-clinical-fields.ts
```

**Expected Outcome**:
- Script prints `[SUCCESS] Patient Assessment Template created or already exists`.
- Script prints `[SUCCESS] 9 Patient custom fields verified/provisioned`.

---

## Scenario 2: Testing Full Fillout `evu5SnvQzaus` Ingestion (Zero Unmapped Questions)

Run unit and integration tests:

```bash
pnpm test src/config/forms/__tests__/evu5SnvQzaus.mapping.test.ts
```

**Expected Outcome**:
- 44/44 questions map cleanly to sections (`personalHistory`, `medicalHistory`, `eatingBehavior`, `dietaryPreferences`, `weightHistory`, `lifestyleActivity`, `familyHistory`).
- `unmappedCount === 0`.
- Early hunger widget `uh8AJE4VTHXBFfKkCVbCMF` sets `eatingBehavior.earlyHunger = 'yes'`.
- All clinical flags compute accurately.

---

## Scenario 3: Backfilling Existing Submissions in MariaDB

Execute backfill for staged records:

```bash
npx tsx scripts/backfill-assessment-sections.ts
```

**Expected Outcome**:
- Recovers records `89a2a7ab-3213-4f02-9acf-82694f244def`, `ca5beb19-6a04-4a68-9b99-8434547e5a28`, `95d4dca3-4e96-4280-a419-6af03d4baad7`.
- `unmappedCount` drops to `0`.
- Sections populated with real answers.

---

## Scenario 4: Testing Approval-Gated Profile Sync

Run approval sync integration tests:

```bash
pnpm test src/modules/assessments/application/__tests__/approve-and-sync-profile.test.ts
```

**Expected Outcome**:
- Before approval: `Patient` record in ERPNext is unmodified.
- `approveAndSyncAssessmentAction` executes:
  - Updates assessment `status` to `Approved` in MariaDB with optimistic lock.
  - Syncs native fields (`medical_history`, `medication`, `allergies`, `surgical_history`, `tobacco_current_use`, `occupation`, `other_risk_factors`) to ERPNext `Patient`.
  - Syncs grouped JSONs (`custom_eating_behavior_json`, etc.) to ERPNext `Patient`.
  - Syncs `Patient Assessment` record to ERPNext with template `Nutrition Assessment Template` (no HTTP 417).
  - Writes audit log `APPROVE_AND_SYNC_PATIENT_PROFILE`.

---

## Scenario 5: Clinical Action Rules Engine Evaluation

Run rule evaluation unit tests:

```bash
pnpm test src/modules/clinical-actions/__tests__/clinical-action-evaluator.test.ts
```

**Expected Outcome**:
- Evaluates `PAT-2026-00008` (anemia, kidney disease, early hunger `< 2h`, BMI 44.9):
  - Returns Action 1: "High-Volume Low-Caloric-Density Protocol" (matched `eating_behavior.early_hunger == 'yes'`).
  - Returns Action 2: "Severe Obesity Calorie Target & Satiety" (matched `vitals.bmi >= 40`).
  - Returns Action 3: "Renal Nutritional Considerations" (matched `conditions contains 'kidney'`).

---

## Scenario 6: Full Verification Gate

```bash
pnpm lint && pnpm type-check && pnpm test && pnpm build
```

**Expected Outcome**:
- 0 lint errors or warnings.
- 0 TypeScript errors (`strict: true`).
- All Vitest tests pass.
- Build completes successfully with Next.js Turbopack.
