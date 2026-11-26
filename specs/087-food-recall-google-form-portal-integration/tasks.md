# Tasks: 087-food-recall-google-form-portal-integration

**Input**: Design documents from `/specs/087-food-recall-google-form-portal-integration/`  
**Prerequisites**: plan.md (required), spec.md (required for user stories), research.md, data-model.md, contracts/  
**Organization**: Tasks are grouped by phase and user story to enable clear traceability, independent implementation, and testing.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (e.g., US1, US2, US3)
- Include exact file paths in descriptions

---

## Phase 1: Setup & Contracts

**Purpose**: Formalize contracts and catalog types for Google Forms prefilling.

- [X] T001 Verify contracts in `specs/087-food-recall-google-form-portal-integration/contracts/food-recall-registration.contract.ts`.

---

## Phase 2: Foundational (Database Migration & Platform Seed)

**Purpose**: Update MariaDB schema catalog and configuration single-source-of-truth.

- [X] T002 Create migration `src/server/db/migrations/040-seed-google-forms-food-recall-and-rule.sql` updating `assessment_forms` for `nutrishift-food-recall-72h` to `google_forms` and upserting rule `rule_seed_food_recall_auto_attach` with `assignment_mode: 'auto_attach_manual_send'`.
- [X] T003 Update `src/config/forms/seed-catalog.ts` aligning `SEEDED_ASSESSMENT_FORMS` and `SEEDED_ASSESSMENT_RULES` with Google Forms URL and `auto_attach_manual_send` rule.
- [X] T004 Apply migration/updates to the live MariaDB database and verify catalog and rule records.

**Checkpoint**: Foundation ready — database and seed catalog reflect the live Google Form and assignment rule.

---

## Phase 3: User Story 1 - Auto-Attach Food Recall Form on Booking (Priority: P1) 🎯 MVP

**Goal**: When appointments are booked, `nutrishift-food-recall-72h` is automatically attached as an assessment dispatch row in `pending` status without auto-sending.

- [X] T005 [P] [US1] Add unit test in `src/modules/assessments/application/__tests__/rule-resolver.service.test.ts` verifying that `resolveFormsForAppointment` resolves both the primary medical assessment and `nutrishift-food-recall-72h` with `assignment_mode: 'auto_attach_manual_send'`.
- [X] T006 [P] [US1] Add integration test in `src/modules/appointments/application/__tests__/book-appointment-dispatch.test.ts` verifying that `bookAppointmentAction` creates a dispatch record for `nutrishift-food-recall-72h` in `pending` status without firing automated WhatsApp dispatch.

**Checkpoint**: User Story 1 verified — forms auto-attach on booking and hold for manual clinician send.

---

## Phase 4: User Story 2 - Personalized Google Forms URL Generation (Priority: P1)

**Goal**: Personalized URL generation correctly populates Google Forms entry ID query parameters.

- [X] T007 [P] [US2] Add unit test in `src/lib/assessments/__tests__/build-url.test.ts` verifying that `buildPersonalizedAssessmentUrl` generates prefilled query strings with Google Forms entry IDs (`entry.1c90b87f`, `entry.33728e0c`, `entry.25e2f1d5`).

**Checkpoint**: User Story 2 verified — personalized link generation pre-fills patient name, phone, and ID.

---

## Phase 5: User Story 3 - Manual Dispatch Verification (Priority: P2)

**Goal**: Clinicians can manually trigger dispatch of attached pending food recall forms.

- [X] T008 [US3] Verify that `dispatchAssessmentAction` in `src/actions/care.ts` handles manual dispatch of the attached food recall link without regressions.

---

## Phase 6: Polish & Verification Gate

**Purpose**: End-to-end verification and quality gate.

- [X] T009 Run full verification gate: `pnpm lint && pnpm type-check && pnpm test && pnpm build`.
