# Feature Specification: Dynamic Service Reports Engine, Patient Profile Shell Refactor & InBody Dial H30 Integration

**Feature Branch**: `054-service-reports-inbody`  
**Feature Number**: `054`  
**Created**: 2026-11-11  
**Status**: Ready for Design Verification (`/speckit-tasks`)  
**Input**: Reviewed Two-Module Clinical Architecture (`architectural-review.md`) incorporating all 14 rule & SOLID fixes (F-01 through F-14 applicable to Shared Platform + Module 1)

---

## 1. Executive Summary & Architectural Scope

NutriShift offers billable clinical diagnostic services (such as `InBody Basic Assessment` / `SRV-INBODY-BASIC` on the clinic's **InBody Dial H30** consumer analyzer) both as standalone paid items and as entitlements inside composite nutrition packages (`PatientPackageEntitlement`).

Because the **InBody Dial H30** provides no external API, USB, serial port, or unencrypted BLE export, clinics capture measurements either via the **InBody App Guest Mode screenshot/Share**, the **4 metrics on the H30 LCD screen**, or **full manual entry**. Raw capture must pass through an optional **AI structured extraction** stage and a mandatory **human-in-the-loop review** before projecting verified data into the patient's Body Composition ledger and ERPNext Vital Signs.

This feature delivers three cohesive foundations in Milestone 1:
1. **Prerequisite Refactor (F-12 / Error Case #001 & Rule 9 Fix)**: Decompose the monolithic `PatientDetailsTabs.tsx` client switcher into a Next.js App Router **Server Layout + Nested Sub-Routes** under `/admin/patients/[id]/`, eliminating client overfetching and dual navigation paradigms before adding `/inbody`.
2. **Shared Clinical AI Extraction & Split-Screen Review Platform**: Schema-driven multimodal document extractor (`src/modules/ai/structured-extractor.ts`) + reusable split-screen document review widget (`src/components/diagnostics/DocumentExtractionReview.tsx`).
3. **Module 1 — Dynamic Service Reports (`src/modules/service-reports/`) & InBody Dial H30 (`SRV-INBODY-BASIC`)**: Declarative template registry, registered BIA formula engine, optimistic-locking verification gate with immutable audit diff, and idempotent multi-target profile sync adapters.

---

## 2. User Scenarios & Testing *(mandatory)*

### User Story 0 (Prerequisite P0) - Patient Profile Server Layout & Nested Sub-Routes

As a clinician or back-office operator reviewing a patient file,  
I want each independent clinical ledger inside `/admin/patients/[id]` (Appointments, Documents, Vitals, Invoices, Audit Log) to live at its own bookmarkable nested route rather than a single client tab bundle,  
So that pages load only the data needed for the active view, support side-by-side multi-window comparison, and cleanly accommodate new sub-ledgers (`/inbody`, `/investigations/*`).

**Why this priority**: Enforces `engineering-principles.md §8` and `architectural-errors-log.md` (Error Case #001 & Rule 9). Adding `/admin/patients/[id]/inbody` without refactoring the existing tab monolith would leave two conflicting navigation models on the patient file.

**Independent Test**: Navigate to `/admin/patients/[id]`, `/admin/patients/[id]/documents`, `/admin/patients/[id]/vitals`, `/admin/patients/[id]/invoices`, and `/admin/patients/[id]/audit`. Verify each route fetches only its own slice via Server Components, renders inside a shared Patient Hero Layout (`PatientProfileLayout`), and middle-clicking any link opens an independent window.

**Acceptance Scenarios**:
1. **Given** an admin visits `/admin/patients/PAT-001/vitals`, **When** the route renders, **Then** invoices, audit logs, and documents queries are NOT executed for that request.
2. **Given** legacy bookmarks pointing to `/admin/patients/PAT-001`, **Then** the overview index renders cleanly with the Patient Hero Card and primary overview/appointments without runtime errors.

---

### User Story 1 - Trigger & Capture InBody Dial H30 Service Report (`SRV-INBODY-BASIC`) (Priority: P1)

As a clinic nurse, receptionist, or clinical dietitian,  
I want to initiate an InBody assessment from a paid invoice, a patient's package entitlement, or directly from the patient's profile and capture results via screenshot AI extraction, 4-metric LCD quick entry, or manual form entry,  
So that every InBody Dial H30 scan (including Guest Mode) enters a structured clinical workflow without proprietary hardware APIs.

**Why this priority**: Core operational workflow allowing immediate clinic adoption of the H30 hardware.

**Independent Test**: Initiate a report for `SRV-INBODY-BASIC`. Test all 3 capture paths:
- Upload an InBody App Guest Mode PNG/PDF → AI populates structured draft fields with per-field confidence badges (`high | medium | low`).
- Enter the 4 H30 LCD readings (Weight, PBF%, SMM, Visceral Fat) → BIA formulas automatically compute BFM (kg), Fat-Free Mass (kg), BMI, and Katch-McArdle BMR using patient height.
- Enter all fields manually without a file upload.

**Acceptance Scenarios**:
1. **Given** a report in `registered` or `awaiting_document` state and an uploaded InBody screenshot, **When** AI extraction runs and succeeds, **Then** the status transitions to `preliminary`, extracted fields are validated against semantic scalar rules, and confidence levels are attached per field.
2. **Given** an unreadable image or AI service failure, **When** extraction fails, **Then** the status transitions loudly to `extraction_failed` with explicit failure reason and prompts the operator for manual entry without losing the stored file.
3. **Given** Weight `80 kg` and PBF `25.0%` on H30 LCD quick entry with Height `175 cm`, **When** formula derivation runs, **Then** BFM = `20.0 kg`, FFM = `60.0 kg`, BMI = `26.12`, and Katch-McArdle BMR = `1666 kcal`.

---

### User Story 2 - Split-Screen Human Verification & Idempotent Profile Sync (Priority: P1)

As a clinical nutritionist or physician,  
I want to review AI-extracted or manual InBody drafts side-by-side against the original uploaded scan image, correct any misread values, and verify the report so that synced ledgers update reliably,  
So that unverified AI guesses never corrupt official patient records and transient ERPNext failures can be retried safely without creating duplicate entries.

**Why this priority**: Critical clinical safety gate + distributed storage resilience (`engineering-principles.md §9`).

**Independent Test**: Open `/admin/services/reports/[reportId]/review` in split-screen mode. Edit one AI-extracted value, click "Verify & Sync", simulate an ERPNext timeout on Target 2 while Target 1 succeeds, then trigger isolated retry on Target 2.

**Acceptance Scenarios**:
1. **Given** Staff A and Staff B open the same `preliminary` report at `version = 2`, **When** Staff A verifies first (incrementing to `version = 3`) and Staff B subsequently submits with stale `expectedVersion = 2`, **Then** the system throws a loud `ConflictError` prompting Staff B to reload without overwriting Staff A's verification.
2. **Given** a human operator modifies `smm_kg` from AI-extracted `31.4` to `34.1` and confirms, **When** verification completes, **Then** an immutable `VerificationAudit` record persists `{ aiOriginalValues, humanCorrectedFields: ['smm_kg'], finalValues, verifiedBy, verifiedAt }`.
3. **Given** Target 1 (`inbody_assessments` in MariaDB) succeeds and Target 2 (`erpnext_vital_signs` in ERPNext) fails with network timeout, **When** the operator clicks "Retry Failed Sync" for Target 2, **Then** Target 2 retries idempotently without duplicating the Target 1 MariaDB record.

---

### User Story 3 - Patient Body Composition Ledger & Clinic Queue (Priority: P1)

As a clinical nutritionist monitoring patient fat-loss vs muscle retention,  
I want a dedicated `/admin/patients/[id]/inbody` ledger with trend visualization and a clinic-wide `/admin/services/reports` pending queue,  
So that no paid or package-redeemed service report is left unfinished and longitudinal body composition progress is visible at a glance.

**Independent Test**: Verify 3 verified InBody scans for a patient appear chronologically at `/admin/patients/[id]/inbody` with delta indicators (`Δ Weight`, `Δ SMM`, `Δ PBF`, `Δ Visceral Fat`), source document preview links, and per-target sync status badges.

---

### User Story 4 - Open/Closed Service Template Extensibility (Priority: P2)

As a system architect adding future diagnostic services (e.g., RMR Indirect Calorimetry or CGM 14-Day Summary),  
I want each service template, formula, and sync adapter to self-register through typed contracts without editing central dispatch switches,  
So that new clinical services scale cleanly with zero regression risk to InBody workflows.

**Independent Test**: Register a second mock template using `registerServiceReportTemplate` + `registerSyncAdapter` in an automated test and execute end-to-end validation + formula execution without modifying core engine files.

---

### Edge Cases

- **Unreadable Image / Blurry Photo**: Transitions to `extraction_failed`, logs context, preserves attached `documentId`, allows direct manual entry + verification.
- **Gemini Quota Exhaustion (HTTP 429)**: System does **not** execute blind immediate retry loops; records `extraction_failed` (code `QUOTA_EXCEEDED`), alerts Sentry, and allows manual entry or deferred retry.
- **Malformed/Schema-Invalid AI JSON**: Caught at Zod boundary; never silently coerces nulls to `0`. Surfaces validation diff to Sentry and leaves report ready for manual review.
- **No Uploaded File (Hardware LCD or Manual Flow)**: `documentId` is `null`; left panel shows "H30 LCD / Manual Entry — No File Attached"; `erpnext_vital_signs` sync proceeds with `inbodyAttachmentUrl: undefined`.
- **Stale Concurrent Edit**: Rejects verification loudly via optimistic `version` check (`ConflictError`).
- **Partial Sync Failure**: Report stays `final` (verified clinical truth is already confirmed); failed target shows explicit error badge + isolated per-target retry action.

---

## 3. Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST decompose `PatientDetailsTabs.tsx` into a Server Component `PatientProfileLayout` and dedicated nested App Router routes for `appointments`, `documents`, `vitals`, `invoices`, and `audit`.
- **FR-002**: System MUST implement a generic multimodal AI extractor (`src/modules/ai/structured-extractor.ts`) that auto-generates JSON Schema (`z.toJSONSchema()`) and structured prompts directly from template field definitions, returning extracted values, per-field confidence (`high | medium | low`), and categorized failure results.
- **FR-003**: AI extraction MUST enforce explicit failure classification across: expected domain failures (unreadable/malformed), transient infrastructure timeouts (max 2 bounded retries with backoff), HTTP 429 quota limits (fail-fast/defer without retry loop + Sentry alert), and unexpected schema mismatches.
- **FR-004**: System MUST define a strongly typed `ServiceReportTemplate` contract supporting fine-grained semantic field types (`integer`, `decimal`, `percentage`, `ratio`, `string`, `enum`, `date`), `DocumentCategory` derived strictly from `STORAGE_CONFIG.CATEGORIES`, typed `FormulaId` keys, and discriminated `SyncRule` unions constrained to target schemas.
- **FR-005**: System MUST implement a self-registering `SyncAdapterRegistry` (`ISyncAdapter` port) and `FormulaRegistry` with fail-fast duplicate/missing detection — zero central `switch` statements over concrete adapters.
- **FR-006**: System MUST track Service Report lifecycle using FHIR-aligned statuses: `registered | awaiting_document | preliminary | extraction_failed | final | amended | cancelled`.
- **FR-007**: System MUST separate report verification (`verify-report.service.ts`) from downstream profile synchronization (`execute-profile-sync.service.ts`) per Single Responsibility.
- **FR-008**: Verification MUST enforce optimistic locking via monotonic `version` column and persist an immutable `VerificationAudit` JSON record capturing `aiOriginalValues`, `humanCorrectedFields`, `finalValues`, `confidenceReport`, `verifiedBy`, and `verifiedAt`.
- **FR-009**: Synchronization adapters MUST enforce idempotency using `serviceReportId` as external/local correlation key and persist per-target `sync_status_json` (`pending | synced | failed`, `retryCount`, `lastError`).
- **FR-010**: System MUST seed and register the `SRV-INBODY-BASIC` template supporting InBody Dial H30 App Guest Mode extraction, H30 4-metric LCD derived formulas (`BFM`, `FFM`, `Katch-McArdle BMR`), and sync to both `patient_inbody_assessments` (MariaDB) and `Vital Signs` (ERPNext via `ICareGateway`).
- **FR-011**: System MUST expose `/admin/services/reports` (queue), `/admin/services/reports/[reportId]/review` (split-screen drawer/view), and `/admin/patients/[id]/inbody` (longitudinal ledger & charts).

### Key Entities

- **ServiceReport**: Operational lifecycle instance persisted in MariaDB storing patient linkage, service/template code, billing reference (invoice or package entitlement), `documentId`, `version`, FHIR status, extracted/verified JSON snapshots, `VerificationAudit`, and per-target `sync_status_json`.
- **PatientInBodyAssessment**: Normalized MariaDB projection linked via unique `service_report_id` (idempotency key) for fast longitudinal queries and body composition delta charts.
- **ServiceReportTemplate**: Typed code-registered definition specifying fields, semantic validation bounds, derived `FormulaId`s, and typed `SyncRule`s.
- **VerificationAudit**: Immutable clinical provenance snapshot recording AI vs human edits on promotion.

---

## 4. Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Staff can verify and sync an InBody Dial H30 report (via App screenshot OR 4-metric LCD quick entry) into Patient InBody Ledger and ERPNext Vital Signs in under 60 seconds.
- **SC-002**: Adding a second Service Report template + sync adapter requires zero modifications to existing core service, engine, or dispatcher files (verified via automated extensibility test).
- **SC-003**: 100% of simulated concurrent verification collisions raise explicit `ConflictError` with zero silent data overwrites.
- **SC-004**: 100% of simulated partial sync failures allow isolated retry of the failed target with zero duplicate rows created in MariaDB.
- **SC-005**: Patient detail page initial route loads only the active route slice (Appointments, Vitals, InBody, etc.) with zero legacy monolith `PatientDetailsTabs.tsx` references remaining.
- **SC-006**: `pnpm lint && pnpm type-check && pnpm test && pnpm build` pass with zero errors and zero warnings.

---

## 5. Assumptions

- **Storage Architecture**: Operational structured records (`service_reports`, `patient_inbody_assessments`) reside in **MariaDB 10.6+** (`nutrishift_portal` via `mysql2` pool + `executeQuery`, `JSON` columns, `formatMariaDbDateTime` Cairo timestamps); binary scans (`File` with `isPrivate: true`) and canonical `Vital Signs` + `Sales Invoice` (`4130`) reside in **ERPNext v15**; cache tags and distributed locks reside in **Redis**.
- **Resolved Review Decisions**:
  1. **Status Vocabulary**: Canonical statuses adopt **FHIR-aligned naming** (`registered | awaiting_document | preliminary | extraction_failed | final | amended | cancelled`) with clinical English & Arabic display labels in `src/copy/`.
  2. **AI Accuracy Telemetry Scope**: `VerificationAudit` diff snapshots are persisted in MariaDB from Day 1; a standalone analytics UI dashboard for AI accuracy metrics is deferred to a future iteration.
  3. **Patient Profile Shell Scope**: Decomposing `PatientDetailsTabs.tsx` is included as **User Story 0 (Prerequisite P0)** at the start of this feature so `/admin/patients/[id]/inbody` mounts natively inside the clean Server Layout.
- **Patient Scoped Upload Links**: Expiring WhatsApp upload tokens (`/upload/[token]`) shared by both Service Reports and Investigations are planned in Feature `055-investigations-management` (while staff upload via `/admin/services/reports/[reportId]/review` uses the existing authenticated `uploadDocumentService` immediately in `054`).
- **Authorization**: Clinical staff roles (`doctor`, `dietitian`, `admin`) can verify & promote reports to `final`; `receptionist` / `nurse` roles may create reports, attach documents, and run AI extraction to `preliminary` draft status (configurable via `src/config/permissions.ts`).
