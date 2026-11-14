# Tasks: Comprehensive Curated Locations for Egypt and Saudi Arabia (Feature 043)

**Input**: Design documents from `/specs/043-egypt-saudi-locations/`  
**Prerequisites**: `plan.md` (required), `spec.md` (required), `research.md`, `data-model.md`, `contracts/`  
**Tests**: Automated tests in `test/curated-locations.test.ts` to verify comprehensive coverage and backward compatibility.  
**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Format: `[ID] [P?] [Story] Description`
- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (`[US1]`, `[US2]`, `[US3]`, `[US4]`)
- Exact file paths are specified in all descriptions

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Test suite setup and location schemas initialization

- [x] T001 Create `src/config/locations/` directory and test harness in `test/curated-locations.test.ts`
- [x] T002 [P] Define TypeScript interfaces and Zod validation schemas in `src/config/locations/locations.schema.ts` based on `specs/043-egypt-saudi-locations/contracts/location-service.contract.ts` and `data-model.md`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core location lookup architecture in `location-helpers.ts` supporting curated overrides

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

- [x] T003 Refactor `src/lib/locations/location-helpers.ts` to support synchronous pluggable datasets for `EG` and `SA` while preserving `country-state-city` fallback

**Checkpoint**: Foundation ready - location datasets can now be plugged in

---

## Phase 3: User Story 1 - Comprehensive Egyptian Governorates & Cities/Districts (Priority: P1) 🎯 MVP

**Goal**: Provide all 27 Egyptian governorates and ~400+ cities, centers (*marakiz*), and metropolitan districts (*aqsam* / *ahya'*) including Cairo, Alexandria, Giza, Delta, Canal, Upper Egypt, and Frontier governorates in Arabic and English.

**Independent Test**: Calling `getCities('EG', 'C')` returns $\ge 30$ districts with Arabic labels ("مدينة نصر", "مصر الجديدة", "المعادي", "التجمع الخامس", etc.); `getCities('EG', 'ALX')` returns $\ge 10$ districts; `getStates('EG')` returns 27 governorates.

### Tests for User Story 1
- [x] T004 [P] [US1] Add unit tests for Egyptian governorates (27) and comprehensive districts (Cairo $\ge 30$, Alexandria $\ge 10$, Giza $\ge 10$) in `test/curated-locations.test.ts`

### Implementation for User Story 1
- [x] T005 [US1] Create `src/config/locations/egypt-locations.json` with all 27 governorates and comprehensive districts/marakiz with ISO codes matching ISO 3166-2 (`C`, `ALX`, `GZ`, etc.)
- [x] T006 [US1] Wire `egypt-locations.json` into `src/lib/locations/location-helpers.ts` for `countryCode === 'EG'`
- [x] T007 [US1] Verify Egyptian intake and location unit tests in `test/curated-locations.test.ts` and `test/quick-patient-intake-fresh.test.ts`

**Checkpoint**: User Story 1 complete — receptionists and system have full Egyptian municipal and metropolitan districts

---

## Phase 4: User Story 2 - Comprehensive Saudi Arabia Administrative Regions & Cities (Priority: P2)

**Goal**: Provide all 13 Saudi administrative regions and ~150+ official cities, governorates, and major centers based on the Saudi National Address system (Riyadh, Makkah, Jeddah, Dammam, Khobar, Dhahran, Jubail, Ahsa, Buraidah, Unaizah, Khamis Mushait, Abha, Tabuk, etc.) in Arabic and English.

**Independent Test**: Calling `getStates('SA')` returns exactly 13 regions; `getCities('SA', '01')` returns $\ge 15$ Riyadh cities; `getCities('SA', '04')` returns Eastern Province cities.

### Tests for User Story 2
- [x] T008 [P] [US2] Add unit tests for Saudi Arabia regions (13) and comprehensive cities (Riyadh $\ge 15$, Eastern Province $\ge 10$, Makkah $\ge 10$) in `test/curated-locations.test.ts`

### Implementation for User Story 2
- [x] T009 [US2] Create `src/config/locations/saudi-locations.json` with all 13 administrative regions and ~150+ official cities/governorates with ISO codes (`01`, `02`, `04`, etc.)
- [x] T010 [US2] Wire `saudi-locations.json` into `src/lib/locations/location-helpers.ts` for `countryCode === 'SA'`
- [x] T011 [US2] Verify Saudi Arabia location unit tests in `test/curated-locations.test.ts`

**Checkpoint**: User Story 2 complete — full Saudi Arabian regions and cities active

---

## Phase 5: User Story 3 - Searchable & Creatable Location Input in Quick Intake Modal (Priority: P3)

**Goal**: Enable receptionists in `QuickPatientCreateDialog` to quickly filter through the expanded list of cities and allow free-text custom entry so no receptionist is blocked by an unlisted village or brand-new compound.

**Independent Test**: Type to filter cities in `QuickPatientCreateDialog`, select a filtered city or enter a custom neighborhood string, and verify it persists into the form state and intake payload.

### Tests for User Story 3
- [x] T012 [P] [US3] Add component test for searchable city selection and custom free-text input in `test/quick-patient-modal-ui-layout.test.ts`

### Implementation for User Story 3
- [x] T013 [US3] Enhance the City selector in `src/components/admin/QuickPatientCreateDialog.tsx` with filterable/searchable capabilities and custom value entry
- [x] T014 [US3] Verify patient intake form submissions retain chosen or custom city values

**Checkpoint**: User Story 3 complete — high-productivity intake UX active in dialog

---

## Phase 6: User Story 4 - Seamless Fallback for All Other Global Countries (Priority: P4)

**Goal**: Ensure that all countries other than Egypt and Saudi Arabia continue delegating seamlessly to `country-state-city` with zero regressions.

**Independent Test**: Calling `getStates('AE')` and `getCities('AE', 'DU')` returns the standard Emirates and Dubai cities.

### Tests for User Story 4
- [x] T015 [P] [US4] Add unit tests verifying international fallback (e.g. UAE `'AE'`) in `test/curated-locations.test.ts`

### Implementation for User Story 4
- [x] T016 [US4] Verify `src/lib/locations/location-helpers.ts` gracefully delegates unhandled country codes to `country-state-city`

**Checkpoint**: User Story 4 complete — 100% multi-country compatibility preserved

---

## Phase 7: Polish & Verification Gate

**Purpose**: Validation, regression checks, and verification gate

- [x] T017 Run quickstart test scenarios per `specs/043-egypt-saudi-locations/quickstart.md`
- [x] T018 Run full verification gate: `pnpm lint && pnpm type-check && pnpm test && pnpm build`

---

## Dependencies & Execution Order

### Phase Dependencies
- **Setup (Phase 1)**: Can start immediately
- **Foundational (Phase 2)**: Depends on Phase 1 — BLOCKS all user stories
- **User Story 1 (Phase 3)**: Depends on Phase 2 (MVP)
- **User Story 2 (Phase 4)**: Depends on Phase 2 & Phase 3 (extends dataset architecture)
- **User Story 3 (Phase 5)**: Depends on Phase 3 & Phase 4 (intake modal UI enhancement)
- **User Story 4 (Phase 6)**: Depends on Phase 2
- **Polish (Phase 7)**: Depends on all user stories complete
