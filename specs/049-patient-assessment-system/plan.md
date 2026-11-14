# Implementation Plan: Patient Assessment System (049-patient-assessment-system)

**Branch**: `049-patient-assessment-system` | **Date**: 2026-11-11 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/049-patient-assessment-system/spec.md` with:
1. Zite direct-to-Google-Sheets registration (no n8n dependency) feeding `all-leads` and the newly created `Nutrishift-Customers` sheet (`13rsBLWU_1ZMMPcZaj8oPRc-y0LAvmo4JGnjpT3MiVr8`).
2. Two-tier form deduplication: pruning redundant fields in Step 1 (email, job, marital status, work nature) and retaining strictly Code, Phone, Name (and Age/Gender for clinical nutrition formulas).
3. Unregistered Ingestion Policy (Decision B): queuing unlinked submissions in `status: 'Conflict'` (`UNREGISTERED_PATIENT`).
4. Full audit of existing in-progress code in the app.

---

## 1. Summary & Architecture Gap Analysis

### 1.1 Summary
The Patient Assessment System ingests clinical survey submissions (Fillout `evu5SnvQzaus`), parses anthropometric vitals dynamically, executes a 3-tier identity resolution strategy against registered patients and family trees, and persists modular data into ERPNext using a 4-layer DocType schema with 6 discrete section JSON fields. 

Master identity and contact credentials are owned exclusively by Tier 1 (Customer Registration), while Tier 2 (Assessment Survey) acts strictly as a clinical intake. Redundant demographic fields are pruned so they can never overwrite master customer data. Unregistered submissions are queued safely in `status: 'Conflict'` for administrative review.

---

### 1.2 In-Progress Codebase Audit: What's Already Done vs. What We Need

| Component / File | Current In-Progress State | What Needs to Be Done (Spec 049) |
|---|---|---|
| **Google Sheets Customer Ledger** | Raw `all-leads` sheet existed in `13rsBLWU_1ZMMPcZaj8oPRc-y0LAvmo4JGnjpT3MiVr8` | ✅ **DONE via MCP**: Created `Nutrishift-Customers` sheet with 11 columns mapping `CustomerCode`, contact info, and `LeadStatus`. |
| **`src/app/api/webhooks/assessments/route.ts`** | Preliminary stub with basic HMAC signature check and hardcoded field loops | Refactor to invoke Clean Architecture `ingestAssessmentAction`, using `evu5SnvQzaus.config.ts` and `vitals-extractor.ts`. |
| **`src/lib/erpnext/assessments.ts`** | Monolithic `response_data` string write into ERPNext | Refactor to populate 4 layers: indexed fields, Layer 2 vitals, and 6 discrete section JSON fields. |
| **`src/actions/online-care.ts`** | Has `getAssessmentAuditListAction()` and `approveAssessmentAction()` querying ERPNext | Add `getAssessmentConflictsQuery()` and `resolveAssessmentConflictAction()`. |
| **`AssessmentAuditView.tsx`** | Tabs for "الكل", "بانتظار التدقيق", "المعتمدة" | Add "النزاعات والتعارضات" (`Conflict`) filter tab with badge counter; hook up "حل النزاع" button to `ConflictResolutionDialog`. |
| **`AssessmentPreviewDrawer.tsx`** | Renders raw unformatted JSON key-values | Refactor into modular 6-section viewer tabs/cards using `src/components/admin/assessments/sections/`. |
| **`src/modules/patients/`** | Does NOT exist. Patient resolution is scattered ad-hoc in `public-booking.ts` and `services.ts` | **CREATE**: Domain (Arabic normalizer, identity types, family types), Application (`resolve-patient-identity.ts`), Infrastructure (`erpnext-patient.gateway.ts`). |
| **`src/modules/assessments/`** | Does NOT exist as a domain module | **CREATE**: Domain (`vitals-extractor.ts`, `assessment.types.ts`), Application (`ingest-assessment.action.ts`, `resolve-conflict.action.ts`), Infrastructure (`fillout.adapter.ts`, `erpnext-assessment.gateway.ts`). |
| **`src/config/forms/`** | Does NOT exist | **CREATE**: `registry.ts` and `evu5SnvQzaus.config.ts` declaring pruned field rules. |

---

## 2. Technical Context

**Language/Version**: TypeScript 5.x (`strict: true`), Node.js 20+ runtime.  
**Primary Dependencies**: Next.js 16 (App Router), Zod 3.x, `@upstash/redis` (distributed locks), shadcn/ui.  
**Storage**: ERPNext Healthcare v15 (MariaDB 10.6), Redis (idempotency locks with 24h TTL), Google Sheets (`13rsBLWU_1ZMMPcZaj8oPRc-y0LAvmo4JGnjpT3MiVr8`).  
**Testing**: Vitest, `@testing-library/react`.  
**Target Platform**: Linux server / Edge runtime compatible API routes.  
**Project Type**: Healthcare Clinical Web Service & Administration Portal.  
**Performance Goals**: Webhook ingestion acknowledgment < 2000ms; identity resolution query < 250ms; zero duplicate submissions under network retry.  
**Constraints**: Zero hardcoded strings or magic question IDs; MariaDB datetime formatted strictly as `YYYY-MM-DD HH:mm:ss` (Cairo time); Constitution adherence.  
**Scale/Scope**: Ingesting up to 5,000 monthly assessments; supporting single and multi-member family billing trees.

---

## 3. Constitution Check

*GATE: Verified against `.specify/memory/constitution.md`*

| Principle | Check | Status | Verification Detail |
|---|---|:---:|---|
| **I. Fail Loud** | No silent fallbacks, explicit exceptions | **PASS** | Missing fields or failed resolution log contextual warnings and flag explicit `IDENTITY_CONFLICT` status instead of guessing or swallowing errors. |
| **II. No Hardcoded Values** | Centralized configs & copy | **PASS** | Question widget IDs live in `src/config/forms/evu5SnvQzaus.config.ts`; identity policies in `src/config/organization.ts`; labels in `src/copy/assessments.*.ts`. |
| **III. Plan Before Act** | Documented spec & plan | **PASS** | Feature spec, research, data model, contracts, and quickstart artifacts completely established before code generation. |
| **IV. Non-Destructive Integration** | Open/Closed external schemas | **PASS** | ERPNext custom DocType `Patient Assessment` and non-destructive custom fields (`custom_family_role`, `custom_primary_patient`) extend without modifying core DocTypes. |
| **V. SOLID & View Separation** | Single Responsibility, no tab monoliths | **PASS** | Ingestion logic lives in `assessments/`, identity resolution in `patients/`; views live in App Router nested routes; components are reusable widgets. |
| **VI. Strict Type Safety** | `strict: true`, no `any`, Zod boundaries | **PASS** | All incoming webhooks, ERPNext responses, and form mappings strictly validated using Zod. No `any` used. |
| **VII. Quality Gate** | Test-driven verification | **PASS** | Gate command: `pnpm lint && pnpm type-check && pnpm test && pnpm build`. |

---

## 4. Project Structure & File Manifest

### Documentation (this feature)

```text
specs/049-patient-assessment-system/
├── spec.md              # Feature specification & user stories
├── research.md          # Phase 0: Two-tier deduplication & technical decisions
├── data-model.md        # Phase 1: Entities, Zod schemas, Google Sheets & ERPNext JSON fixtures
├── quickstart.md        # Phase 1: Runnable scenarios & test guide
├── plan.md              # Implementation plan (this file)
├── contracts/
│   ├── patient-identity.contract.ts      # Identity resolver & family tree types
│   ├── assessment-ingestion.contract.ts  # Webhook & gateway contracts
│   ├── form-config.contract.ts           # Declarative field mapping schema
│   ├── digital-assets.contract.ts        # Download governance contracts
│   └── admin-reception-family.contract.ts # Admin reception family account toggle contract
└── tasks.md             # Phase 2 output (/speckit-tasks command)
```

### Source Code to Create & Modify

```text
src/
├── config/
│   ├── forms/
│   │   ├── registry.ts                     # Form config lookup registry
│   │   └── evu5SnvQzaus.config.ts          # Declarative map for 1-Primary Assessment (pruned fields)
│   ├── organization.ts                     # OrganizationIdentityPolicy
│   └── assessments.ts                      # Assessment thresholds & statuses
│
├── copy/
│   ├── assessments.ar.ts                   # Arabic UI copy & error messages
│   └── assessments.en.ts                   # English UI copy
│
├── modules/
│   ├── patients/                           # Centralized Patient Module
│   │   ├── domain/
│   │   │   ├── patient.types.ts            # Extended patient types & family roles
│   │   │   ├── arabic-name-normalizer.ts   # Pure Arabic string folding utility
│   │   │   ├── arabic-name-normalizer.test.ts
│   │   │   └── identity-resolution.types.ts
│   │   ├── application/
│   │   │   ├── resolve-patient-identity.ts # 3-Tier resolution orchestrator
│   │   │   ├── resolve-patient-identity.test.ts
│   │   │   └── register-patient-profile.action.ts
│   │   └── infrastructure/
│   │       ├── erpnext-customer.gateway.ts # Dedicated Customer CRUD
│   │       ├── erpnext-patient.gateway.ts  # ERPNext Patient CRUD (createPatient, family tree)
│   │       └── erpnext-address.gateway.ts  # Address sync
│   │
│   └── assessments/                        # Patient Assessments Module
│       ├── domain/
│       │   ├── assessment.types.ts         # 4-layer assessment schemas
│       │   ├── vitals-extractor.ts         # Declarative metric extraction engine
│       │   └── vitals-extractor.test.ts
│       ├── application/
│       │   ├── ingest-assessment.action.ts # Ingestion pipeline orchestrator (Decision B)
│       │   ├── resolve-conflict.action.ts  # Staff conflict resolution action
│       │   └── dispatch-assessment-link.service.ts # Omnichannel link generator
│       └── infrastructure/
│           ├── adapters/
│           │   ├── fillout.adapter.ts      # Fillout payload mapper
│           │   └── fillout.adapter.test.ts
│           └── erpnext-assessment.gateway.ts # ERPNext Patient Assessment CRUD
│
├── app/
│   ├── api/
│   │   ├── auth/register/route.ts          # Single entry point customer registration
│   │   ├── portal/sso/ghost/route.ts       # 1-click Ghost magic link SSO
│   │   └── webhooks/assessments/route.ts   # Webhook endpoint (Refactored to clean pipeline)
│   └── admin/online-care/assessments/
│       └── page.tsx                        # Assessment review queue (Updated with Conflict tab)
│
├── actions/
│   └── admin.ts                            # Augmented createWalkInPatientAction with family toggle
│
└── components/admin/
    ├── QuickPatientCreateDialog.tsx        # [x] تابع لحساب عائلي موجود؟ toggle + parent combobox
    ├── QuickAppointmentDialog.tsx          # Family member walk-in integration
    ├── assessments/
    │   ├── ConflictResolutionDialog.tsx    # Staff resolution dialog (4 options)
    │   └── sections/                       # 6 dedicated section viewer widgets
    │       ├── PersonalHistoryCard.tsx
    │       ├── FamilyHistoryCard.tsx
    │       ├── MedicalHistoryCard.tsx
    │       ├── FoodPreferencesCard.tsx
    │       ├── DietaryHabitsCard.tsx
    │       └── ObesityActivityCard.tsx
    └── patients/
        ├── FamilyMembersCard.tsx           # Customer family tree viewer
        └── AddFamilyMemberDialog.tsx       # Provision child/spouse under account
```

---

## 5. Implementation Roadmap (for `/speckit-tasks`)

1. **Step 1: Configuration & Form Adapter Pruning**:
   - Create `src/config/forms/registry.ts` and `evu5SnvQzaus.config.ts`.
   - Configure identity fields (Code, Phone, Name) and clinical bio-markers (Age, Gender). Mark Email, Job, Marital Status, Work Nature as omitted.
   - Configure `OrganizationIdentityPolicy` in `src/config/organization.ts`.
2. **Step 2: Centralized Patient Identity Resolution & Single Entry Point**:
   - Implement and test `arabic-name-normalizer.ts`.
   - Implement decomposed gateways (`erpnext-customer.gateway.ts`, `erpnext-patient.gateway.ts`, `erpnext-address.gateway.ts`).
   - Implement and test `resolve-patient-identity.ts` (3-tier resolution).
   - Clean `/api/auth/register` to provision Lead + Customer + Ghost Member without creating an initial Patient.
3. **Step 3: Assessment Domain & Vitals Extraction**:
   - Implement and test `vitals-extractor.ts` using declarative config rules.
   - Implement `fillout.adapter.ts` normalizing raw payload into 6 section JSON objects.
   - Implement `erpnext-assessment.gateway.ts` writing the 4 layers into ERPNext.
4. **Step 4: Webhook Ingestion & Conflict Orchestration**:
   - Implement `ingest-assessment.action.ts` enforcing Decision B (unregistered queuing as `status: 'Conflict'`).
   - Refactor `src/app/api/webhooks/assessments/route.ts` with signature verification and Redis idempotency.
   - Implement `resolve-conflict.action.ts` for administrative resolution.
5. **Step 5: UI Enhancement & Modular Section Viewers**:
   - Create 6 modular section viewers in `src/components/admin/assessments/sections/`.
   - Build `ConflictResolutionDialog.tsx`.
   - Add `FamilyMembersCard.tsx` on patient profile.
6. **Step 6: Admin Reception Family Member Quick Registration (FR-012)**:
   - Augment `CreateWalkInPatientInputSchema` with `isFamilyMember`, `primaryCustomerId`, `primaryPatientId`, and `familyRole`.
   - Update `createWalkInPatientAction` in `src/actions/admin.ts` to link to existing `primaryCustomerId` without creating a duplicate Customer.
   - Add progressive disclosure toggle `[ ] تابع لحساب عائلي موجود؟ (Part of an existing family account?)` with primary account combobox in `QuickPatientCreateDialog.tsx` and `QuickAppointmentDialog.tsx`.
7. **Step 7: Verification & Quality Gate**:
   - `pnpm lint && pnpm type-check && pnpm test && pnpm build`.
