# Tasks: Centralized Patient Profile Link Component

**Input**: Design documents from `/specs/088-patient-profile-link/`  
**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/`  
**Branch**: `088-patient-profile-link`  

---

## Phase 1: Foundational & Core Component (User Story 1 - Priority: P1) 🎯 MVP

**Goal**: Deliver the centralized route helper, unit tests, and production-ready `PatientProfileLink` component.

- [X] T001 [Foundational] Add canonical `profile: (patientId: string) => string` helper to `PATIENT_PROFILE_CONFIG.routes` in `src/config/patient-profile.ts`
- [X] T002 [US1] Create unit test suite in `src/components/admin/__tests__/PatientProfileLink.test.tsx` verifying href, target blank, noopener, stopPropagation, and fallbacks
- [X] T003 [US1] Implement `PatientProfileLink` component in `src/components/admin/PatientProfileLink.tsx` satisfying contract and tests

---

## Phase 2: Appointments & Desk Management (User Story 2 - Priority: P1)

**Goal**: Integrate `PatientProfileLink` across appointment tables, calendar popovers, payment proof reviews, and dashboard widgets.

- [X] T004 [P] [US2] Integrate `PatientProfileLink` into Appointments Directory table rows in `src/components/admin/AppointmentsDirectory.tsx`
- [X] T005 [P] [US2] Integrate `PatientProfileLink` into Appointments Calendar popover cards in `src/components/admin/AppointmentsCalendarView.tsx`
- [X] T006 [P] [US2] Integrate `PatientProfileLink` into Payment Proof Review dialog in `src/components/admin/appointments/PaymentProofReviewDialog.tsx`
- [X] T007 [P] [US2] Integrate `PatientProfileLink` into Admin Dashboard upcoming appointments widget in `src/app/admin/dashboard/page.tsx`

---

## Phase 3: Clinical Care & Assessments (User Story 3 - Priority: P2)

**Goal**: Enable opening full patient profiles from clinic care plans, triage queues, vitals, session cards, and taskboards.

- [X] T008 [P] [US3] Integrate `PatientProfileLink` into Clinic Plans table rows in `src/components/admin/care/ClinicPlansTable.tsx`
- [X] T009 [P] [US3] Integrate `PatientProfileLink` into Assessments Queue triage table in `src/components/admin/care/AssessmentsQueueView.tsx`
- [X] T010 [P] [US3] Update `CareSessionCard` to use `PatientProfileLink` opening in a new tab in `src/components/admin/care/CareSessionCard.tsx`
- [X] T011 [P] [US3] Update `VitalsMetricsCard` to use `PatientProfileLink` opening in a new tab in `src/components/admin/care/VitalsMetricsCard.tsx`
- [X] T012 [P] [US3] Integrate `PatientProfileLink` into Online Care task cards in `src/components/admin/online-care/CareTaskCard.tsx`
- [X] T013 [P] [US3] Update `AssessmentDetailView` header patient label link to open in new tab in `src/views/admin/care/AssessmentDetailView.tsx`

---

## Phase 4: Financial, Subscriptions, Referrals & Directory (User Story 4 - Priority: P3)

**Goal**: Ensure global consistency across billing invoices, subscriptions, referral workbenches, and patient directory.

- [X] T014 [P] [US4] Integrate `PatientProfileLink` into Sales Invoices table rows in `src/components/admin/financial/SalesInvoicesTable.tsx`
- [X] T015 [P] [US4] Integrate `PatientProfileLink` into Active Subscriptions table rows in `src/components/admin/subscriptions/ActiveSubscriptionsLedgerView.tsx`
- [X] T016 [P] [US4] Integrate `PatientProfileLink` into Pending Payments table rows in `src/components/admin/subscriptions/PendingPaymentsQueueView.tsx`
- [X] T017 [P] [US4] Integrate `PatientProfileLink` into Inbound and Outbound Referral cards in `src/app/admin/referrals/inbound/views/InboundTriageWorkbenchView.tsx` and `src/app/admin/referrals/outbound/views/OutboundReferralsLedgerView.tsx`
- [X] T018 [P] [US4] Integrate `PatientProfileLink` into Patient Directory table rows in `src/components/admin/PatientDirectoryTable.tsx`

---

## Phase 5: Verification & Quality Gate

**Goal**: Validate full implementation against tests, linting, type-checking, and build.

- [X] T019 Execute unit tests for `PatientProfileLink` and affected components
- [X] T020 Run complete verification gate: `pnpm lint && pnpm type-check && pnpm test && pnpm build`
