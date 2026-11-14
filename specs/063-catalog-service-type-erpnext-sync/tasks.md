---
description: "Task list for ERPNext Item custom service type, catalog service queries, and config-driven resolution"
---

# Tasks: 063-catalog-service-type-erpnext-sync

**Input**: Design documents from `specs/063-catalog-service-type-erpnext-sync/`  
**Prerequisites**: `plan.md`, `spec.md`, `.specify/memory/constitution.md`  
**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Format: `[ID] [P?] [Story?] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (`US1`, `US2`, `US3`)
- Exact file paths included in all task descriptions

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Verification of environment and connection prerequisites

- [X] T001 Verify ERPNext connection and administrative credentials in `.env.local`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core provisioning script infrastructure that MUST be complete before user story implementation

**⚠️ CRITICAL**: No user story implementation can begin until foundational script infrastructure is in place.

- [X] T002 Implement ERPNext custom field setup script in `scripts/erpnext-finance/08-setup-item-catalog-custom-fields.js` to declare and create `custom_service_type` (Select) and `custom_duration_minutes` (Int) on the `Item` DocType
- [X] T003 Register step 7 in master setup runner `scripts/erpnext-finance/setup-all.js`

**Checkpoint**: Foundational scripts ready — execution and story implementation can now begin.

---

## Phase 3: User Story 1 - ERPNext Item Custom Fields Provisioning & Backfill (Priority: P1) 🎯 MVP

**Goal**: Provision custom fields on `Item` in ERPNext and backfill existing clinical items (`SRV-NUTRITION-PLAN`, `new_visit`, `1st_revisit`, `2nd_revisit`, `vip_visit`, `free_visit`) with their authoritative service type and duration.

**Independent Test**: Execute `node scripts/erpnext-finance/08-setup-item-catalog-custom-fields.js` and verify via ERPNext REST API that `Item` records hold `custom_service_type` and `custom_duration_minutes`.

### Implementation for User Story 1

- [X] T004 [US1] Implement item backfill logic for `SRV-NUTRITION-PLAN` (`package_session`), `new_visit` (`consultation`), and revisit items (`follow_up`) in `scripts/erpnext-finance/08-setup-item-catalog-custom-fields.js`
- [X] T005 [US1] Execute live provisioning script against ERPNext instance via `node scripts/erpnext-finance/08-setup-item-catalog-custom-fields.js`
- [X] T006 [US1] Verify custom field registration and item data on ERPNext REST API in `scripts/erpnext-finance/08-setup-item-catalog-custom-fields.js`

**Checkpoint**: At this point, ERPNext possesses `custom_service_type` on `Item` and `SRV-NUTRITION-PLAN` is set to `package_session`. User Story 1 is complete and independently functional.

---

## Phase 4: User Story 2 - Query Custom Catalog Fields in Portal Service (Priority: P2)

**Goal**: Fetch `custom_service_type` and `custom_duration_minutes` directly from ERPNext in `getCatalogItems()`.

**Independent Test**: Call `getCatalogItems()` in `src/modules/catalog/service.ts` and verify returned `CatalogItem` records receive `service_type` directly from `doc.custom_service_type` without warnings.

### Implementation for User Story 2

- [X] T007 [P] [US2] Update `fields` query array in `src/modules/catalog/service.ts` to request `'custom_service_type'` and `'custom_duration_minutes'`
- [X] T008 [P] [US2] Update `ERPItemDocSchema` Zod validation in `src/modules/catalog/service.ts` to parse `custom_service_type` and `custom_duration_minutes`
- [X] T009 [US2] Add unit test in `test/catalog-service-type.test.ts` verifying `getCatalogItems` mapping with live or mock ERPNext items

**Checkpoint**: User Stories 1 and 2 complete. The portal reads authoritative service types directly from ERPNext.

---

## Phase 5: User Story 3 - Clean Configuration & Removal of Hardcoded String Heuristics (Priority: P3)

**Goal**: Refactor `resolveServiceType()` to eliminate inline magic strings (`srv-nutri-plan`, `srv-nutrition-plan`, etc.) in favor of centralized configuration in `clinic-settings.ts` and fail loud with `UnmappedCatalogServiceTypeError` on unrecognized codes.

**Independent Test**: Run `pnpm test test/catalog-service-type.test.ts` to confirm resolution correctly handles explicit fields, validates against centralized config, and fails loud with an error on unmapped items.

### Implementation for User Story 3

- [X] T010 [P] [US3] Refactor `resolveServiceType` in `src/modules/catalog/service.ts` to use centralized `subscriptionPackageItemCodes` from `clinic-settings.ts`, eliminate inline `CLINICAL_SERVICE_NAMES` and `CLINICAL_SERVICE_DURATIONS`, and fail loud with `UnmappedCatalogServiceTypeError` on unmapped codes
- [X] T011 [P] [US3] Update unit tests in `test/catalog-service-type.test.ts` to assert that unrecognized codes fail loud by throwing `UnmappedCatalogServiceTypeError` and emitting `console.error`

**Checkpoint**: All user stories functional. Zero inline magic string heuristics. Zero silent fallbacks.

---

## Phase 6: Polish & Cross-Cutting Concerns

**Purpose**: Verification gates across all modified files

- [X] T012 [P] Run full unit test suite `pnpm test test/catalog-service-type.test.ts`
- [X] T013 [P] Run project typecheck `pnpm type-check`
- [X] T014 Run linter verification on modified files via ESLint

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: Completed.
- **Foundational (Phase 2)**: Completed.
- **User Story 1 (Phase 3)**: Completed (provisions ERPNext schema and backfills items).
- **User Story 2 (Phase 4)**: Completed (queries provisioned fields from ERPNext).
- **User Story 3 (Phase 5)**: Completed (fails loud, removes silent fallbacks, centralizes config).
- **Polish (Phase 6)**: Completed (tests, typecheck, linting).
