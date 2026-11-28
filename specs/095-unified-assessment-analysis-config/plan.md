# Implementation Plan: Unified Schema-Driven Analysis Architecture (`analysisConfig`)

**Branch**: `095-unified-assessment-analysis-config` | **Date**: 2026-11-26 | **Spec**: [spec.md](./spec.md)  
**Input**: Feature specification from `/specs/095-unified-assessment-analysis-config/spec.md`

---

## Summary

Establish `analysisConfig` + per-section `analysisGuidance` inside `assessment_forms.form_schema_json` as the single schema-driven clinical analysis contract for both AI Analysis and Doctor Analysis across all 3 active forms (`evu5SnvQzaus`, `nutrishift-food-recall-72h`, `aevNFNY2Gcus`), retire `nutrishift-internal-intake`, eliminate hardcoded Food Recall fallback synthesizers, enforce CAS optimistic locking and schema defect detection on `POST /api/webhooks/assessments/ai-analysis`, and bring `P5gd4Jt1QZMCPce2` and a new active `aevNFNY2Gcus` workflow to end-to-end parity.

---

## Technical Context

**Language/Version**: TypeScript 5.x (`strict: true`), Next.js 16.4.6 (App Router), React 19.3.0  
**Primary Dependencies**: Zod v4, Lucide React, Tailwind CSS v4, Radix UI, `mysql2/promise`, `tsx`  
**Storage**: MariaDB (`assessment_forms.form_schema_json`, `patient_assessments.sections_json`), Google Drive v3  
**Testing**: Vitest v5.0.5 + ESLint 9 + `tsc --noEmit` + `next build`  
**Target Platform**: Node.js Server Actions / Route Handlers + Browser (RTL Arabic primary, LTR English supported)  
**Project Type**: Full-stack Next.js Web Application + external n8n workflows (`n8n.mdibridge.com`)  
**Performance Goals**: Webhook ingestion SLA unchanged (non-blocking outbound AI trigger `5000ms` timeout; CAS lock retry ≤ 3 attempts)  
**Constraints**: No `any`, no silent fallbacks, no hardcoded URLs/env-key enums in DB, preserve `chiefComplaints` & `foodRecallAnalysis` downstream contracts  
**Scale/Scope**: 3 canonical clinical forms (`evu5SnvQzaus`, `nutrishift-food-recall-72h`, `aevNFNY2Gcus`), 21 files touched/created, 1 SQL migration (`050`), 2 n8n workflows, 1 Drive folder tree

---

## Constitution Check

*GATE: Evaluated before Phase 0 & re-evaluated post Phase 1 design.*

| Principle | Compliance Status | How Satisfied |
|---|---|---|
| **I. Fail Loud** | PASS | Unknown sections / invalid `fieldIds` recorded explicitly in `aiAnalysisMeta.validationDefects` + `logAudit`; missing `analysisConfig` webhook surfaces explicit error/status rather than silent fallback. |
| **II. No Hardcoded Values** | PASS | `N8N_WEBHOOK_BASE_URL` env + `src/config/assessments.ts`; DB stores `webhookPath`/`webhookUrl` dynamically rather than TypeScript env enum keys; unified `ASSESSMENT_TYPES` single definition in `src/config/assessments.ts`. |
| **III. Plan Before Act** | PASS | Spec-Kit artifacts (`spec.md`, `research.md`, `plan.md`, `data-model.md`, `contracts/`, `quickstart.md`) authored cleanly prior to code modification. |
| **IV. Non-Destructive Integration** | PASS | External ERPNext, Fillout, Google Forms, and Google Drive integrations untouched structurally; `chiefComplaints` & `foodRecallAnalysis` preserved for downstream sync/pinning. |
| **V. SOLID & View/Component Separation** | PASS | Validation logic isolated in `validate-section-ai.service.ts`; UI presentation stays in `src/components/admin/assessments/`; view wiring in `AssessmentDetailView`. |
| **VI. Strict Type Safety & Boundaries** | PASS | Full Zod boundary validation (`FormAnalysisConfigSchema`, `AnalysisValidationDefectSchema`, `SectionAiAnalysisEntrySchema`) + `strict: true` (zero `any`). |
| **VII. Test-Driven Verification** | PASS | Failing tests pinned for each Review Focus hazard before implementation; full `pnpm lint && pnpm type-check && pnpm test && pnpm build` gate required before completion. |

---

## Project Structure

### Documentation (this feature)

```text
specs/095-unified-assessment-analysis-config/
├── spec.md                                           # Requirements & live schema inventory
├── plan.md                                           # This file (/speckit-plan output)
├── research.md                                       # Decisions, downstream audit & live form dumps
├── data-model.md                                     # Zod schemas, DB JSON layout & invariants
├── quickstart.md                                     # Automated + live n8n/MariaDB validation guide
└── contracts/
    └── unified-analysis-config.contract.ts           # Authoritative TypeScript/Zod contract shapes
```

### Source Code (affected targets)

```text
src/
├── config/
│   ├── assessments.ts                                # Unified ASSESSMENT_TYPES, tone keys, symptomsWebhookPath
│   └── forms/
│       └── seed-catalog.ts                           # Retire nutrishift-internal-intake; add analysisConfig + 3 verbatim schemas
├── copy/
│   ├── assessments.ar.ts                             # Defect alert banner & section guidance copy (AR)
│   └── assessments.en.ts                             # Defect alert banner & section guidance copy (EN)
├── components/admin/
│   ├── assessments/
│   │   ├── CollectiveSectionAnalysisPanel.tsx        # Surface validationDefects + section analysisGuidance hint
│   │   └── dynamic/
│   │       ├── DynamicFormSchemaRenderer.tsx         # Canonical exclusion alignment
│   │       └── resolve-section-ai-analysis.ts        # Remove buildRecallDayFallbackAnalysis hack
│   └── patients/assessments/
│       └── assessment-view-helpers.ts                # Remove nutrishift-internal-intake fallback branch
├── app/api/webhooks/assessments/ai-analysis/
│   └── route.ts                                      # Execution idempotency, schema defect detector, remove synthesizeFoodRecallSections
├── modules/assessments/
│   ├── domain/
│   │   └── assessment.types.ts                       # FormAnalysisConfigSchema, AnalysisValidationDefectSchema
│   ├── application/
│   │   ├── dispatch-ai-analysis-workflow.service.ts  # Schema-driven webhook resolution + analysisConfig forwarding
│   │   └── validate-section-ai.service.ts            # Pure schema validator & fieldId sanitizer [NEW]
│   └── infrastructure/
│       ├── adapters/
│       │   ├── food-recall-schema.adapter.ts         # Extract 5 live indicators into daily_indicators_notes
│       │   └── symptoms-complaint.adapter.ts         # Extract 5 live screening sections + preserve chiefComplaints
│       └── repositories/
│           └── assessment-ledger.repo.ts             # CAS optimistic-lock retry in mergeSectionAiAnalysis
└── server/db/migrations/
    └── 050-retire-internal-intake-and-sync-analysis-configs.sql   # Retire internal form + update 3 schemas in MariaDB [NEW]
```

**Structure Decision**: Extends existing DDD layered `modules/assessments/` architecture cleanly, isolates schema defect validation into a dedicated pure application service (`validate-section-ai.service.ts`), and keeps DB-schema authority inside `assessment_forms.form_schema_json` (`analysisConfig`). No complexity violations require justification.
