---
description: "Actionable tasks list for Online Care Management & Telehealth Decoupling"
---

# Tasks: Online Care Management & Telehealth Decoupling (المتابعات الأونلاين)

**Feature**: `046-online-care-management`  
**Input**: Design documents from `specs/046-online-care-management/` (`spec.md`, `plan.md`, `data-model.md`, `contracts/`, `research.md`)

---

## Phase 0: Setup & Foundational (Catalog & Modality Foundation)

**Purpose**: Core types, schema extensions, and catalog package registration required before UI and webhook implementation.

- [x] T001 [P] [Foundational] Extend `ServiceTypeEnum` in `src/modules/catalog/domain/catalog.types.ts` to include `'online_nutrition_program'`.
- [x] T002 [P] [Foundational] Add `custom_modality: z.enum(['In-Clinic', 'Telehealth']).default('In-Clinic')` and `custom_meeting_link: z.string().url().optional()` to `BookAppointmentInputSchema` in `src/modules/appointments/application/book-appointment.action.ts`.
- [x] T003 [Foundational] Update ERPNext appointment payload mapping in `src/modules/appointments/application/book-appointment.action.ts` to persist `custom_modality` and `custom_meeting_link`.
- [x] T004 [P] [Foundational] Define `OFFICIAL_ONLINE_PACKAGES` and `REMOTE_CARE_SERVICES` in `src/modules/catalog/domain/online-packages.data.ts`.
- [x] T005 [Foundational] Integrate online packages into `src/modules/catalog/infrastructure/redis-catalog.repo.ts` fallback list.
- [x] T006 [P] [Foundational] Create centralized configuration in `src/config/online-care.ts` (routes, SLA thresholds, meeting providers).
- [x] T007 [P] [Foundational] Create centralized Arabic and English copy dictionaries in `src/copy/online-care.ts`.

**Checkpoint**: Foundation ready — catalog supports online nutrition programs and appointment modality is typed and persisted.

---

## Phase 1: Physical Queue Decoupling (User Story 1 - Queue Isolation)

**Goal**: Ensure online telehealth appointments never enter `/admin/queue` or display on in-clinic TV waiting signage.

### Tests for Phase 1
- [x] T008 [P] [US1] Unit test in `test/modules/appointments/queue-modality-filter.test.ts` verifying appointments with `custom_modality === 'Telehealth'` are excluded from live waiting room queries.

### Implementation for Phase 1
- [x] T009 [US1] Update `getTodayQueueAppointments()` in `src/modules/appointments/infrastructure/appointment.repo.ts` to filter out `custom_modality === 'Telehealth'`.
- [x] T010 [US1] Update `LiveQueueBoard.tsx` in `src/components/admin/LiveQueueBoard.tsx` to assert non-telehealth modality and prevent virtual appointments from occupying physical room slots.
- [x] T011 [US1] Update Reception Quick Booking modal in `src/components/admin/QuickAppointmentDialog.tsx` to allow selecting between `In-Clinic` and `Telehealth` modalities.

**Checkpoint**: Physical clinic queue operates 100% isolated from online appointments.

---

## Phase 2: Online Care Hub UI (`/admin/online-care`) (User Story 1 - Dedicated Workspace) 🎯 MVP

**Goal**: Build the dedicated clinical desk for remote nutrition coaching (`المتابعات الأونلاين`).

### Tests for Phase 2
- [x] T012 [P] [US1] Contract & validation tests for `TelehealthSessionSchema` and `CareTaskItemSchema` in `test/modules/online-care/contracts.test.ts`.

### Implementation for Phase 2
- [x] T013 [P] [US1] Build `TelehealthSessionCard.tsx` in `src/components/admin/online-care/TelehealthSessionCard.tsx` (Countdown timer, tier badge, one-click Google Meet launch, assessment drawer trigger).
- [x] T014 [P] [US1] Build `AssessmentPreviewDrawer.tsx` in `src/components/admin/online-care/AssessmentPreviewDrawer.tsx` (Slide-out drawer rendering patient's Fillout survey answers categorized by step).
- [x] T015 [P] [US1] Build `CareTaskCard.tsx` in `src/components/admin/online-care/CareTaskCard.tsx` (Task card for meal plans due, assessment audits, and WhatsApp follow-up actions).
- [x] T016 [US1] Create server action `getTelehealthDaySessionsAction` in `src/actions/online-care.ts` to fetch today's video sessions with practitioner filtering.
- [x] T017 [US1] Create server action `getOnlineCareTaskboardAction` in `src/actions/online-care.ts` to query pending assessments and meal plans due.
- [x] T018 [US1] Create route layout `src/app/admin/online-care/layout.tsx` with sub-navigation header (`/sessions`, `/assessments`, `/plans`) and active counters.
- [x] T019 [US1] Create route page `src/app/admin/online-care/sessions/page.tsx` rendering the Telehealth Video Cockpit.
- [x] T020 [US1] Create route page `src/app/admin/online-care/assessments/page.tsx` rendering incoming assessment audit queue.
- [x] T021 [US1] Create route page `src/app/admin/online-care/plans/page.tsx` rendering meal plans generation taskboard.
- [x] T022 [US1] Add `المتابعات الأونلاين` navigation entry to `src/components/admin/AdminSidebar.tsx` under clinical operations.

**Checkpoint**: Dietitians and physicians have a fully functional `/admin/online-care` workstation.

---

## Phase 3: Fillout Ingestion Webhook & Dual-Write (User Story 3)

**Goal**: Ingest Primary Assessment Survey (`evu5SnvQzaus`) from Fillout into ERPNext medical records with Google Sheets fail-safe backup.

### Tests for Phase 3
- [x] T023 [P] [US3] Unit test in `test/api/webhooks/assessments-webhook.test.ts` verifying Fillout payload parsing, vitals extraction (weight, height, BMI), and ERPNext mapping.

### Implementation for Phase 3
- [x] T024 [P] [US3] Create ERPNext gateway helper `upsertPatientAssessmentDoc` in `src/lib/erpnext/assessments.ts` (saves core fields + verbatim `form_response_json`).
- [x] T025 [P] [US3] Create Google Sheets append helper `appendAssessmentToGoogleSheet` in `src/lib/integrations/google-sheets-backup.ts`.
- [x] T026 [US3] Implement webhook route `src/app/api/webhooks/assessments/route.ts`:
  - Validate incoming payload against `FilloutWebhookPayloadSchema`.
  - Resolve patient by `phone` or `patient_id`.
  - Extract weight, height, age & calculate BMI.
  - Upsert ERPNext `Patient Assessment` and `Vital Signs`.
  - Append backup row to Google Sheets.
  - Return HTTP 200 with structured JSON response.

**Checkpoint**: Assessment responses from Fillout automatically populate patient medical files and Google Sheets.

---

## Phase 4: Polish, Localization & Verification Gate

**Purpose**: Cross-cutting concerns, final verification, and test execution.

- [x] T027 [P] Verify full Arabic localization across all online care cards, tooltips, and badges in `src/copy/online-care.ts`.
- [x] T028 Run complete verification gate command:
  ```bash
  pnpm lint && pnpm type-check && pnpm test && pnpm build
  ```
- [x] T029 Execute manual verification using `specs/046-online-care-management/quickstart.md` test scenarios.

---

## Dependencies & Execution Order

```mermaid
flowchart TD
    P0["Phase 0: Foundational (T001-T007)"] --> P1["Phase 1: Queue Decoupling (T008-T011)"]
    P0 --> P2["Phase 2: Online Care Desk UI (T012-T022)"]
    P0 --> P3["Phase 3: Fillout Webhook & Backup (T023-T026)"]
    P1 --> P4["Phase 4: Verification Gate (T027-T029)"]
    P2 --> P4
    P3 --> P4
```

### Parallel Execution Opportunities
- **T001, T002, T004, T006, T007** can be built simultaneously.
- **T013, T014, T015** (UI Components) can be developed independently of server actions.
- **T024, T025** (ERPNext and Google Sheets helpers) can be implemented in parallel.
