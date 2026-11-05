---
description: "Task list for Quick Medical Card Redesign ('الملف الطبي السريع') - Executive Bento Cockpit"
---

# Tasks: Quick Medical Card Redesign ("الملف الطبي السريع")

**Input**: Design documents from `specs/015-quick-medical-card-redesign/`  
**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/patient-quick-card.contract.ts`  
**Selected Concept**: **Concept 1: The Executive Clinical Bento Cockpit with Tabbed View** (1024px / `max-w-5xl`)

---

## Phase 1: Setup & Centralized Configuration

**Purpose**: Centralize UI copy, design tokens, and establish contract test coverage

- [X] T001 Create centralized configuration, Arabic copy dictionary, and layout tokens in `src/config/patient-quick-card.ts` (Rule §2: No Hardcoded Values).
- [X] T002 [P] Create contract validation unit test in `test/patient-quick-card-contract.test.ts` verifying Zod schemas for patient card data and status transitions.

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core modal geometry expansion and tabbed shell structure

- [X] T003 Enlarge modal container geometry to `w-[95vw] max-w-4xl lg:max-w-5xl max-h-[90vh]` with frosted backdrop blur and smooth spring zoom animations in `src/components/admin/PatientQuickCardModal.tsx`.
- [X] T004 Implement executive tab navigation bar with modern active indicators for Clinical Overview and Financial Ledger in `src/components/admin/PatientQuickCardModal.tsx`.

---

## Phase 3: User Story 1 — Spacious Executive Header & Patient Identity (Priority: P1) 🎯 MVP

**Goal**: Deliver an executive, elegant emerald-teal header with prominent patient identity, badges, and quick actions

**Independent Test**: Open modal for any patient; verify expansive canvas, large avatar, VIP tier badge, copyable ERP ID, and functional WhatsApp / Profile links without horizontal scrolling.

- [X] T005 [US1] Build executive gradient header (`from-emerald-950 via-teal-900 to-slate-900`) with large monogram avatar (`w-14 h-14`), luxury tier badge, and high-contrast typography in `src/components/admin/PatientQuickCardModal.tsx`.
- [X] T006 [US1] Add 1-click copy-to-clipboard button for ERP patient ID with visual toast confirmation in `src/components/admin/PatientQuickCardModal.tsx`.
- [X] T007 [US1] Assemble quick action cluster (WhatsApp direct link, Full Medical Profile link to `/admin/patients/[id]`, and accessible close trigger) in `src/components/admin/PatientQuickCardModal.tsx`.

---

## Phase 4: User Story 2 — Modern Bento Layout for Clinical Operations & Audit (Priority: P1)

**Goal**: Structure the Overview tab into a 12-column Bento Grid with tactile queue stepper, booking audit trail, and health metrics

**Independent Test**: In the Overview tab, verify active appointment card, click stage transitions (`تسجيل الحضور`, `إدخال للكشف`, `إنهاء الكشف`), verify audit trail chips, and inspect active packages without vertical cramping.

- [X] T008 [US2] Implement responsive 12-column Bento Grid structure (`lg:grid-cols-12 gap-6 p-6 sm:p-7`) with single-column mobile fallback in `src/components/admin/PatientQuickCardModal.tsx`.
- [X] T009 [US2] Build Active Encounter Card (`lg:col-span-7`) displaying practitioner name, service description, booking token, and live status badge in `src/components/admin/PatientQuickCardModal.tsx`.
- [X] T010 [US2] Build Tactile Clinical Progression Stepper (`h-11` stage buttons with `useTransition` loading spinners for Check-In, Admit to Exam, Finish Exam, Revert, and No-Show) in `src/components/admin/PatientQuickCardModal.tsx`.
- [X] T011 [US2] Build Booking Audit Trail Card (`lg:col-span-7`) displaying scheduled date/time, arrival timestamp, and colored variance chip in `src/components/admin/PatientQuickCardModal.tsx`.
- [X] T012 [US2] Build Secondary Column Bento Widgets (`lg:col-span-5`): Visit fee card, debt alert banner, lifetime stats triad, and active package quota tracker with "إصدار باقة" dialog trigger in `src/components/admin/PatientQuickCardModal.tsx`.

---

## Phase 5: User Story 3 — Spacious Financial Collection & Ledger View (Priority: P2)

**Goal**: Expand the Financial tab into an uncluttered payment desk and historical invoice ledger

**Independent Test**: Switch to "المعاملات المالية والتحصيل" tab; verify `FinancialPaymentControl` renders in a spacious card and past ERPNext invoices render with clear balance chips.

- [X] T013 [US3] Redesign the "المعاملات المالية والتحصيل" tab in `src/components/admin/PatientQuickCardModal.tsx` with generous spacing and card elevation for `FinancialPaymentControl`.
- [X] T014 [US3] Format recent ERPNext invoices with clear status chips (`مدفوع بالكامل` vs `متبقي: X ج.م`) and monospace currency amounts in `src/components/admin/PatientQuickCardModal.tsx`.

---

## Phase 6: User Story 4 — Centralized Configuration & Quality Compliance (Priority: P2)

**Goal**: Ensure 100% compliance with Constitution Principle II (No Hardcoded Values) and pass all verification gates

**Independent Test**: Verify zero inline magic strings; execute full verification suite with zero errors.

- [X] T015 [US4] Centralize all remaining inline Arabic copy, button titles, and status tooltips into `src/config/patient-quick-card.ts` and refactor `PatientQuickCardModal.tsx` to consume them.
- [X] T016 [US4] Verify seamless invocation from `src/components/admin/LiveQueueBoard.tsx` across waiting, in-exam, and completed queue cards.
- [X] T017 [P] [US4] Execute full repository verification gate: `pnpm lint && pnpm type-check && pnpm test && pnpm build` to confirm zero regressions.

---

## Dependencies & Execution Order

```mermaid
flowchart TD
  Phase1["Phase 1: Setup & Config (T001, T002)"] --> Phase2["Phase 2: Modal Geometry & Tabs (T003, T004)"]
  Phase2 --> Phase3["Phase 3: Executive Header - US1 (T005-T007) [MVP]"]
  Phase3 --> Phase4["Phase 4: Clinical Bento Grid - US2 (T008-T012)"]
  Phase4 --> Phase5["Phase 5: Financial Desk - US3 (T013, T014)"]
  Phase5 --> Phase6["Phase 6: Quality Gate & Polish - US4 (T015-T017)"]
```

---

## Parallel Opportunities

- **T001 & T002**: Centralized config and contract tests can be created simultaneously.
- **T011 & T012**: Audit trail formatting and secondary column widgets can be developed in parallel within Phase 4.
- **T017**: Can run continuously in background during development.

---

## Implementation Strategy

### MVP Scope (Phases 1, 2, & 3)
1. Centralized config in `src/config/patient-quick-card.ts`.
2. Expanded modal canvas (`max-w-5xl`) and tab switcher.
3. High-impact Executive Header with patient identity, tier badge, and WhatsApp action.

### Incremental Delivery
- Add Phase 4 (Bento Grid + Tactile Stepper + Audit Trail) → Complete clinical workflow.
- Add Phase 5 (Financial Tab + Invoice Ledger) → Complete cashier/reception workflow.
- Execute Phase 6 verification gate → Ready for production merge.
