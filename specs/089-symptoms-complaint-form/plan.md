# Implementation Plan: 3-Symptoms Complaint Fillout Form Integration

**Branch**: `089-symptoms-complaint-form` | **Date**: 2026-11-22 | **Spec**: [Feature Spec](spec.md)

**Input**: User request: "check 3-symtoms-complain-form- on fillout has it registerd to nutrioshift portal in smae pathway like primary assemsnt ?"

---

## Summary

Integrate the **3-Symptoms / Chief Complaints Form** (`3-symptoms-complain-form`) from Fillout into Nutrishift Portal following the identical architecture and ingestion pathway as the Primary Assessment.

The integration establishes:
1. **Catalog Registration**: Seed definition in [seed-catalog.ts](file:///c:/wamp64/www/Nutrishift-Portal/src/config/forms/seed-catalog.ts) and MariaDB migration `042-seed-3-symptoms-complaint-form-and-rules.sql` inserting into `assessment_forms` table.
2. **Dedicated Schema Adapter**: `SymptomsComplaintSchemaAdapter` registered with key `'symptoms_complaint_v1'` in [FormSchemaAdapterRegistry](file:///c:/wamp64/www/Nutrishift-Portal/src/config/forms/registry.ts) to extract up to 3 structured complaints (symptom, severity 1–10, duration, notes) into `sections.chiefComplaints`.
3. **Webhook Ingestion**: Full compatibility with the existing fail-closed `/api/webhooks/assessments` route, incorporating HMAC verification, Redis locking, and MariaDB deduplication.
4. **Assignment Rules**: Seed rule `rule_seed_symptoms_follow_up_attach` in `assessment_assignment_rules` enabling automatic attachment to follow-up visits and one-click manual WhatsApp dispatch from the appointment desk.
5. **ERPNext EHR Sync**: Non-destructive projection of structured complaints into ERPNext `Patient Assessment` records.

---

## Technical Context

**Language/Version**: TypeScript 5.x, React 19, Next.js 16 (App Router)  
**Primary Dependencies**: Zod 3.x, `@radix-ui/react-dialog`, Lucide React, Redis (ioredis / locking)  
**Storage**: MariaDB 11.4 (`assessment_forms`, `assessment_assignment_rules`, `patient_assessments`), Redis 6379  
**Testing**: Vitest (`pnpm test`), `@testing-library/react`  
**Target Platform**: Node.js 20+ runtime, Next.js API Routes, Web Browser (Admin Portal)  
**Project Type**: Healthcare EHR Integration, Webhook Processing & Admin Settings  
**Performance Goals**: Webhook ingestion processing < 1000ms; Redis lock bounded TTL (120s)  
**Constraints**: Zero hardcoded strings inline; strict `zod` boundary validation; non-destructive ERPNext integration (Constitution Principle IV); fail-loud error handling  
**Scale/Scope**: 1 MariaDB migration, 1 schema adapter, 1 unit test suite, registry updates, seed definitions  

---

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- [x] **Principle I: Fail Loud**: If webhook payload lacks required parameters or signature is invalid, responds immediately with explicit error status codes (400, 401, 500) and structured error bodies. Missing patient records are routed to the Conflict Queue (`status = 'Conflict'`) with logged reasons.
- [x] **Principle II: No Hardcoded Values**: All form IDs, base URLs, parameter keys, and copy strings are maintained in `src/config/forms/seed-catalog.ts` and `src/copy/assessments.*.ts`.
- [x] **Principle III: Plan Before Act**: Complete `spec.md`, `research.md`, `data-model.md`, `contracts/`, and `quickstart.md` artifacts established.
- [x] **Principle IV: Non-Destructive External Integration**: Uses standard ERPNext `Patient Assessment` DocType fields (summary/notes) without mutating upstream core doctypes or violating Frappe schema upgrade paths.
- [x] **Principle V: SOLID Architecture & View-Component Separation**: `SymptomsComplaintSchemaAdapter` implements `IFormSchemaAdapter` and registers into `FormSchemaAdapterRegistry`; ingestion service remains decoupled from presentation layers.
- [x] **Principle VI: Strict Type Safety**: Full TypeScript interfaces and Zod schemas with zero `any`.
- [x] **Principle VII: Test-Driven Verification**: Unit tests in `src/config/forms/__tests__/symptoms-complaint.adapter.test.ts` validating question extraction, severity normalization, vitals parsing, and empty value handling.

---

## Project Structure

### Documentation (this feature)

```text
specs/089-symptoms-complaint-form/
├── spec.md              # Feature specification & user stories
├── plan.md              # This implementation plan
├── research.md          # Phase 0: Research findings & technical decisions
├── data-model.md        # Phase 1: Data model & sequence diagram
├── quickstart.md        # Phase 1: Validation scenarios & test commands
└── contracts/
    └── symptoms-complaint.contract.ts  # Zod schemas & adapter contracts
```

### Source Code Changes

```text
src/
├── config/
│   └── forms/
│       ├── registry.ts                                      # Register SymptomsComplaintSchemaAdapter
│       ├── seed-catalog.ts                                  # Add 3-symptoms form and assignment rule seeds
│       └── __tests__/
│           └── symptoms-complaint.adapter.test.ts           # Adapter unit test suite
├── copy/
│   ├── assessments.ar.ts                                    # Arabic titles, descriptions, and labels
│   └── assessments.en.ts                                    # English titles, descriptions, and labels
├── modules/
│   └── assessments/
│       └── infrastructure/
│           └── adapters/
│               └── symptoms-complaint.adapter.ts            # Concrete adapter implementation
└── server/
    └── db/
        └── migrations/
            └── 042-seed-3-symptoms-complaint-form-and-rules.sql  # MariaDB catalog & rule migration
```

---

## Phase 0: Research Findings

1. **Dual-Layer Catalog Synchronization**: By registering the form in both `seed-catalog.ts` and migration `042`, the system ensures immediate availability in fresh installs and persistence in the live database with runtime overrides via Admin Settings.
2. **Normalized Complaint Extraction**: `SymptomsComplaintSchemaAdapter` inspects question names and IDs for primary/secondary/tertiary symptoms, severity (scale 1–10 or select), duration, and notes, assembling a strongly-typed `ChiefComplaintItem[]` array.
3. **Webhook Replay & Concurrency Protection**: The existing `/api/webhooks/assessments` pipeline seamlessly supports the new form ID with Redis distributed locks and MariaDB deduplication checks.

---

## Phase 1: Design & Contracts

- **Contracts**: Defined in [symptoms-complaint.contract.ts](contracts/symptoms-complaint.contract.ts) with `ChiefComplaintItemSchema` and `SymptomsComplaintSectionsSchema`.
- **Data Model**: Outlined in [data-model.md](data-model.md).
- **Validation**: Step-by-step runnable validation scenarios documented in [quickstart.md](quickstart.md).
