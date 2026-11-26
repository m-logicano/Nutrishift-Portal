# Implementation Plan: Dynamic Multi-Device Body Composition & Collective InBody File Import

**Branch**: `090-inbody-collective-import` | **Date**: 2026-11-22 | **Spec**: [specs/090-inbody-collective-import/spec.md](file:///c:/wamp64/www/Nutrishift-Portal/specs/090-inbody-collective-import/spec.md)

**Input**: Feature specification from `specs/090-inbody-collective-import/spec.md`

---

## Summary

Build a dynamic, multi-device body composition ingestion engine supporting InBody Dial H30, H40 (with Soft Lean Mass, Leg Muscle Level, Segmental Balance), and future clinical analyzers. The engine parses daily collective CSV exports via a dedicated Route Handler (`POST /api/admin/inbody/parse-csv`), enforces Option A duplicate locking (already-imported rows are disabled), presents an interactive multi-record review slider/tabs component where metrics can be inspected/adjusted, and executes batch ingestion via Server Actions. Longitudinal baseline pinning persists in MariaDB and mirrors a `< 1KB` snapshot to ERPNext `Patient.custom_pinned_inbody_json` for instant 0ms SSR first-paint on Tab 1 Dossier and trend comparisons on Tab 6.

---

## Technical Context

**Language/Version**: TypeScript 5.x (strict: true, no `any`)  
**Primary Dependencies**: Next.js 15 (App Router), React 19, Zod, Lucide React, Tailwind CSS  
**Storage**: MariaDB 10.x / MySQL 8 (InnoDB utf8mb4), ERPNext REST API (Healthcare v15)  
**Testing**: Vitest, React Testing Library  
**Target Platform**: Web application (Desktop/Tablet optimized for clinic dietitians and nurses)  
**Project Type**: Healthcare diagnostic platform and clinical EHR dossier module  
**Performance Goals**: File parsing and duplicate matching in < 150ms for daily exports up to 100 scans; 0ms SSR first-paint for pinned dossier card  
**Constraints**:
- Rule 15: Read operations must use Route Handlers (`/api/...`), Server Actions are mutations only.
- Fail Loud (Constitution Principle I): Never silently swallow parse or sync failures.
- No Hardcoded Values (Constitution Principle II): All strings in `src/copy/`, all constants in `src/config/`.
- Privacy: Collective CSV files are parsed transiently in-memory and never saved to a single patient's file storage.
- Datetime Formatting: MariaDB `DATETIME` columns must be formatted as `YYYY-MM-DD HH:mm:ss` anchored to clinic local time (`Africa/Cairo`).

---

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Assessment | Status |
|---|---|---|
| **I. Fail Loud** | Zod validates boundary schemas. Unreadable CSVs, malformed dates, and out-of-bounds metrics throw explicit typed errors. Database constraint errors are surfaced contextually. | **PASS** |
| **II. No Hardcoded Values** | Device bounds, service codes, template IDs in `src/config/diagnostics.ts`. All Arabic and English UI labels and error banners in `src/copy/diagnostics.*.ts` and `src/copy/patient-profile.*.ts`. | **PASS** |
| **III. Plan Before Act** | All technical decisions and alternatives researched in `research.md`. Interface contracts locked in `contracts/`. Runnable validation scenarios established in `quickstart.md`. | **PASS** |
| **IV. Non-Destructive External Integration** | Native ERPNext DocTypes (`Patient`) are extended strictly via standard `custom_*` fields (`custom_pinned_inbody_json`). ERPNext Vital Signs sync runs in an isolated handler so external timeouts never roll back MariaDB transactions. | **PASS** |
| **V. SOLID & View-Component Separation** | `BodyCompositionDeviceRegistry` follows Open/Closed. Modal components in `src/components/admin/patients/inbody/` remain decoupled from page data fetching. Route handler in `app/api/admin/inbody/parse-csv/route.ts`. | **PASS** |
| **VI. Strict Type Safety** | `strict: true`. Zod schemas validate CSV parsing, batch import inputs, and pinned snapshots. `InBodyCaptureMethod` ENUM blast radius reconciled across domain, infrastructure, and database. | **PASS** |
| **VII. Test-Driven Verification Gate** | Automated unit tests co-located for parsers, registry, server actions, and UI components. Full gate: `pnpm lint && pnpm type-check && pnpm test && pnpm build`. | **PASS** |

---

## Project Structure

### Documentation (this feature)

```text
specs/090-inbody-collective-import/
├── spec.md              # Feature specification
├── plan.md              # Implementation plan (this file)
├── research.md          # Phase 0: Technical decisions & alternatives
├── data-model.md        # Phase 1: Entity model, DDL, and Zod schemas
├── quickstart.md        # Phase 1: Runnable validation scenarios
└── contracts/           # Phase 1: Interface contracts
    ├── parse-csv.contract.ts
    ├── batch-import.contract.ts
    ├── device-spec.contract.ts
    └── pinned-inbody.contract.ts
```

### Source Code (repository root)

```text
src/
├── app/
│   └── api/
│       └── admin/
│           └── inbody/
│               └── parse-csv/
│                   ├── route.ts                         # Route Handler for CSV parse & duplicate check
│                   └── __tests__/route.test.ts
├── actions/
│   ├── inbody-capture.ts                                # Server Actions: batch import & pinning
│   └── __tests__/inbody-capture.action.test.ts
├── config/
│   ├── diagnostics.ts                                   # H40 constants, bounds, service codes
│   └── patient-profile.ts
├── copy/
│   ├── diagnostics.ar.ts & diagnostics.en.ts            # Localized modal, filter, and review copy
│   └── patient-profile.ar.ts & patient-profile.en.ts    # Pinned card copy
├── modules/
│   └── service-reports/
│       ├── domain/
│       │   ├── body-composition-device.types.ts        # Device spec & metric interfaces
│       │   ├── pinned-inbody.types.ts                  # Pinned snapshot Zod schema
│       │   ├── service-report.types.ts                 # Extended InBodyCaptureMethodSchema
│       │   ├── sync-rule.types.ts                      # Extended sync payloads
│       │   └── specs/
│       │       ├── inbody-h30.spec.ts                  # H30 concrete spec
│       │       └── inbody-h40.spec.ts                  # H40 concrete spec
│       ├── infrastructure/
│       │   ├── inbody-assessment.repo.ts               # Scan ownership, batch upsert, pinning methods
│       │   ├── device-registry/
│       │   │   ├── body-composition-device.registry.ts # Open/Closed device registry
│       │   │   └── __tests__/body-composition-device.registry.test.ts
│       │   ├── parsers/
│       │   │   ├── inbody-collective-csv.parser.ts     # Collective CSV parser
│       │   │   └── __tests__/inbody-collective-csv.parser.test.ts
│       │   └── sync-adapters/
│       │       └── inbody-ledger.adapter.ts            # Updated for new columns & backwards compat
│       └── templates/
│           ├── inbody-h40-basic.template.ts            # H40 service report template
│           └── register-templates.ts                   # Bootstraps H40 template into registry
├── components/
│   └── admin/
│       └── patients/
│           ├── inbody/
│           │   ├── PatientInBodyCaptureModal.tsx        # Dynamic modal with Manual / CSV modes
│           │   ├── PatientInBodyCandidateGrid.tsx       # Scans table with filters and Option A locking
│           │   ├── PatientInBodyReviewSlider.tsx        # Tabs/carousel review slider for selected scans
│           │   └── __tests__/PatientInBodyCaptureModal.test.tsx
│           ├── PatientPinnedInBodyCard.tsx              # Tab 1 Dossier pinned card
│           ├── PatientInBodyTrendsCard.tsx              # Tab 6 comparison against pinned baseline
│           ├── PatientInBodyHistoryTable.tsx            # Tab 6 pinned badge and pin/unpin dialogs
│           ├── PatientInBodyQuickCapture.tsx            # Tab 6 modal trigger button
│           ├── PatientDocumentsGrid.tsx                 # Tab 3 modal trigger button
│           └── PatientFullDossierCards.tsx              # Tab 1 Dossier layout integration
└── server/
    └── db/
        └── schema.ts                                    # Schema DDL & Zod entity updates
```

---

## Detailed Task Breakdown

### Task 1: Database Schema & InBody Assessment Repository Enhancement
1. Update `src/server/db/schema.ts`:
   - Add `'device_file_import'` to `capture_method` ENUM on both `patient_inbody_assessments` and `service_reports`.
   - Add columns: `device_model`, `external_scan_id`, `extended_metrics_json`, `is_pinned`, `pinned_at`, `pinned_by`.
   - Add unique index on `external_scan_id` and composite index on `(patient_id, is_pinned)`.
2. Update `src/modules/service-reports/domain/service-report.types.ts`:
   - Add `'device_file_import'` to `InBodyCaptureMethodSchema`.
   - Update `PatientInBodyAssessmentRecord` with `isPinned: boolean`, `pinnedAt: string | null`, `pinnedBy: string | null`, `deviceModel: string`, `externalScanId: string | null`, `extendedMetricsJson: Record<string, unknown> | null`.
3. Update `src/modules/service-reports/domain/sync-rule.types.ts`:
   - Extend `InBodyAssessmentSyncPayload` with optional `deviceModel`, `externalScanId`, `extendedMetricsJson`.
4. Update `src/modules/service-reports/infrastructure/inbody-assessment.repo.ts`:
   - Extend `UpsertInBodyAssessmentInput`.
   - Implement `checkExistingScanOwnership(scanIds: string[])`.
   - Implement `batchUpsertAssessments(records: UpsertInBodyAssessmentInput[])`.
   - Implement `setPinnedAssessment`, `clearPinnedAssessment`, `getPinnedAssessment`.
   - Update `mapRowToAssessment()` to map the new columns.
5. Update `src/modules/service-reports/infrastructure/sync-adapters/inbody-ledger.adapter.ts`:
   - Pass default `deviceModel: 'H30'`, `externalScanId: null`, `extendedMetricsJson: null` for backward compatibility.
6. Write unit tests in `src/modules/service-reports/infrastructure/__tests__/inbody-assessment.repo.test.ts`.

### Task 2: Multi-Device Domain Registry & Device Specifications (H30 & H40)
1. Create `src/modules/service-reports/domain/body-composition-device.types.ts`.
2. Create `src/modules/service-reports/domain/pinned-inbody.types.ts`.
3. Create `src/modules/service-reports/domain/specs/inbody-h30.spec.ts`.
4. Create `src/modules/service-reports/domain/specs/inbody-h40.spec.ts` (with `Soft Lean Mass`, `Leg Muscle Level`, `Upper-Lower`, `Upper`, `Lower`).
5. Create `src/modules/service-reports/infrastructure/device-registry/body-composition-device.registry.ts`.
6. Update `src/config/diagnostics.ts` with H40 constants, bounds, service codes.
7. Create `src/modules/service-reports/templates/inbody-h40-basic.template.ts`.
8. Update `src/modules/service-reports/templates/register-templates.ts` to validate and register `INBODY_H40_BASIC_TEMPLATE` during startup bootstrap.
9. Write unit tests in `src/modules/service-reports/infrastructure/device-registry/__tests__/body-composition-device.registry.test.ts`.

### Task 3: InBody Collective CSV Parser
1. Create `src/modules/service-reports/infrastructure/parsers/inbody-collective-csv.parser.ts`:
   - Delimiter handling (comma, semicolon), CRLF/LF normalization.
   - Header signature detection matching device specs in `bodyCompositionDeviceRegistry`.
   - Timestamp parser converting `YYYYMMDDHHmmss` to ISO-8601 string.
   - Deterministic `externalScanId = ${deviceModel}-${rawTimestamp}`.
   - Numeric conversions, bounds checks, and fail-loud error reporting for corrupted rows.
2. Write unit tests in `src/modules/service-reports/infrastructure/parsers/__tests__/inbody-collective-csv.parser.test.ts` using real `InBody-20261122.csv` data.

### Task 4: Read Route Handler & Mutation Server Actions
1. Create Route Handler `src/app/api/admin/inbody/parse-csv/route.ts` (Rule 15 compliant):
   - Accepts multipart `FormData` with CSV file and target `patientId`.
   - Parses file via `InBodyCollectiveCsvParser`.
   - Queries `inbodyAssessmentRepository.checkExistingScanOwnership` in one batched SQL query.
   - Returns `ParseCollectiveCsvResponse` with `CandidateScan[]` badged with `available`, `already_imported_same_patient`, or `already_imported_other_patient`.
2. Create Server Actions in `src/actions/inbody-capture.ts`:
   - `batchImportPatientInBodyAction(input: BatchImportInBodyInput)`:
     - Enforces staff authorization.
     - Re-verifies that no candidate is owned by another patient.
     - Creates `ServiceReport` records (status `'final'`, capture method `'device_file_import'`, billing source `'direct_clinical'`).
     - Transactionally writes to `patient_inbody_assessments`.
     - Executes isolated sync to ERPNext Vital Signs for the latest scan in a detached `try/catch`.
     - Emits revalidation tag `patient-${patientId}`.
   - `pinPatientInBodyAction(input: PinPatientInBodyInput)`:
     - Sets `is_pinned = 1` in MariaDB (clearing other pins for that patient).
     - Mirrors `< 1KB` `PinnedInBodySnapshot` into ERPNext `Patient.custom_pinned_inbody_json`.
   - `unpinPatientInBodyAction(input: { patientId: string })`:
     - Clears pin in MariaDB and ERPNext.
3. Write automated tests in `src/app/api/admin/inbody/parse-csv/__tests__/route.test.ts` and `src/actions/__tests__/inbody-capture.action.test.ts`.

### Task 5: Dynamic Capture & Multi-Record Review Modal Component
1. Add localized strings to `src/copy/diagnostics.ar.ts` and `src/copy/diagnostics.en.ts` for all modal states, filters, table headers, duplicate badges, and review slider controls.
2. Create `src/components/admin/patients/inbody/PatientInBodyCandidateGrid.tsx`:
   - Quick filters: `[الأحدث (Last 1)]`, `[آخر 5 (Last 5)]`, `[غير المستورد فقط (All Unimported)]`.
   - Scans table with columns: Time, Device, Weight, SMM, PBF, Status badge, Checkbox.
   - Strictly disables checkboxes for already-imported rows (Option A).
3. Create `src/components/admin/patients/inbody/PatientInBodyReviewSlider.tsx`:
   - Navigation tabs/carousel for selected scans.
   - Editable metric fields (pre-fills `heightCm` from patient profile, displays device-calculated BMI).
   - Delete/remove button to discard individual candidate scans.
   - "Confirm & Import [N] Records" submit button with loading and error states.
4. Create `src/components/admin/patients/inbody/PatientInBodyCaptureModal.tsx`:
   - Mode Tabs: `[إدخال يدوي (Manual Entry)]` | `[استيراد من ملف CSV (Import CSV)]`.
   - In manual mode: dynamically renders input fields according to chosen device spec.
   - In CSV mode: renders file dropzone -> candidate grid -> review slider.
5. Write component tests in `src/components/admin/patients/inbody/__tests__/PatientInBodyCaptureModal.test.tsx`.

### Task 6: Profile Views Integration & InBody Pinning UI (Tab 6, Tab 1, Tab 3)
1. Add localized strings to `src/copy/patient-profile.ar.ts` and `src/copy/patient-profile.en.ts` for the pinned card.
2. Create `src/components/admin/patients/PatientPinnedInBodyCard.tsx`:
   - Displays pinned baseline date, weight, SMM, PBF, visceral fat, and link to Tab 6.
   - Embeds into `src/components/admin/patients/PatientFullDossierCards.tsx` on Tab 1 Dossier alongside food recall and symptoms cards.
3. Update `src/components/admin/patients/PatientInBodyTrendsCard.tsx` (Tab 6):
   - Computes delta against pinned baseline when a pinned scan exists, with a clean toggle to switch between `Vs Previous` and `Vs Baseline Pinned`.
4. Update `src/components/admin/patients/PatientInBodyHistoryTable.tsx` (Tab 6):
   - Displays "Pinned" badge on the active baseline row.
   - Adds "Pin as Baseline" / "Unpin" action with confirmation dialog.
5. Wire trigger buttons to open `PatientInBodyCaptureModal`:
   - In Tab 6 (`PatientInBodyQuickCapture.tsx` or header).
   - In Tab 3 (`PatientDocumentsGrid.tsx` header).
6. Write tests in `src/components/admin/patients/__tests__/PatientPinnedInBodyCard.test.tsx`, `PatientInBodyTrendsCard.test.tsx`, and `PatientInBodyHistoryTable.test.tsx`.

### Task 7: Full Verification Gate
Execute the full mandatory verification suite:
```bash
pnpm lint && pnpm type-check && pnpm test && pnpm build
```
Verify zero warnings and zero errors before completion.
