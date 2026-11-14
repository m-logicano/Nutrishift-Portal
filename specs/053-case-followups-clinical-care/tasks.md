# Tasks: Clinical Case Follow-ups & Multi-Channel Care Hub (متابعة الحالات)

**Input**: Design documents from `/specs/053-case-followups-clinical-care/`  
**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/`, `quickstart.md`  

---

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (`US1`, `US2`, `US3`, `US4`)
- All paths are exact and project-relative

---

## Phase 1: Setup (Configuration & Localization)

**Purpose**: Establish centralized care configuration, UI copy dictionaries, and navigation keys.

- [X] T001 Create centralized care configuration in `src/config/care.ts` defining modalities (`'online-care'`, `'physical-clinic'`), route registry, pagination limits, and SLA constants.
- [X] T002 [P] Create centralized care copy dictionary in `src/copy/care.ts` for English and Arabic labels, tooltips, badges, and toast messages.
- [X] T003 [P] Update `src/lib/i18n/dictionaries.ts` to add `caseFollowups` group and navigation keys (`onlineCare`, `clinicCare`, `vitalsHub`) across all supported locales (`ar`, `en`, `sa`, `eg`, `ae`).

---

## Phase 2: Foundational (Domain Contracts & Data Access Gateway)

**Purpose**: Core domain contracts, discriminated unions, and repository gateway that MUST be complete before user stories can be implemented.

**⚠️ CRITICAL**: Foundational tasks block user story execution.

- [X] T004 Create domain contracts in `src/modules/care/domain/care-session.types.ts` defining `CareModality`, `BaseCareSession`, `OnlineCareSession`, `ClinicCareSession`, and the discriminated union `CareSession`.
- [X] T005 [P] Create vitals contracts in `src/modules/care/domain/vitals.types.ts` defining `VitalSignsRecord`, `QuickVitalsInput`, and `VisceralRisk` Zod schemas.
- [X] T006 [P] Define `ICareGateway` repository interface in `src/modules/care/domain/care-gateway.interface.ts`.
- [X] T007 Implement `ERPNextCareGateway` in `src/modules/care/infrastructure/erpnext-care.gateway.ts` handling MariaDB ERPNext REST queries with bidirectional modality mapping (`'online-care'` $\leftrightarrow$ `'Telehealth'`, `'physical-clinic'` $\leftrightarrow$ `'In-Clinic'`) and strict fail-loud error handling.
- [X] T008 Implement server actions in `src/actions/care.ts` for fetching sessions by modality, updating session status with authenticated staff session, fetching vitals ledger, and recording quick vitals.

**Checkpoint**: Foundation ready — user story implementation can begin.

---

## Phase 3: User Story 1 - Dedicated "متابعة الحالات" Section in Navigation (Priority: P1) 🎯 MVP

**Goal**: Establish the "متابعة الحالات" (Case Follow-ups) top-level navigation group in the admin sidebar and mobile drawer.

**Independent Test**: Load `/admin/dashboard` as staff. Verify "متابعة الحالات" appears as a dedicated group below "العمليات والاستقبال" containing Online Care (`/admin/online-care`), Clinic Care (`/admin/clinic-care`), and Vitals & Measurements (`/admin/vitals`).

- [X] T009 [US1] Update `AdminSidebar.tsx` in `src/components/admin/AdminSidebar.tsx` to add `caseFollowups` nav group with Online Care (`/admin/online-care`), Clinic Care (`/admin/clinic-care`), and Vitals (`/admin/vitals`).
- [X] T010 [P] [US1] Synchronize mobile navigation drawer in `src/components/admin/MobileNavDrawer.tsx` to render the `caseFollowups` group and nested items.
- [X] T011 [US1] Create unit test in `src/components/admin/__tests__/AdminSidebar-care.test.tsx` verifying navigation links and badge rendering for both admin and dietitian roles.

**Checkpoint**: User Story 1 functional and independently verified.

---

## Phase 4: User Story 4 - Purge Obsolete Terminology & Eliminate Mock Data (Priority: P1)

**Goal**: Purge all `Telehealth` references in favor of `'online-care'`, eliminate hardcoded mock data from server actions, and enforce real staff identity in audit logs.

**Independent Test**: Trigger `getOnlineCareTaskboardAction` with empty data and verify zero mock patients (`ياسمين محمود`, `أحمد فؤاد`) are emitted. Verify status updates record real staff email in audit logs.

- [X] T012 [US4] Refactor `src/actions/online-care.ts` to eliminate hardcoded mock records, remove silent `console.warn` catches, and forward calls to `src/actions/care.ts`.
- [X] T013 [P] [US4] Rename and refactor `TelehealthSessionsView.tsx` and `TelehealthSessionCard.tsx` to `OnlineCareSessionsView.tsx` and `OnlineCareSessionCard.tsx` in `src/components/admin/online-care/`.
- [X] T014 [P] [US4] Harmonize `src/app/admin/online-care/assessments/page.tsx` from dark theme (`bg-slate-950`) to canonical light theme (`bg-[#F8FAFC]` and shadcn cards).
- [X] T015 [US4] Update `src/app/admin/online-care/sessions/page.tsx` and `src/app/admin/online-care/plans/page.tsx` to use the updated online-care components and fail-loud actions.
- [X] T016 [US4] Co-locate tests in `src/actions/__tests__/care-fail-loud.test.ts` verifying no mock data is emitted and errors fail loudly with full context.

**Checkpoint**: User Story 4 complete — online-care is free of mock data and legacy terminology.

---

## Phase 5: User Story 2 - Physical Clinic Follow-up Station (`/admin/clinic-care`) (Priority: P1)

**Goal**: Implement the physical clinic workspace at `/admin/clinic-care` with nested routes (`/sessions`, `/assessments`, `/plans`), clinic branch selector, and doctor filtering.

**Independent Test**: Navigate to `/admin/clinic-care/sessions`. Verify only appointments with `modality = 'physical-clinic'` are listed, branch selector filters consultations, and no video links appear.

- [X] T017 [P] [US2] Create reusable `CareSessionCard.tsx` in `src/components/admin/care/CareSessionCard.tsx` rendering physical-clinic indicators (room, queue sequence, branch) and online-care indicators (meeting link).
- [X] T018 [P] [US2] Create physical clinic sessions view component `ClinicSessionsView.tsx` in `src/components/admin/care/ClinicSessionsView.tsx` with branch and practitioner filters.
- [X] T019 [US2] Create nested layout `src/app/admin/clinic-care/layout.tsx` featuring header, branch selector pill, and nested sub-navigation (`/sessions`, `/assessments`, `/plans`).
- [X] T020 [US2] Create Server Component page `src/app/admin/clinic-care/sessions/page.tsx` fetching today's physical clinic appointments with Suspense streaming.
- [X] T021 [P] [US2] Create Server Component page `src/app/admin/clinic-care/assessments/page.tsx` fetching in-clinic patient assessments.
- [X] T022 [P] [US2] Create Server Component page `src/app/admin/clinic-care/plans/page.tsx` fetching physical clinic due nutrition plan tasks.
- [X] T023 [US2] Add integration test in `src/app/admin/clinic-care/__tests__/clinic-care.test.tsx` verifying modality filtering strictly excludes online sessions.

**Checkpoint**: User Stories 1, 2, and 4 functional.

---

## Phase 6: User Story 3 - Centralized Vitals & Measurements Ledger (`/admin/vitals`) (Priority: P2)

**Goal**: Implement `/admin/vitals` ledger with risk badges, InBody report links, and quick-entry drawer.

**Independent Test**: Navigate to `/admin/vitals`. Open quick vitals capture drawer, record weight 85 kg, height 172 cm, waist 95 cm. Verify WHtR is calculated as 0.55 ("خطر معتدل/مرتفع") and entry appears in the ledger.

- [X] T024 [P] [US3] Create `VitalsMetricsCard.tsx` in `src/components/admin/care/VitalsMetricsCard.tsx` displaying calculated BMI, WHtR, and risk indicator badges.
- [X] T025 [P] [US3] Create `QuickVitalsEntryDrawer.tsx` in `src/components/admin/care/QuickVitalsEntryDrawer.tsx` providing slide-over quick capture form with instant client-side BMI/WHtR preview.
- [X] T026 [US3] Create Server Component page `src/app/admin/vitals/page.tsx` displaying the chronological vitals stream, risk classification filters, and quick capture trigger.
- [X] T027 [US3] Add unit tests in `src/modules/care/domain/__tests__/vitals-calculation.test.ts` verifying WHO BMI and WHtR calculations against clinical edge cases.

**Checkpoint**: All user stories functional and independently testable.

---

## Phase 7: Polish & Cross-Cutting Verification

**Purpose**: Final clean-up, verification gate, and quickstart end-to-end scenario validation.

- [X] T028 [P] Clean up any lingering `Telehealth` references across legacy documentation and comments.
- [ ] T029 Execute full verification gate command: `pnpm lint && pnpm type-check && pnpm test && pnpm build` (Note: `pnpm type-check`, `pnpm test` [168 files / 937 tests], `pnpm build`, and feature-053 scoped `npx eslint` passed with 0 errors; repo-wide `pnpm lint` failed on 108 pre-existing unrelated errors in legacy seeders/scripts/test files).
- [X] T030 Execute verification scenarios from `specs/053-case-followups-clinical-care/quickstart.md`.

---

## Dependencies & Execution Order

```text
Phase 1: Setup (T001, T002, T003)
   │
   ▼
Phase 2: Foundational (T004, T005, T006, T007, T008)  [BLOCKING]
   │
   ├──────────────────────────┬──────────────────────────┐
   ▼                          ▼                          ▼
Phase 3: US1 Navigation    Phase 4: US4 Terminology   Phase 5: US2 Clinic Hub
(T009 - T011) [MVP]        & Zero Mock (T012 - T016)  (T017 - T023)
                              │
                              ▼
                           Phase 6: US3 Vitals Ledger (T024 - T027)
                              │
                              ▼
                           Phase 7: Polish & Quality Gate (T028 - T030)
```

---

## Parallel Execution Opportunities

- **Setup Phase**: T002 (`copy/care.ts`) and T003 (`dictionaries.ts`) can run in parallel with T001 (`config/care.ts`).
- **Foundational Phase**: T005 (`vitals.types.ts`) and T006 (`care-gateway.interface.ts`) can run in parallel with T004 (`care-session.types.ts`).
- **User Story 1**: T010 (`MobileNavDrawer.tsx`) can run in parallel with T009 (`AdminSidebar.tsx`).
- **User Story 4**: T013 (`OnlineCareSessionsView.tsx`) and T014 (`assessments/page.tsx`) can run in parallel.
- **User Story 2**: T017 (`CareSessionCard.tsx`), T018 (`ClinicSessionsView.tsx`), T021 (`assessments/page.tsx`), and T022 (`plans/page.tsx`) can run in parallel.
- **User Story 3**: T024 (`VitalsMetricsCard.tsx`) and T025 (`QuickVitalsEntryDrawer.tsx`) can run in parallel.

---

## Implementation Strategy: MVP First

1. **Step 1**: Complete Setup (T001-T003) & Foundational (T004-T008).
2. **Step 2**: Implement User Story 1 (T009-T011) $\rightarrow$ **MVP Delivered**: "متابعة الحالات" is visible in the sidebar with proper routing structure.
3. **Step 3**: Implement User Story 4 (T012-T016) $\rightarrow$ Purges `Telehealth` and eliminates all mock/dummy data.
4. **Step 4**: Implement User Story 2 (T017-T023) $\rightarrow$ Physical clinic consultations, assessments, and due plans are fully operational.
5. **Step 5**: Implement User Story 3 (T024-T027) $\rightarrow$ Centralized Vitals & Measurements ledger live.
6. **Step 6**: Run Polish & Verification Gate (T028-T030) $\rightarrow$ All tests, lint, type checks, and build pass.
