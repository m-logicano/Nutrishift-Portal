# Implementation Plan: Patient Clinical Profile Marley Mapping & Proposed Actions Engine

**Branch**: `082-patient-clinical-profile-actions` | **Date**: 2026-11-18 | **Spec**: [spec.md](./spec.md)

**Input**: Comprehensive Patient Clinical Profile in ERPNext Marley HMS, 100% Dynamic Assessment Form Mapping in Settings, Approval-Gated Profile Sync, Grouped Section JSON Storage, and an Admin-Configurable Clinical Action Rules Engine with Live Consultation Guidance.

---

## Summary

This feature resolves the disconnect between inbound assessment surveys (e.g. Fillout `evu5SnvQzaus` and internal forms) and the patient's official clinical chart. It replaces placeholder widget IDs with real mappings (reducing unmapped questions from 39 to 0), seeds the missing ERPNext Marley `Patient Assessment Template`, establishes ERPNext Marley HMS as the single source of truth for all clinical data (eliminating double-truth anti-patterns), provisions 6 grouped section JSON fields + 3 core scalar custom fields on `Patient`, introduces an approval-gated profile sync with Before/After preview diffs, and adds an admin-configurable Clinical Action Rules engine in `/admin/settings/assessments/clinical-actions` that renders dynamic consultation guidance (e.g. Low-FODMAP, high-volume volumetric diet, allergen exclusion, calorie density adjustments) directly inside the patient's medical dossier tab.

---

## Technical Context

**Language/Version**: TypeScript 5.x (`strict: true`)  
**Primary Dependencies**: Next.js 16 (App Router), React 19, Zod 3.x, Tailwind CSS 4, shadcn/ui, Lucide React, mysql2/promise, ERPNext REST API (Healthcare v15 module)  
**Storage**:
- **Authoritative EHR**: ERPNext Marley HMS (`Patient`, `Patient Allergy`, `Vital Signs`, `Patient Assessment`, `Patient Assessment Template`)
- **Staging & Configurations**: MariaDB (`patient_assessments`, `assessment_forms`, `clinical_action_rules`)  
**Testing**: Vitest (`pnpm test`)  
**Target Platform**: Node.js 22 LTS / Modern Web Browsers  
**Constraints**:
- Single source of truth: Zero duplicate patient profile table in MariaDB.
- Fail loud: No silent error swallowing or fake fallbacks.
- Zero unprovisioned query fields: Prevent ERPNext HTTP 417 errors.
- Approval-gated: Staged submissions never mutate `Patient` without dietitian approval.
- Clinical rules evaluation latency: < 50ms per patient chart render.

---

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Assessment | Compliance Evidence |
|---|---|---|
| **I. Fail Loud** | ✅ Pass | All Zod validations fail loudly; ERPNext API exceptions surface with complete detail; no silent swallow of unmapped questions. |
| **II. No Hardcoded Values** | ✅ Pass | Action rules, form mappings, and section keys reside in DB and `src/config/`; UI strings centralized in `src/copy/assessments.*.ts` and `src/copy/patient-profile.*.ts`. |
| **III. Plan Before Act** | ✅ Pass | Complete design artifacts (`spec.md`, `research.md`, `data-model.md`, `contracts/`, `quickstart.md`, `plan.md`) generated before modifying code. |
| **IV. Non-Destructive External Integration** | ✅ Pass | ERPNext Marley HMS core DocTypes untouched; only standard extension mechanisms used (curated `custom_*` fields, native standard fields, native templates). |
| **V. SOLID & View-Component Separation** | ✅ Pass | Single Responsibility applied across adapters, repositories, and actions; `/admin/settings/assessments/clinical-actions` is a clean nested sub-route. |
| **VI. Strict Type Safety** | ✅ Pass | Strict Zod schemas for all grouped JSON sections, action rules, and diff models; no `any` casts. |
| **VII. Quality Gate** | ✅ Pass | Full test coverage required; `pnpm lint && pnpm type-check && pnpm test && pnpm build` must pass with 0 errors. |

---

## Project Structure

### Documentation (this feature)

```text
specs/082-patient-clinical-profile-actions/
├── spec.md              # Feature specification
├── research.md          # Technical research & architectural decisions
├── data-model.md        # Entities, schemas, migrations, state machines
├── quickstart.md        # Validation scenarios & test commands
├── contracts/           # TypeScript interfaces & Zod contracts
│   ├── clinical-profile.contract.ts
│   ├── clinical-action-rules.contract.ts
│   └── assessment-profile-sync.contract.ts
├── plan.md              # Implementation plan (this file)
└── tasks.md             # Actionable task list (generated via /speckit-tasks)
```

### Source Code Impact

```text
src/
├── config/
│   ├── forms/
│   │   ├── evu5SnvQzaus.config.ts                     # [MODIFY] Replace placeholder widget IDs with real Fillout IDs
│   │   └── registry.ts                               # [MODIFY] Register updated schema adapters
│   ├── clinical-profile.ts                           # [NEW] Canonical clinical sections registry & definitions
│   └── clinical-actions.ts                           # [NEW] Seed rules definitions & condition operators
├── copy/
│   ├── assessments.ar.ts & assessments.en.ts         # [MODIFY] Add action rules & diff labels
│   └── patient-profile.ar.ts & patient-profile.en.ts # [MODIFY] Add guidance panel copy & section labels
├── lib/erpnext/
│   ├── types.ts                                      # [MODIFY] Add custom grouped JSON fields to PatientDoc
│   └── services.ts                                   # [MODIFY] Query and hydrate grouped sections safely
├── modules/
│   ├── assessments/
│   │   ├── domain/assessment.types.ts                # [MODIFY] Add grouped section contracts
│   │   ├── application/
│   │   │   ├── ingest-assessment.action.ts           # [MODIFY] Ingest with real widget mapping
│   │   │   ├── approve-and-sync-profile.action.ts    # [NEW] Approval-gated diff and atomic sync to ERPNext Patient
│   │   │   └── get-assessment-profile-diff.action.ts # [NEW] Compute Before/After diff preview
│   │   └── infrastructure/
│   │       ├── sync/erpnext-assessment-sync.projector.ts # [MODIFY] Resolve real template name to fix HTTP 417
│   │       └── repositories/assessment-form-catalog.repo.ts # [MODIFY] Dynamic field mappings persistence
│   ├── clinical-actions/                             # [NEW MODULE]
│   │   ├── domain/clinical-action.types.ts           # [NEW] Rule AST & evaluator contracts
│   │   ├── application/
│   │   │   ├── evaluate-clinical-actions.service.ts  # [NEW] Pure evaluator service for Patient + Vitals
│   │   │   └── manage-clinical-actions.action.ts     # [NEW] Admin CRUD actions for rules
│   │   └── infrastructure/
│   │       └── clinical-action-rules.repo.ts         # [NEW] MariaDB repository for action rules
│   └── patients/
│       └── infrastructure/erpnext-patient.gateway.ts # [MODIFY] Add updateClinicalProfile method
├── server/db/
│   ├── migrations/
│   │   └── 037-create-clinical-action-rules.sql       # [NEW] SQL migration for rules table
│   └── setup-marley-clinical-fields.ts               # [NEW] Idempotent setup for template & Patient custom fields
├── components/admin/
│   ├── assessments/
│   │   ├── AssessmentReviewActionsBar.tsx            # [MODIFY] Integrate profile diff preview and approve sync
│   │   └── AssessmentProfileDiffDialog.tsx           # [NEW] Visual Before/After diff dialog before approval
│   └── patients/
│       ├── PatientFullDossierCards.tsx               # [MODIFY] Render structured section cards + Guidance Panel
│       └── PatientClinicalGuidancePanel.tsx          # [NEW] Visual guidance banner in medical tab
└── app/admin/settings/assessments/
    ├── layout.tsx                                    # [MODIFY] Add 3rd tab: "الإجراءات الإكلينيكية (Clinical Actions)"
    └── clinical-actions/
        ├── page.tsx                                  # [NEW] Server component for clinical action rules
        └── views/
            ├── ClinicalActionsView.tsx               # [NEW] Table & management view
            └── ClinicalActionRuleDialog.tsx          # [NEW] Create/Edit rule modal
```

---

## Phase 0: Research & Grounding (Completed)

All technical unknowns resolved in [research.md](./research.md):
- ERPNext Marley HMS audited: 127 native DocTypes confirmed; single source of truth locked in.
- 44 real Fillout widget IDs identified; mapping matrix established.
- Grouped section JSON strategy designed; eliminates column bloat while providing modular rendering.
- Approval-gated sync pipeline designed; prevents premature profile overwrites.
- Clinical action rules AST and evaluation engine designed.

---

## Phase 1: Design & Contracts (Completed)

- Data model defined in [data-model.md](./data-model.md).
- Interfaces & Zod contracts defined in [contracts/](./contracts/).
- Quickstart scenarios documented in [quickstart.md](./quickstart.md).

---

## Phase 2: Implementation Slices (Tasks Outline)

1. **Slice 1: ERPNext Marley Provisioning & Template Fix**:
   - Create and execute `src/server/db/setup-marley-clinical-fields.ts` to provision `Nutrition Assessment Template` and the 9 `Patient` custom fields.
   - Update `erpnextAssessmentSyncProjector.ts` to use the real template name (eliminating HTTP 417).
2. **Slice 2: Fix Form Mapping & Ingestion**:
   - Update `evu5SnvQzaus.config.ts` and `fillout.adapter.ts` with 100% of real widget IDs.
   - Run backfill script `scripts/backfill-assessment-sections.ts` to re-parse the 3 existing MariaDB records.
3. **Slice 3: Approval-Gated Profile Sync & Before/After Diff**:
   - Implement `getAssessmentProfileDiffAction` and `approveAndSyncAssessmentAction`.
   - Update `AssessmentReviewActionsBar.tsx` and create `AssessmentProfileDiffDialog.tsx`.
4. **Slice 4: Clinical Action Rules Engine (Admin Settings)**:
   - Run Migration 037 (`clinical_action_rules`).
   - Implement `ClinicalActionRulesRepository` and admin actions (`manage-clinical-actions.action.ts`).
   - Build UI in `/admin/settings/assessments/clinical-actions/` (tab in layout + list view + rule dialog).
5. **Slice 5: Patient Dossier Medical Cards & Live Guidance Panel**:
   - Update `PatientFullDossierCards.tsx` to render the 5 structured nutrition section cards.
   - Implement `PatientClinicalGuidancePanel.tsx` in `البيانات الطبية` tab with live evaluated recommendations.
6. **Slice 6: Automated Verification & Test Coverage**:
   - Co-located unit/integration tests for parser, diff preview, approval sync, and rules evaluator.
   - Full gate pass: `pnpm lint && pnpm type-check && pnpm test && pnpm build`.
