# Tasks: 048-Clinical Services Color Coding & Localization

**Input**: Design documents from `/specs/048-clinical-services-color-coding/`  
**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/service-presentation.contract.ts`

---

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (`US1`, `US2`, `US3`, `US4`)

---

## Phase 1: Setup & Foundational Prerequisites

**Purpose**: Core configuration tokens, bilingual copy, and presentation types that all stories depend on.

- [X] T001 [P] Create color token and styling configuration in `src/config/service-presentation.config.ts`
- [X] T002 [P] Create bilingual localization dictionary in `src/copy/services.ts`
- [X] T003 Create domain service presentation resolver and alias matcher in `src/modules/catalog/domain/service-presentation.ts`
- [X] T004 [P] Create unit tests for service presentation and localization in `test/modules/catalog/service-presentation.test.ts`

---

## Phase 2: User Story 1 - Localized Service & Package Display Resolution (Priority: P1) 🎯 MVP

**Goal**: Resolve raw database codes (`new_visit`, `1st_revisit`, `2nd_revisit`, `prod_...`) to human-friendly Arabic and English clinical titles across the portal.

**Independent Test**:  
`resolveServicePresentation('new_visit', 'ar')` returns "كشف تغذية", and `resolveServicePresentation('new_visit', 'en')` returns "Nutrition Consultation".

- [X] T005 [P] [US1] Implement alias and package resolution rules in `src/modules/catalog/domain/service-presentation.ts`
- [X] T006 [US1] Update `CLINICAL_SERVICE_NAMES` in `src/modules/catalog/service.ts` to map `new_visit`, `1st_revisit`, and `2nd_revisit` to canonical Arabic clinical labels
- [X] T007 [US1] Verify and expand unit tests for US1 alias edge cases in `test/modules/catalog/service-presentation.test.ts`

---

## Phase 3: User Story 2 - Centralized Color Coding & Badge Presentation (Priority: P1)

**Goal**: Create a reusable, accessible `<ServiceBadge />` component adhering to WCAG AA contrast standards across all semantic service categories.

**Independent Test**:  
Render `<ServiceBadge serviceCode="new_visit" />` and verify Emerald badge styling. Render `<ServiceBadge serviceCode="1st_revisit" />` and verify Sky styling.

- [X] T008 [US2] Implement `<ServiceBadge />` presentational component with Lucide icons and dot indicators in `src/components/ui/service-badge.tsx`
- [X] T009 [P] [US2] Add unit tests for `<ServiceBadge />` rendering and contrast classes in `test/components/service-badge.test.tsx`

---

## Phase 4: User Story 3 - Definition of 3 Canonical Clinical Services (Priority: P2)

**Goal**: Align ERPNext seeders, doctor customization resolver, and catalog defaults with the 3 canonical clinical nutrition services.

**Independent Test**:  
Inspect `02_service_items.csv` and `doctor_onboarding_template.json` to verify `كشف تغذية`, `متابعة تغذية أولى`, and `متابعة تغذية ثانية` are defined.

- [X] T010 [P] [US3] Update seed CSV items in `erpnext_hms_seeders/data/02_service_items.csv`
- [X] T011 [P] [US3] Update doctor onboarding template in `erpnext_hms_seeders/data/doctor_onboarding_template.json`
- [X] T012 [US3] Ensure doctor service customization resolver in `src/modules/catalog/domain/practitioner-customization-resolver.ts` supports canonical aliases

---

## Phase 5: User Story 4 - Multi-View Visual Integration (Priority: P2)

**Goal**: Replace raw string expressions (`appt.billingItem || appt.appointmentType`) with `<ServiceBadge />` across directory tables, calendar views, and queue cards.

**Independent Test**:  
Navigate to `/admin/appointments` and `/admin/queue`; confirm badges display uniform colors and localized labels across all views.

- [X] T013 [US4] Replace raw service text with `<ServiceBadge />` in `src/components/admin/AppointmentsDirectory.tsx`
- [X] T014 [US4] Replace raw service text with `<ServiceBadge />` in `src/components/admin/AppointmentsCalendarView.tsx`
- [X] T015 [P] [US4] Update queue cards (`QueuePatientCard.tsx`, `QueueRowStripCard.tsx`, `QueueSplitTicketCard.tsx`) to render `<ServiceBadge />`
- [X] T016 [P] [US4] Update payment modal (`src/components/admin/FinancialPaymentControl.tsx`) to display localized service badge

---

## Phase 6: Polish & Verification Gate

**Purpose**: End-to-end verification and quality assurance.

- [X] T017 Run quickstart verification scenarios from `specs/048-clinical-services-color-coding/quickstart.md`
- [X] T018 Run the mandatory quality gate: `pnpm lint && pnpm type-check && pnpm test && pnpm build`

---

## Dependencies & Execution Order

```mermaid
graph TD
  Phase1["Phase 1: Setup & Foundations (T001-T004)"] --> Phase2["Phase 2: US1 Localized Service Names (T005-T007)"]
  Phase1 --> Phase3["Phase 3: US2 Centralized Badge (T008-T009)"]
  Phase2 --> Phase4["Phase 4: US3 Canonical Services & Seeders (T010-T012)"]
  Phase3 --> Phase5["Phase 5: US4 Multi-View Integration (T013-T016)"]
  Phase4 --> Phase6["Phase 6: Quality Gate (T017-T018)"]
  Phase5 --> Phase6
```
